"use client";

import { useEffect } from "react";
import { AlertCircle, RotateCcw } from "lucide-react";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Global crash caught:", error);
  }, [error]);

  return (
    <html lang="en">
      <body className="min-h-screen w-full flex flex-col items-center justify-center bg-[#FAFAF8] text-[#141414] antialiased p-6">
        <div className="max-w-md w-full text-center space-y-4">
          <div className="w-12 h-12 mx-auto rounded-full bg-[#F4F2EE] border border-[#E8E4DD] flex items-center justify-center text-[#141414]">
            <AlertCircle className="w-5 h-5 text-[#C9A84C]" />
          </div>
          <span className="text-xs font-mono uppercase tracking-widest text-[#736D66] block">
            Critical Interruption
          </span>
          <h1 className="text-2xl sm:text-3xl font-normal text-[#141414] tracking-tight">
            Application Error
          </h1>
          <p className="text-xs text-[#736D66] leading-relaxed">
            An unexpected error prevented the application from rendering. Please refresh or retry.
          </p>
          <div className="pt-4">
            <button
              onClick={() => reset()}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#141414] text-white text-xs font-medium hover:bg-[#2A2A2A] transition-colors shadow-xs"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reload Page
            </button>
          </div>
        </div>
      </body>
    </html>
  );
}
