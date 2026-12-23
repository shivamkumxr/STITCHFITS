import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { ensureUserProfile } from "@/lib/supabase/profile";
import { resolveSafeAuthOrigin } from "@/lib/auth/origin";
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
  const trustedOrigin = resolveSafeAuthOrigin({
    originHeader: request.headers.get("origin"),
    forwardedHost: request.headers.get("x-forwarded-host"),
    hostHeader: request.headers.get("host"),
    forwardedProto: request.headers.get("x-forwarded-proto"),
    fallbackUrl: requestUrl.origin,
  });
  const code = requestUrl.searchParams.get("code");
  const tokenHash = requestUrl.searchParams.get("token_hash");
  const rawType = requestUrl.searchParams.get("type");
  const nextParam = requestUrl.searchParams.get("next");
  const upstreamError =
    requestUrl.searchParams.get("error_description") ||
    requestUrl.searchParams.get("error");

  if (upstreamError) {
    const loginUrl = new URL("/login", trustedOrigin);
    const lowerErr = upstreamError.toLowerCase();
    loginUrl.searchParams.set(
      "error",
      lowerErr.includes("access_denied")
        ? "oauth_cancelled"
        : lowerErr.includes("expired") || lowerErr.includes("invalid")
        ? "link_expired"
        : upstreamError
    );
    return NextResponse.redirect(loginUrl);
  }

  const supabase = await createClient();

  if (code) {
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      if (data.user) {
        await ensureUserProfile(data.user);
      }
      const safeNext = getSafeRedirectUrl(nextParam ?? "/account");
      return NextResponse.redirect(new URL(safeNext, trustedOrigin));
    }
    const loginUrl = new URL("/login", trustedOrigin);
    const msg = error.message || "Authentication failed. Please try again.";
    loginUrl.searchParams.set(
      "error",
      /expired|invalid/i.test(msg) ? "link_expired" : msg
    );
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
      if (type === "recovery") {
        return NextResponse.redirect(new URL("/reset-password", trustedOrigin));
      }
      if (type === "signup" || type === "email") {
        const target = nextParam ? getSafeRedirectUrl(nextParam) : "/login?verified=true";
        return NextResponse.redirect(new URL(target, trustedOrigin));
      }
      const safeNext = getSafeRedirectUrl(nextParam ?? "/account");
      return NextResponse.redirect(new URL(safeNext, trustedOrigin));
    }
    const loginUrl = new URL("/login", trustedOrigin);
    loginUrl.searchParams.set("error", "link_expired");
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.redirect(new URL("/login?error=link_expired", trustedOrigin));
}
