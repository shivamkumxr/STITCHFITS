"use client";

import { useEffect } from "react";
import Link from "next/link";
import { AlertCircle, RotateCcw } from "lucide-react";

export default function ErrorBoundary({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("App boundary error caught:", error);
  }, [error]);

  return (
    <div className="site-container py-24 sm:py-32 flex flex-col items-center justify-center text-center">
      <div className="w-12 h-12 rounded-full bg-[#F4F2EE] border border-[#E8E4DD] flex items-center justify-center text-[#141414] mb-4">
        <AlertCircle className="w-5 h-5 text-[#C9A84C]" />
      </div>

      <span className="text-xs font-mono uppercase tracking-widest text-[#736D66]">
        Atelier Notice · Unexpected Interruption
      </span>

      <h1 className="mt-3 text-2xl sm:text-3xl font-normal text-[#141414] tracking-tight font-serif">
        We encountered a momentary glitch.
      </h1>

      <p className="mt-2 text-xs sm:text-sm text-[#736D66] max-w-md leading-relaxed">
        Our styling engine was unable to complete this request. You can attempt to retry the action or return to the main collection.
      </p>

      <div className="mt-8 flex items-center gap-3">
        <button
          onClick={() => reset()}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#141414] text-white text-xs font-medium hover:bg-[#2A2A2A] transition-colors shadow-xs"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Try Again
        </button>

        <Link
          href="/"
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border border-[#E8E4DD] bg-white text-[#141414] text-xs font-medium hover:bg-[#F4F2EE] transition-colors"
        >
          Return to Atelier
        </Link>
      </div>
    </div>
  );
}
