"use client";

import Link from "next/link";
import { Camera, Sparkles } from "lucide-react";

interface StylistPillBarProps {
  productId: string;
  productTitle: string;
}

const PROMPTS = [
  { label: "What material is this?", query: "What material is this" },
  { label: "Bottoms to pair with this", query: "Bottoms to pair with this" },
  { label: "Similar styles", query: "Similar styles" },
  { label: "Style for office", query: "Style for office" },
] as const;

export function StylistPillBar({ productId, productTitle }: StylistPillBarProps) {
  return (
    <div className="rounded-xl bg-[#FAFAF8] border border-[#E8E4DD] p-3">
      {/* Header */}
      <div className="flex items-center gap-1.5 mb-2.5">
        <Sparkles className="w-3.5 h-3.5 text-[#736D66]" strokeWidth={1.5} />
        <span className="text-[10px] uppercase tracking-[0.15em] text-[#736D66] font-medium">
          AI Stylist
        </span>
      </div>

      {/* Pill row */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
        {/* Camera / Visual search pill */}
        <Link
          href={`/try-on?productId=${encodeURIComponent(productId)}`}
          prefetch={false}
          aria-label="AI Virtual Try-On"
          className="flex-shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#141414] text-white text-[11px] font-medium hover:bg-[#2A2A2A] transition-colors"
        >
          <Camera className="w-3.5 h-3.5" />
          Try On
        </Link>

        {/* Text prompt pills */}
        {PROMPTS.map(({ label, query }) => (
          <Link
            key={query}
            href={`/stylist?q=${encodeURIComponent(`${query}: "${productTitle}"`)}&pid=${productId}`}
            className="flex-shrink-0 whitespace-nowrap px-3 py-1.5 rounded-full border border-[#E8E4DD] text-[#736D66] text-[11px] font-medium hover:border-[#141414] hover:text-[#141414] transition-colors bg-white"
          >
            {label}
          </Link>
        ))}
      </div>
    </div>
  );
}
