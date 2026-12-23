"use server";

import { z } from "zod";
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ensureUserProfile, getUserRoleSafe } from "@/lib/supabase/profile";
import { resolveSafeAuthOrigin } from "@/lib/auth/origin";
import { getSafeRedirectUrl } from "@/lib/utils";
import { checkAuthRateLimitByIp } from "@/lib/rate-limit";

async function getRequestClientIp(): Promise<string> {
  try {
    const headerList = await headers();
    const forwarded = headerList.get("x-forwarded-for");
    if (forwarded) {
      const first = forwarded.split(",")[0]?.trim();
      if (first) return first;
    }
    const realIp = headerList.get("x-real-ip")?.trim();
    if (realIp) return realIp;
  } catch {
    // Outside request context
  }
  return "127.0.0.1";
}

const authSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address"),
  password: z.string().min(6, "Password must be at least 6 characters"),
  fullName: z.string().trim().min(2, "Please enter your full name").optional(),
});

async function getRequestOrigin(): Promise<string> {
  try {
    const headerList = await headers();
    return resolveSafeAuthOrigin({
      originHeader: headerList.get("origin"),
      forwardedHost: headerList.get("x-forwarded-host"),
      hostHeader: headerList.get("host"),
      forwardedProto: headerList.get("x-forwarded-proto"),
    });
  } catch {
    return resolveSafeAuthOrigin({});
  }
}

function getSupabaseProjectHost(): string {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!url) return "unconfigured";
  try {
    return new URL(url).hostname;
  } catch {
    return "invalid-url";
  }
}

interface AuthErrorLike {
  message?: string;
  code?: string | null;
  status?: number | null;
}

const NEUTRAL_SIGNUP_MESSAGE =
  "If this email is eligible for registration, we have sent a confirmation link. Otherwise, please sign in or use password recovery.";
const NEUTRAL_RESEND_MESSAGE =
  "If an unconfirmed account exists for that email, a verification link has been sent.";
const NEUTRAL_RESET_MESSAGE =
  "If an account exists for that email, a password reset link has been sent.";

