"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { MessageSquare } from "lucide-react";

const LazySupportAssistantWidget = dynamic(
  () =>
    import("@/components/assistant/SupportAssistantWidget").then(
      (mod) => mod.SupportAssistantWidget
    ),
  { ssr: false }
);

export function SupportAssistantLoader() {
  const [activated, setActivated] = useState(false);

  if (!activated) {
    return (
      <div className="fixed bottom-4 right-4 sm:bottom-6 sm:right-6 z-40">
        <button
          type="button"
          onClick={() => setActivated(true)}
          className="flex items-center gap-2 px-3.5 py-2.5 sm:px-4 sm:py-3 bg-[#141414] text-white text-xs font-medium rounded-full shadow-lg hover:bg-[#2A2A2A] transition-colors"
          aria-label="Ask support"
        >
          <MessageSquare className="w-4 h-4" />
          <span className="hidden sm:inline">Ask support</span>
          <span className="sm:hidden">Help</span>
        </button>
      </div>
    );
  }

  return <LazySupportAssistantWidget defaultOpen />;
}
