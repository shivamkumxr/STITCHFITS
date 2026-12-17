"use server";

import { z } from "zod";
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { ensureUserProfile, getUserRoleSafe } from "@/lib/supabase/profile";
import { getSafeRedirectUrl } from "@/lib/utils";

const authSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address"),
  password: z.string().min(6, "Password must be at least 6 characters"),
  fullName: z.string().trim().min(2, "Please enter your full name").optional(),
});

async function getRequestOrigin(): Promise<string> {
  try {
    const headerList = await headers();
    const origin = headerList.get("origin");
    if (origin && /^https?:\/\//i.test(origin)) {
      return origin.replace(/\/+$/, "");
    }

    const host = headerList.get("x-forwarded-host") || headerList.get("host");
    if (host) {
      const protoHeader = headerList.get("x-forwarded-proto");
      const proto =
        protoHeader ||
        (host.startsWith("localhost") || host.startsWith("127.0.0.1") ? "http" : "https");
      return `${proto}://${host}`;
    }
  } catch {
    // Fallback outside request scope (e.g. unit tests)
  }

  return (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/+$/, "");
}

function mapSupabaseAuthError(message: string): {
  message: string;
  code?: "invalid_credentials";
} {
  const lower = message.toLowerCase();
  if (lower.includes("email not confirmed")) {
    return {
      message:
        "This account was created before password-only sign-in was enabled. Please sign up again or contact support.",
    };
  }
  if (lower.includes("invalid login credentials")) {
    return {
      message: "Incorrect email or password. Please check your credentials and try again.",
      code: "invalid_credentials",
    };
  }
  if (lower.includes("email rate limit exceeded") || lower.includes("over_email_send_rate_limit")) {
    return {
      message: "Authentication request limit reached. Please try again shortly.",
    };
  }
  if (lower.includes("already registered") || lower.includes("already been registered")) {
    return {
      message: "An account with this email already exists. Please sign in with your password.",
    };
  }
  return { message };
}

export async function loginWithEmailPassword(formData: FormData) {
  const email = ((formData.get("email") as string) || "").trim().toLowerCase();
  const password = (formData.get("password") as string) || "";
  const next = formData.get("next") as string | null;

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
    const mapped = mapSupabaseAuthError(error?.message || "Unable to sign in.");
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
  const fullName = ((formData.get("fullName") as string) || "").trim();
  const next = formData.get("next") as string | null;

  const validation = authSchema.safeParse({ email, password, fullName });
  if (!validation.success) {
    return { error: validation.error.errors[0].message };
  }

  const supabase = await createClient();
  const safeNext = getSafeRedirectUrl(next || "/account");

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const hasAdminCredentials =
    Boolean(supabaseUrl && serviceKey) &&
    !supabaseUrl!.includes("placeholder") &&
    !serviceKey!.includes("placeholder");

  if (hasAdminCredentials) {
    // Create password-hashed account directly in Supabase Auth without triggering confirmation emails
    const admin = createAdminClient();
    const { data: created, error: createError } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: {
        full_name: fullName,
      },
    });

    if (createError || !created.user) {
      return {
        error: mapSupabaseAuthError(createError?.message || "Unable to create account.").message,
      };
    }

    await ensureUserProfile(created.user);

    const { data: signInData, error: signInError } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (signInError || !signInData.user) {
      return {
        success: true,
        message: "Account created! Please sign in with your email and password.",
      };
    }

    revalidatePath("/", "layout");
    redirect(safeNext);
  }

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
    return { error: mapSupabaseAuthError(error.message).message };
  }

  if (
    data.user &&
    Array.isArray(data.user.identities) &&
    data.user.identities.length === 0
  ) {
    return {
      error: "An account with this email already exists. Please sign in with your password.",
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
    message: "Account created! Please sign in with your email and password.",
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
    return { error: mapSupabaseAuthError(error.message).message };
  }

  return {
    success: true,
    message: "If an account exists for that email, a password reset link has been sent.",
  };
}

export async function updatePassword(formData: FormData) {
  const password = (formData.get("password") as string | null) || "";
  const validation = authSchema.pick({ password: true }).safeParse({ password });

  if (!validation.success) {
    return { error: validation.error.errors[0].message };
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
    return { error: error.message };
  }

  revalidatePath("/", "layout");
  redirect("/account");
}

export async function logout() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  revalidatePath("/", "layout");
  redirect("/");
}
