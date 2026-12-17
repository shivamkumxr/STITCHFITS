"use client";

import { useState, useRef } from "react";
import { ChevronLeft, ChevronRight, Copy, Check } from "lucide-react";

const OFFERS = [
  {
    code: "FIRST10",
    label: "10% off your first order",
    subtext: "Valid on all products",
  },
  {
    code: "STYLE15",
    label: "15% off on ₹2,000+",
    subtext: "Min. cart value ₹2,000",
  },
  {
    code: "FLEXI20",
    label: "Extra 20% off on ₹5,000+",
    subtext: "Limited period offer",
  },
];

export function OfferStrip() {
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [scrollIndex, setScrollIndex] = useState(0);
  const stripRef = useRef<HTMLDivElement>(null);

  const handleCopy = (code: string) => {
    navigator.clipboard.writeText(code).catch(() => {});
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(null), 2000);
  };

  const scroll = (dir: "left" | "right") => {
    const next = dir === "right" ? scrollIndex + 1 : scrollIndex - 1;
    const clamped = Math.max(0, Math.min(OFFERS.length - 1, next));
    setScrollIndex(clamped);
    const strip = stripRef.current;
    if (!strip) return;
    const card = strip.children[clamped] as HTMLElement | undefined;
    card?.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "center" });
  };

  return (
    <div className="relative">
      <p className="text-[10px] uppercase tracking-[0.15em] text-[#736D66] font-medium mb-2">
        Available Offers
      </p>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => scroll("left")}
          disabled={scrollIndex === 0}
          aria-label="Previous offer"
          className="flex-shrink-0 w-6 h-6 rounded-full border border-[#E8E4DD] flex items-center justify-center text-[#736D66] hover:border-[#141414] hover:text-[#141414] transition-colors disabled:opacity-30 disabled:pointer-events-none"
        >
          <ChevronLeft className="w-3.5 h-3.5" />
        </button>

        <div
          ref={stripRef}
          className="flex gap-2.5 overflow-x-auto no-scrollbar flex-1 snap-x snap-mandatory"
        >
          {OFFERS.map((offer) => {
            const isCopied = copiedCode === offer.code;
            return (
              <div
                key={offer.code}
                className="flex-shrink-0 w-full snap-start border border-dashed border-[#C9A84C]/60 rounded-xl px-4 py-3 bg-[#FAFAF8] flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2 mb-0.5">
                    <span className="text-xs font-semibold text-[#141414] font-mono tracking-wider">
                      {offer.code}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#736D66] leading-tight">{offer.label}</p>
                  <p className="text-[10px] text-[#A09B96]">{offer.subtext}</p>
                </div>

                <button
                  type="button"
                  onClick={() => handleCopy(offer.code)}
                  aria-label={isCopied ? "Code copied" : `Copy code ${offer.code}`}
                  className={`flex-shrink-0 flex items-center gap-1 px-3 py-1.5 rounded-lg text-[10px] font-medium border transition-colors ${
                    isCopied
                      ? "bg-[#444C3D] text-white border-[#444C3D]"
                      : "bg-white text-[#736D66] border-[#E8E4DD] hover:border-[#141414] hover:text-[#141414]"
                  }`}
                >
                  {isCopied ? (
                    <>
                      <Check className="w-3 h-3" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3" />
                      COPY
                    </>
                  )}
                </button>
              </div>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => scroll("right")}
          disabled={scrollIndex === OFFERS.length - 1}
          aria-label="Next offer"
          className="flex-shrink-0 w-6 h-6 rounded-full border border-[#E8E4DD] flex items-center justify-center text-[#736D66] hover:border-[#141414] hover:text-[#141414] transition-colors disabled:opacity-30 disabled:pointer-events-none"
        >
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