function sanitizeAuthLogMessage(text: string): string {
  return text
    .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, "[EMAIL_REDACTED]")
    .replace(/https?:\/\/[^\s"'<>]*\/auth\/callback[^\s"'<>]*/gi, "[AUTH_URL_REDACTED]")
    .replace(
      /([?&](?:token_hash|access_token|refresh_token|code|otp|token|password)=)[^&\s"']+/gi,
      "$1[REDACTED]"
    )
    .replace(/Bearer\s+[^\s"',}]+/gi, "Bearer [REDACTED]")
    .replace(/\beyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\b/g, "[JWT_REDACTED]")
    .replace(/\b(?:otp|token|code)\s*[:=]\s*["']?[A-Za-z0-9._-]{4,}/gi, "[TOKEN_REDACTED]")
    .slice(0, 200);
}

function logAuthFailure(
  action: string,
  error: AuthErrorLike | null | undefined
): void {
  console.warn("[auth]", {
    action,
    host: getSupabaseProjectHost(),
    code: error?.code ?? null,
    status: error?.status ?? null,
    message: sanitizeAuthLogMessage(error?.message || "unknown"),
  });
}

function isDuplicateAccountError(error: AuthErrorLike | null | undefined): boolean {
  const errorCode = (error?.code || "").toLowerCase();
  const lower = (error?.message || "").toLowerCase();
  return (
    errorCode === "user_already_exists" ||
    errorCode === "email_exists" ||
    lower.includes("already registered") ||
    lower.includes("already been registered")
  );
}

function isAccountStateLookupError(error: AuthErrorLike | null | undefined): boolean {
  const errorCode = (error?.code || "").toLowerCase();
  const lower = (error?.message || "").toLowerCase();
  return (
    errorCode === "user_not_found" ||
    errorCode === "email_exists" ||
    lower.includes("user not found") ||
    lower.includes("already confirmed")
  );
}

function mapSupabaseAuthError(error: AuthErrorLike | string): {
  message: string;
  code?: "invalid_credentials" | "email_unconfirmed";
} {
  const message = typeof error === "string" ? error : error.message || "";
  const errorCode = typeof error === "string" ? "" : (error.code || "").toLowerCase();
  const lower = message.toLowerCase();

  if (errorCode === "email_not_confirmed" || lower.includes("email not confirmed")) {
    return {
      message:
        "Please confirm your email address before signing in. Check your inbox or request a new verification link below.",
      code: "email_unconfirmed",
    };
  }
  if (errorCode === "invalid_credentials" || lower.includes("invalid login credentials")) {
    return {
      message: "Incorrect email or password. Please check your credentials and try again.",
      code: "invalid_credentials",
    };
  }
  if (
    errorCode === "over_email_send_rate_limit" ||
    lower.includes("email rate limit exceeded") ||
    lower.includes("over_email_send_rate_limit")
  ) {
    return {
      message:
        "Email sending limit reached on the authentication provider. Please wait a few minutes and try again.",
    };
  }
  if (
    errorCode === "user_already_exists" ||
    errorCode === "email_exists" ||
    lower.includes("already registered") ||
    lower.includes("already been registered")
  ) {
    return {
      message: NEUTRAL_SIGNUP_MESSAGE,
    };
  }
  if (errorCode === "user_banned" || lower.includes("user is banned")) {
    return {
      message: "This account is currently restricted. Please contact support for assistance.",
    };
  }
  return { message };
}

export async function loginWithEmailPassword(formData: FormData) {
  const email = ((formData.get("email") as string) || "").trim().toLowerCase();
  const password = (formData.get("password") as string) || "";
  const next = formData.get("next") as string | null;

  const ip = await getRequestClientIp();
  const rl = await checkAuthRateLimitByIp(ip, "auth");
  if (!rl.success) {
    return { error: "Too many sign-in attempts. Please wait a minute and try again." };
  }

  const validation = authSchema
    .pick({ email: true, password: true })
    .safeParse({ email, password });
  if (!validation.success) {
    return { error: validation.error.errors[0].message };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error || !data.user) {
    logAuthFailure("loginWithEmailPassword", error);
    const mapped = mapSupabaseAuthError(error ?? { message: "Unable to sign in." });
    return { error: mapped.message, code: mapped.code };
  }

  // Ensure profile safely without ever breaking authentication if DB migrations are pending
  await ensureUserProfile(data.user);

  const role = await getUserRoleSafe(supabase, data.user.id);
  revalidatePath("/", "layout");

  if (role === "admin") {
    redirect("/admin");
  }

  redirect(getSafeRedirectUrl(next));
}

export async function signUpWithEmailPassword(formData: FormData) {
  const email = ((formData.get("email") as string) || "").trim().toLowerCase();
  const password = (formData.get("password") as string) || "";
  const confirmPassword = formData.get("confirmPassword") as string | null;
  const fullName = ((formData.get("fullName") as string) || "").trim();
  const next = formData.get("next") as string | null;

  const ip = await getRequestClientIp();
  const rl = await checkAuthRateLimitByIp(ip, "auth");
  if (!rl.success) {
    return { error: "Too many signup attempts. Please wait a minute and try again." };
  }

  const validation = authSchema.safeParse({ email, password, fullName });
  if (!validation.success) {
    return { error: validation.error.errors[0].message };
  }

  if (confirmPassword !== null && confirmPassword !== password) {
    return { error: "Passwords do not match." };
  }

  const supabase = await createClient();
  const safeNext = getSafeRedirectUrl(next || "/account");
  const origin = await getRequestOrigin();

  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo: `${origin}/auth/callback?next=${encodeURIComponent(safeNext)}`,
      data: {
        full_name: fullName,
      },
    },
  });

  if (error) {
    if (isDuplicateAccountError(error)) {
      return {
        success: true,
        requiresConfirmation: true,
        message: NEUTRAL_SIGNUP_MESSAGE,
      };
    }
    logAuthFailure("signUpWithEmailPassword", error);
    return { error: mapSupabaseAuthError(error).message };
  }

  // Return an identical neutral response when Supabase masks an existing account
  // (identities.length === 0) so callers cannot enumerate registered emails.
  if (
    data.user &&
    Array.isArray(data.user.identities) &&
    data.user.identities.length === 0
  ) {
    return {
      success: true,
      requiresConfirmation: true,
      message: NEUTRAL_SIGNUP_MESSAGE,
    };
  }

  if (data.user) {
    await ensureUserProfile(data.user);
  }

  if (data.session) {
    revalidatePath("/", "layout");
    redirect(safeNext);
  }

  return {
    success: true,
    requiresConfirmation: true,
    message: NEUTRAL_SIGNUP_MESSAGE,
  };
}

export async function resendConfirmationEmail(formData: FormData) {
  const email = ((formData.get("email") as string | null) || "").trim().toLowerCase();
  const ip = await getRequestClientIp();
  const rl = await checkAuthRateLimitByIp(ip, "auth");
  if (!rl.success) {
    return { error: "Please wait a minute before requesting another verification email." };
  }

  const validation = authSchema.pick({ email: true }).safeParse({ email });
  if (!validation.success) {
    return { error: validation.error.errors[0].message };
  }

  const supabase = await createClient();
  const origin = await getRequestOrigin();
  const { error } = await supabase.auth.resend({
    type: "signup",
    email,
    options: {
      emailRedirectTo: `${origin}/auth/callback?next=/account`,
    },
  });

  if (error) {
    if (isAccountStateLookupError(error)) {
      return {
        success: true,
        message: NEUTRAL_RESEND_MESSAGE,
      };
    }
    logAuthFailure("resendConfirmationEmail", error);
    return { error: mapSupabaseAuthError(error).message };
  }

  return {
    success: true,
    message: NEUTRAL_RESEND_MESSAGE,
  };
}

export async function loginWithGoogle(next?: string | null) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (supabaseUrl && supabaseKey && !supabaseUrl.includes("placeholder")) {
    try {
      const settingsRes = await fetch(`${supabaseUrl}/auth/v1/settings`, {
        headers: { apikey: supabaseKey },
        cache: "no-store",
      });
      if (settingsRes.ok) {
        const settings = (await settingsRes.json()) as {
          external?: { google?: boolean };
        };
        if (settings?.external?.google === false) {
          return {
            error:
              "Google sign-in is not enabled on this Supabase project yet. Please sign in with email and password.",
          };
        }
      }
    } catch {
      // Fall through to standard signInWithOAuth check
    }
  }

  const supabase = await createClient();
  const origin = await getRequestOrigin();
  const safeNext = getSafeRedirectUrl(next);

  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: `${origin}/auth/callback?next=${encodeURIComponent(safeNext)}`,
    },
  });

  if (error) {
    return { error: error.message };
  }

  if (data?.url) {
    redirect(data.url);
  }

  return { error: "Unable to initiate Google sign-in. Please try email login instead." };
}

