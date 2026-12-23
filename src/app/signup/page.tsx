"use client";

import { useState, useEffect, Suspense, useTransition } from "react";
import Link from "next/link";
import Image from "next/image";
import { useSearchParams } from "next/navigation";
import { ArrowRight, ChevronLeft } from "lucide-react";
import {
  signUpWithEmailPassword,
  loginWithGoogle,
  resendConfirmationEmail,
} from "@/server/actions/auth";
import { isNextRedirectError } from "@/lib/utils";

type Step = "email" | "name" | "password";

function SignupForm() {
  const searchParams = useSearchParams();
  const next = searchParams.get("next") || "/account";

  const [step, setStep] = useState<Step>("email");
  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [resendStatus, setResendStatus] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const t = setInterval(() => setResendCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearInterval(t);
  }, [resendCooldown]);

  const handleResend = async () => {
    if (resendCooldown > 0 || !email.trim()) return;
    setResendStatus(null);
    const fd = new FormData();
    fd.set("email", email.trim());
    const res = await resendConfirmationEmail(fd);
    if (res?.error) {
      setResendStatus(res.error);
    } else {
      setResendStatus(res?.message || "Verification email resent.");
      setResendCooldown(60);
    }
  };

  const handleEmailContinue = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = email.trim();
    if (!trimmed || !trimmed.includes("@") || !trimmed.includes(".")) {
      setError("Please enter a valid email address.");
      return;
    }
    setError(null);
    setStep("name");
  };

  const handleNameContinue = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || fullName.trim().length < 2) {
      setError("Please enter your full name.");
      return;
    }
    setError(null);
    setStep("password");
  };

  const handlePasswordSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    setError(null);
    setIsLoading(true);

    const formData = new FormData();
    formData.set("email", email);
    formData.set("password", password);
    formData.set("confirmPassword", confirmPassword);
    formData.set("fullName", fullName);
    formData.set("next", next);

    try {
      const result = await signUpWithEmailPassword(formData);
      if (result && "error" in result && result.error) {
        setError(result.error);
      } else if (result && "success" in result && result.success) {
        setSuccess(
          result.message ||
          "We sent a verification link to your email address. Please confirm your email to sign in."
        );
        setResendCooldown(60);
      }
    } catch (err) {
      if (!isNextRedirectError(err)) {
        setError("Unable to create account right now. Please try again.");
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleGoogleLogin = () => {
    setError(null);
    startTransition(async () => {
      try {
        const result = await loginWithGoogle(next);
        if (result && "error" in result && result.error) {
          setError(result.error);
        }
      } catch (err) {
        if (!isNextRedirectError(err)) {
          setError("Failed to start Google sign-in. Please register with email.");
        }
      }
    });
  };

  if (success) {
    return (
      <div className="flex flex-col flex-1 items-center justify-center text-center gap-4">
        <div className="w-12 h-12 rounded-full border border-[#2A2A2A] flex items-center justify-center">
          <svg className="w-5 h-5 text-[#F0EBE1]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
          </svg>
        </div>
        <p className="text-[#F0EBE1] text-sm leading-relaxed">{success}</p>
        <p className="text-[#A09B96] text-xs">{email}</p>
        {resendStatus && (
          <p className="text-[#C9A84C] text-[11px] leading-relaxed">{resendStatus}</p>
        )}
        <div className="flex flex-col items-center gap-3 pt-1">
          <Link
            href="/login"
            className="inline-flex items-center gap-2 px-6 py-3 bg-[#F0EBE1] text-[#080808] rounded-full text-xs font-semibold tracking-[0.15em] hover:bg-white transition-colors"
          >
            SIGN IN
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
          <button
            type="button"
            onClick={handleResend}
            disabled={resendCooldown > 0}
            className="text-[11px] text-[#A09B96] underline underline-offset-2 hover:text-[#F0EBE1] disabled:opacity-50"
          >
            {resendCooldown > 0
              ? `Resend verification email in ${resendCooldown}s`
              : "Resend verification email"}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col flex-1">
      {step === "email" && (
        <form onSubmit={handleEmailContinue} className="flex flex-col flex-1">
          <p className="text-[#9E9891] text-[10px] font-medium tracking-[0.15em] uppercase mb-5">
            ENTER EMAIL ADDRESS
          </p>

          <div
            className={`border-b pb-2 transition-colors ${error ? "border-red-500" : "border-[#2A2A2A] focus-within:border-[#F0EBE1]"
              }`}
          >
            <input
              id="signup-email"
              name="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => { setEmail(e.target.value); setError(null); }}
              placeholder="you@example.com"
              className="w-full bg-transparent text-[#F0EBE1] text-base py-1 outline-none placeholder:text-[#333] caret-[#C9A84C]"
            />
          </div>

          {error && <p className="text-red-400 text-[11px] mt-2">{error}</p>}

          <div className="mt-8 space-y-3">
            <button
              type="submit"
              className="w-full flex items-center justify-between px-6 py-4 bg-[#F0EBE1] text-[#080808] rounded-full text-xs font-semibold tracking-[0.15em] hover:bg-white transition-colors"
            >
              CONTINUE
              <ArrowRight className="w-4 h-4 flex-shrink-0" />
            </button>

            <div className="flex items-center gap-3 py-1">
              <div className="flex-1 h-px bg-[#1C1C1C]" />
              <span className="text-[#3A3A3A] text-[10px] tracking-[0.12em] uppercase">or</span>
              <div className="flex-1 h-px bg-[#1C1C1C]" />
            </div>

            <button
              type="button"
              onClick={handleGoogleLogin}
              disabled={isPending}
              className="w-full flex items-center justify-center gap-3 py-3.5 px-6 border border-[#232323] rounded-full text-[#A09B96] text-[11px] font-medium tracking-[0.08em] hover:border-[#3A3A3A] hover:text-[#F0EBE1] transition-colors disabled:opacity-50"
            >
              <svg className="w-4 h-4 flex-shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path fill="#EA4335" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l3.66-2.85z" />
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53l-3.66 2.84C3.99 20.53 7.7 23 12 23z" />
                <path fill="#FBBC05" d="M5.84 14.09l-3.66 2.85C1.43 15.45 1 13.78 1 12s.43-3.45 1.18-4.94l3.66 2.84z" />
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31l3.57 2.77c2.08-1.92 3.28-4.74 3.28-8.09z" />
              </svg>
              {isPending ? "Redirecting..." : "Continue with Google"}
            </button>
          </div>
        </form>
      )}

      {step === "name" && (
        <form onSubmit={handleNameContinue} className="flex flex-col flex-1">
          <button
            type="button"
            onClick={() => { setStep("email"); setError(null); }}
            className="flex items-center gap-1.5 text-[#4A4540] text-[11px] hover:text-[#F0EBE1] transition-colors mb-5 -ml-0.5 self-start"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
            {email}
          </button>

          <p className="text-[#9E9891] text-[10px] font-medium tracking-[0.15em] uppercase mb-5">
            YOUR FULL NAME
          </p>

          <div
            className={`border-b pb-2 transition-colors ${error ? "border-red-500" : "border-[#2A2A2A] focus-within:border-[#F0EBE1]"
              }`}
          >
            <input
              id="signup-name"
              name="fullName"
              type="text"
              autoComplete="name"
              required
              value={fullName}
              onChange={(e) => { setFullName(e.target.value); setError(null); }}
              placeholder="Riya Sharma"
              autoFocus
              className="w-full bg-transparent text-[#F0EBE1] text-base py-1 outline-none placeholder:text-[#333] caret-[#C9A84C]"
            />
          </div>

          {error && <p className="text-red-400 text-[11px] mt-2">{error}</p>}

          <div className="mt-8">
            <button
              type="submit"
              className="w-full flex items-center justify-between px-6 py-4 bg-[#F0EBE1] text-[#080808] rounded-full text-xs font-semibold tracking-[0.15em] hover:bg-white transition-colors"
            >
              CONTINUE
              <ArrowRight className="w-4 h-4 flex-shrink-0" />
            </button>
          </div>
        </form>
      )}

      {step === "password" && (
        <form onSubmit={handlePasswordSubmit} className="flex flex-col flex-1">
          <button
            type="button"
            onClick={() => {
              setStep("name");
              setError(null);
              setPassword("");
              setConfirmPassword("");
            }}
            className="flex items-center gap-1.5 text-[#4A4540] text-[11px] hover:text-[#F0EBE1] transition-colors mb-5 -ml-0.5 self-start"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
            {fullName}
          </button>

          <p className="text-[#9E9891] text-[10px] font-medium tracking-[0.15em] uppercase mb-5">
            CREATE A PASSWORD
          </p>

          <div
            className={`border-b pb-2 transition-colors ${error ? "border-red-500" : "border-[#2A2A2A] focus-within:border-[#F0EBE1]"
              }`}
          >
            <input
              id="signup-password"
              name="password"
              type="password"
              autoComplete="new-password"
              required
              minLength={6}
              value={password}
              onChange={(e) => { setPassword(e.target.value); setError(null); }}
              placeholder="Min. 6 characters"
              autoFocus
              className="w-full bg-transparent text-[#F0EBE1] text-base py-1 outline-none placeholder:text-[#333] caret-[#C9A84C]"
            />
          </div>

          <div
            className={`mt-5 border-b pb-2 transition-colors ${error ? "border-red-500" : "border-[#2A2A2A] focus-within:border-[#F0EBE1]"
              }`}
          >
            <label
              htmlFor="signup-confirm-password"
              className="text-[#9E9891] text-[10px] font-medium tracking-[0.15em] uppercase block mb-2"
            >
              Confirm Password
            </label>
            <input
              id="signup-confirm-password"
              name="confirmPassword"
              type="password"
              autoComplete="new-password"
              required
              minLength={6}
              value={confirmPassword}
              onChange={(e) => { setConfirmPassword(e.target.value); setError(null); }}
              placeholder="Re-enter password"
              className="w-full bg-transparent text-[#F0EBE1] text-base py-1 outline-none placeholder:text-[#333] caret-[#C9A84C]"
            />
          </div>

          {error && <p className="text-red-400 text-[11px] mt-2">{error}</p>}

          <div className="mt-8">
            <button
              type="submit"
              disabled={isLoading}
              className="w-full flex items-center justify-between px-6 py-4 bg-[#F0EBE1] text-[#080808] rounded-full text-xs font-semibold tracking-[0.15em] hover:bg-white transition-colors disabled:opacity-50"
            >
              {isLoading ? "CREATING ACCOUNT..." : "CREATE ACCOUNT"}
              {!isLoading && <ArrowRight className="w-4 h-4 flex-shrink-0" />}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

export default function SignupPage() {
  return (
    <div className="fixed inset-0 z-50 bg-[#080808] overflow-y-auto flex flex-col">
      {/* Hero image */}
      <div className="relative w-full flex-shrink-0" style={{ minHeight: "54vh" }}>
        <Image
          src="https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=900&q=90"
          alt="StitchFits — discover your style"
          fill
          priority
          sizes="100vw"
          className="object-cover object-center"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              "linear-gradient(to bottom, transparent 40%, rgba(8,8,8,0.55) 70%, #080808 100%)",
          }}
        />

        <Link
          href="/"
          aria-label="Back to home"
          className="absolute top-5 left-5 flex items-center justify-center w-9 h-9 text-white/70 hover:text-white transition-opacity"
        >
          <ChevronLeft className="w-6 h-6" />
        </Link>

        <div className="absolute bottom-7 left-0 right-0 flex justify-center pointer-events-none">
          <span className="text-white text-[22px] font-bold tracking-[0.35em] select-none">
            STITCHFITS
          </span>
        </div>
      </div>

      {/* Form panel */}
      <div className="flex-1 flex flex-col px-6 pt-8 pb-8 w-full max-w-sm mx-auto">
        <Suspense fallback={<div className="flex-1" />}>
          <SignupForm />
        </Suspense>

        <p className="mt-auto pt-8 text-center text-[#3A3A3A] text-[10px] leading-[1.7]">
          By continuing, you agree to STITCHFITS&apos;{" "}
          <Link
            href="/legal/terms"
            className="underline underline-offset-2 hover:text-[#9E9891] transition-colors"
          >
            Terms &amp; Conditions
          </Link>{" "}
          and{" "}
          <Link
            href="/legal/privacy"
            className="underline underline-offset-2 hover:text-[#9E9891] transition-colors"
          >
            Privacy Policy
          </Link>
          .
        </p>

        <p className="mt-4 text-center text-[#3A3A3A] text-[10px]">
          Already have an account?{" "}
          <Link
            href="/login"
            className="text-[#A09B96] underline underline-offset-2 hover:text-[#F0EBE1] transition-colors"
          >
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
