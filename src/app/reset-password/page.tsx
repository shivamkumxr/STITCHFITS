"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { ArrowRight, ChevronLeft } from "lucide-react";
import { updatePassword } from "@/server/actions/auth";
import { createClient } from "@/lib/supabase/client";

export default function ResetPasswordPage() {
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [sessionState, setSessionState] = useState<"checking" | "valid" | "expired">("checking");

  useEffect(() => {
    let active = true;
    const supabase = createClient();
    supabase.auth
      .getUser()
      .then(({ data }) => {
        if (!active) return;
        setSessionState(data.user ? "valid" : "expired");
      })
      .catch(() => {
        if (active) setSessionState("expired");
      });
    return () => {
      active = false;
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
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
    formData.set("password", password);
    formData.set("confirmPassword", confirmPassword);

    try {
      const res = await updatePassword(formData);
      if (res?.error) {
        setError(res.error);
      }
    } catch (err) {
      const isRedirect =
        typeof err === "object" &&
        err !== null &&
        "digest" in err &&
        typeof (err as { digest?: unknown }).digest === "string" &&
        (err as { digest: string }).digest.startsWith("NEXT_REDIRECT");
      if (!isRedirect) {
        setError("Unable to update password. Please request a new reset link.");
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#080808] overflow-y-auto flex flex-col justify-center px-6 py-12">
      <Link
        href="/login"
        aria-label="Back to login"
        className="absolute top-6 left-6 flex items-center gap-1.5 text-xs text-white/70 hover:text-white transition-opacity"
      >
        <ChevronLeft className="w-4 h-4" />
        Back to sign in
      </Link>

      <div className="w-full max-w-sm mx-auto space-y-6">
        <div className="text-center space-y-2">
          <span className="text-white text-lg font-bold tracking-[0.35em] block">
            STITCHFITS
          </span>
          <h1 className="text-[#F0EBE1] text-xl font-normal">Choose a new password</h1>
          <p className="text-[#A09B96] text-xs">
            Enter a new password for your StitchFits account.
          </p>
        </div>

        {sessionState === "checking" ? (
          <p className="text-center text-xs text-[#A09B96]">Verifying recovery session...</p>
        ) : sessionState === "expired" ? (
          <div className="p-5 rounded-xl border border-[#2A2A2A] bg-[#0C0C0C] text-center space-y-4">
            <p className="text-xs text-[#F0EBE1] leading-relaxed">
              Your password recovery session is missing or has expired. Please request a new reset link.
            </p>
            <Link
              href="/forgot-password"
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#F0EBE1] text-[#080808] rounded-full text-xs font-semibold tracking-[0.12em]"
            >
              REQUEST NEW LINK
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        ) : (
        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="border-b border-[#2A2A2A] focus-within:border-[#F0EBE1] pb-2">
            <label
              htmlFor="new-password"
              className="text-[#9E9891] text-[10px] font-medium tracking-[0.15em] uppercase block mb-2"
            >
              New Password
            </label>
            <input
              id="new-password"
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Min. 6 characters"
              className="w-full bg-transparent text-[#F0EBE1] text-base py-1 outline-none placeholder:text-[#333] caret-[#C9A84C]"
            />
          </div>

          <div className="border-b border-[#2A2A2A] focus-within:border-[#F0EBE1] pb-2">
            <label
              htmlFor="confirm-password"
              className="text-[#9E9891] text-[10px] font-medium tracking-[0.15em] uppercase block mb-2"
            >
              Confirm Password
            </label>
            <input
              id="confirm-password"
              type="password"
              required
              minLength={6}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Re-enter password"
              className="w-full bg-transparent text-[#F0EBE1] text-base py-1 outline-none placeholder:text-[#333] caret-[#C9A84C]"
            />
          </div>

          {error && <p className="text-red-400 text-[11px]">{error}</p>}

          <button
            type="submit"
            disabled={isLoading}
            className="w-full flex items-center justify-between px-6 py-4 bg-[#F0EBE1] text-[#080808] rounded-full text-xs font-semibold tracking-[0.15em] hover:bg-white transition-colors disabled:opacity-50"
          >
            {isLoading ? "UPDATING..." : "UPDATE PASSWORD"}
            {!isLoading && <ArrowRight className="w-4 h-4" />}
          </button>
        </form>
        )}
      </div>
    </div>
  );
}