export async function requestPasswordReset(formData: FormData) {
  const email = ((formData.get("email") as string | null) || "").trim().toLowerCase();
  const ip = await getRequestClientIp();
  const rl = await checkAuthRateLimitByIp(ip, "auth");
  if (!rl.success) {
    return { error: "Too many password reset requests. Please wait a minute and try again." };
  }

  const validation = authSchema.pick({ email: true }).safeParse({ email });

  if (!validation.success) {
    return { error: validation.error.errors[0].message };
  }

  const supabase = await createClient();
  const origin = await getRequestOrigin();
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${origin}/auth/callback?next=/reset-password`,
  });

  if (error) {
    if (isAccountStateLookupError(error)) {
      return {
        success: true,
        message: NEUTRAL_RESET_MESSAGE,
      };
    }
    logAuthFailure("requestPasswordReset", error);
    return { error: mapSupabaseAuthError(error).message };
  }

  return {
    success: true,
    message: NEUTRAL_RESET_MESSAGE,
  };
}

export async function updatePassword(formData: FormData) {
  const password = (formData.get("password") as string | null) || "";
  const confirmPassword = formData.get("confirmPassword") as string | null;
  const validation = authSchema.pick({ password: true }).safeParse({ password });

  if (!validation.success) {
    return { error: validation.error.errors[0].message };
  }

  if (confirmPassword !== null && confirmPassword !== password) {
    return { error: "Passwords do not match." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: "Your password reset session has expired. Please request a new link." };
  }

  const { error } = await supabase.auth.updateUser({ password });
  if (error) {
    logAuthFailure("updatePassword", error);
    return { error: mapSupabaseAuthError(error).message };
  }

  await supabase.auth.signOut();
  revalidatePath("/", "layout");
  redirect("/login?reset=success");
}

export async function logout() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  revalidatePath("/", "layout");
  redirect("/");
}
