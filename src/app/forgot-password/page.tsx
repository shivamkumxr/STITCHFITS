"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, ChevronLeft } from "lucide-react";
import { requestPasswordReset } from "@/server/actions/auth";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setIsLoading(true);

    const formData = new FormData();
    formData.set("email", email.trim());

    try {
      const res = await requestPasswordReset(formData);
      if (res?.error) {
        setError(res.error);
      } else if (res?.success) {
        setSuccess(res.message || "Reset link sent.");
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
          <h1 className="text-[#F0EBE1] text-xl font-normal">Reset your password</h1>
          <p className="text-[#A09B96] text-xs leading-relaxed">
            Enter your email address and we will send a recovery link to reset your password.
          </p>
        </div>

        {success ? (
          <div className="p-4 rounded-xl border border-[#2A2A2A] bg-[#0C0C0C] text-center space-y-4">
            <p className="text-xs text-[#F0EBE1] leading-relaxed">{success}</p>
            <Link
              href="/login"
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#F0EBE1] text-[#080808] rounded-full text-xs font-semibold tracking-[0.12em]"
            >
              RETURN TO SIGN IN
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="border-b border-[#2A2A2A] focus-within:border-[#F0EBE1] pb-2">
              <label
                htmlFor="reset-email"
                className="text-[#9E9891] text-[10px] font-medium tracking-[0.15em] uppercase block mb-2"
              >
                Email Address
              </label>
              <input
                id="reset-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full bg-transparent text-[#F0EBE1] text-base py-1 outline-none placeholder:text-[#333] caret-[#C9A84C]"
              />
            </div>

            {error && <p className="text-red-400 text-[11px]">{error}</p>}

            <button
              type="submit"
              disabled={isLoading}
              className="w-full flex items-center justify-between px-6 py-4 bg-[#F0EBE1] text-[#080808] rounded-full text-xs font-semibold tracking-[0.15em] hover:bg-white transition-colors disabled:opacity-50"
            >
              {isLoading ? "SENDING LINK..." : "SEND RESET LINK"}
              {!isLoading && <ArrowRight className="w-4 h-4" />}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
