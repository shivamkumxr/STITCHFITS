import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { ensureUserProfile } from "@/lib/supabase/profile";
import { getSafeRedirectUrl } from "@/lib/utils";

const VALID_OTP_TYPES = new Set<EmailOtpType>([
  "signup",
  "invite",
  "magiclink",
  "recovery",
  "email_change",
  "email",
]);

export async function GET(request: NextRequest) {
  const requestUrl = new URL(request.url);
  const code = requestUrl.searchParams.get("code");
  const tokenHash = requestUrl.searchParams.get("token_hash");
  const rawType = requestUrl.searchParams.get("type");
  const nextParam = requestUrl.searchParams.get("next");
  const upstreamError =
    requestUrl.searchParams.get("error_description") ||
    requestUrl.searchParams.get("error");

  if (upstreamError) {
    const loginUrl = new URL("/login", requestUrl.origin);
    loginUrl.searchParams.set("error", upstreamError);
    return NextResponse.redirect(loginUrl);
  }

  const supabase = await createClient();

  if (code) {
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      if (data.user) {
        await ensureUserProfile(data.user);
      }
      const safeNext = getSafeRedirectUrl(nextParam ?? "/");
      return NextResponse.redirect(new URL(safeNext, requestUrl.origin));
    }
    const loginUrl = new URL("/login", requestUrl.origin);
    loginUrl.searchParams.set("error", error.message || "Authentication failed. Please try again.");
    return NextResponse.redirect(loginUrl);
  }

  if (tokenHash && rawType && VALID_OTP_TYPES.has(rawType as EmailOtpType)) {
    const type = rawType as EmailOtpType;
    const { data, error } = await supabase.auth.verifyOtp({
      type,
      token_hash: tokenHash,
    });
    if (!error) {
      if (data.user) {
        await ensureUserProfile(data.user);
      }
      const defaultTarget = type === "recovery" ? "/reset-password" : "/";
      const safeNext = getSafeRedirectUrl(nextParam ?? defaultTarget);
      return NextResponse.redirect(new URL(safeNext, requestUrl.origin));
    }
    const loginUrl = new URL("/login", requestUrl.origin);
    loginUrl.searchParams.set("error", error.message || "Verification link expired or invalid.");
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.redirect(
    new URL("/login?error=Authentication%20link%20invalid%20or%20expired.", requestUrl.origin)
  );
}
