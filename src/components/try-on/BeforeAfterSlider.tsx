"use client";

import { useState, useRef } from "react";
import { MoveHorizontal } from "lucide-react";

interface BeforeAfterSliderProps {
  beforeSrc: string;
  afterSrc: string;
  beforeLabel?: string;
  afterLabel?: string;
}

export function BeforeAfterSlider({
  beforeSrc,
  afterSrc,
  beforeLabel = "Original Photo",
  afterLabel = "FASHN VTON v1.5",
}: BeforeAfterSliderProps) {
  const [sliderPos, setSliderPos] = useState(50);
  const containerRef = useRef<HTMLDivElement>(null);
  const draggingRef = useRef(false);

  const updateFromClientX = (clientX: number) => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0) return;
    const rawPct = ((clientX - rect.left) / rect.width) * 100;
    const clamped = Math.min(98, Math.max(2, Math.round(rawPct)));
    setSliderPos(clamped);
  };

  return (
    <div className="space-y-2">
      <div
        ref={containerRef}
        onPointerDown={(e) => {
          draggingRef.current = true;
          updateFromClientX(e.clientX);
        }}
        onPointerMove={(e) => {
          if (draggingRef.current) {
            updateFromClientX(e.clientX);
          }
        }}
        onPointerUp={() => {
          draggingRef.current = false;
        }}
        onPointerLeave={() => {
          draggingRef.current = false;
        }}
        className="relative w-full max-w-[360px] aspect-[3/4] mx-auto rounded-xl overflow-hidden border border-[#E8E4DD] bg-[#F4F2EE] select-none touch-none cursor-ew-resize"
      >
        {/* After layer (full background) */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={afterSrc}
          alt="Generated virtual try-on result"
          className="absolute inset-0 w-full h-full object-contain object-top bg-[#F4F2EE]"
          draggable={false}
        />

        {/* Before layer (clipped from right to reveal After) */}
        <div
          className="absolute inset-0 overflow-hidden"
          style={{ clipPath: `inset(0 ${100 - sliderPos}% 0 0)` }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={beforeSrc}
            alt="Original uploaded person photo"
            className="w-full h-full object-contain object-top bg-[#FAFAF8]"
            draggable={false}
          />
        </div>

        {/* Vertical divider & drag handle */}
        <div
          className="absolute top-0 bottom-0 w-0.5 bg-white shadow-sm pointer-events-none"
          style={{ left: `${sliderPos}%` }}
        >
          <div className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-[#141414] text-white border border-white/80 flex items-center justify-center shadow-md">
            <MoveHorizontal className="w-3.5 h-3.5" />
          </div>
        </div>

        {/* Labels */}
        <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-full bg-[#141414]/80 text-white text-[10px] font-medium pointer-events-none">
          {beforeLabel}
        </span>
        <span className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-full bg-white/90 text-[#141414] text-[10px] font-medium border border-[#E8E4DD] pointer-events-none">
          {afterLabel}
        </span>
      </div>

      <div className="max-w-[360px] mx-auto flex items-center gap-3 px-1">
        <span className="text-[10px] text-[#736D66] uppercase tracking-wider">Before</span>
        <input
          id="vton-compare-slider"
          name="compareSlider"
          type="range"
          min={2}
          max={98}
          value={sliderPos}
          onChange={(e) => setSliderPos(Number(e.target.value))}
          aria-label="Before and after comparison slider"
          className="flex-1 accent-[#141414] h-1.5 cursor-pointer"
        />
        <span className="text-[10px] text-[#736D66] uppercase tracking-wider">After</span>
      </div>
    </div>
  );
}
