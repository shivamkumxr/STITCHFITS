"use client";

import { useState, useRef } from "react";
import Image from "next/image";

export interface CardImageSwapProps {
  images: string[];
  alt: string;
  aspectRatio?: string;
  lookMode?: boolean;
  sizes?: string;
  priority?: boolean;
  className?: string;
  badge?: React.ReactNode;
}

export function CardImageSwap({
  images,
  alt,
  aspectRatio = "aspect-[4/5]",
  lookMode = false,
  sizes = "(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 20vw",
  priority = false,
  className = "",
  badge,
}: CardImageSwapProps) {
  // Filter valid image string URLs
  const validImages = Array.isArray(images)
    ? images.filter((img) => typeof img === "string" && img.trim().length > 0)
    : [];

  const fallback = "https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?w=600&q=80";
  const displayImages = validImages.length > 0 ? validImages : [fallback];
  const hasMultiple = displayImages.length > 1;

  const [activeIndex, setActiveIndex] = useState(0);
  const [isHovered, setIsHovered] = useState(false);
  const [hasInteracted, setHasInteracted] = useState(false);
  const touchStartX = useRef<number | null>(null);

  // Desktop hover smoothly crossfades to the 2nd image (index 1)
  const currentIndex =
    isHovered && hasMultiple
      ? activeIndex === 0
        ? 1
        : activeIndex
      : activeIndex;

  const handleTouchStart = (e: React.TouchEvent) => {
    if (!hasMultiple) return;
    setHasInteracted(true);
    touchStartX.current = e.touches[0].clientX;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (!hasMultiple || touchStartX.current === null) return;
    const touchEndX = e.changedTouches[0].clientX;
    const diff = touchStartX.current - touchEndX;
    if (Math.abs(diff) > 35) {
      if (diff > 0) {
        // Swipe left -> next image
        setActiveIndex((prev) => (prev + 1) % displayImages.length);
      } else {
        // Swipe right -> prev image
        setActiveIndex((prev) => (prev - 1 + displayImages.length) % displayImages.length);
      }
    }
    touchStartX.current = null;
  };

  return (
    <div
      className={`group relative ${aspectRatio} w-full overflow-hidden ${
        lookMode ? "bg-[#141414]" : "bg-[#F4F2EE]"
      } ${className}`}
      onMouseEnter={() => {
        if (hasMultiple) {
          setHasInteracted(true);
          setIsHovered(true);
        }
      }}
      onMouseLeave={() => hasMultiple && setIsHovered(false)}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      {/* Mount only active image until user interacts (avoids downloading 2-6x hidden images on initial load) */}
      {displayImages.map((imgUrl, idx) => {
        const isVisible = idx === currentIndex;
        const shouldMount = isVisible || (hasInteracted && idx === (currentIndex === 0 ? 1 : currentIndex));
        if (!shouldMount) return null;

        return (
          <div
            key={imgUrl + idx}
            className={`absolute inset-0 transition-opacity duration-300 ease-out ${
              isVisible ? "opacity-100 z-10" : "opacity-0 z-0 pointer-events-none"
            }`}
          >
            {lookMode ? (
              <>
                {/* Subtle CSS ambient backdrop without duplicating a second Image request */}
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-b from-[#2A2622] via-[#1C1A18] to-[#141414] pointer-events-none"
                />

                {/* Sharp uncropped full model look */}
                <Image
                  src={imgUrl}
                  alt={alt}
                  fill
                  sizes={sizes}
                  priority={priority && idx === 0}
                  className="z-10 object-contain object-center group-hover:scale-[1.03] transition-transform duration-500"
                />
              </>
            ) : (
              <Image
                src={imgUrl}
                alt={alt}
                fill
                sizes={sizes}
                priority={priority && idx === 0}
                className="object-cover object-top group-hover:scale-[1.03] transition-transform duration-500"
              />
            )}
          </div>
        );
      })}

      {/* Badge Overlay */}
      {badge && <div className="absolute top-2 left-2 z-20 pointer-events-none">{badge}</div>}

      {/* Dot Indicators for Mobile/Touch and Desktop Hover (Only if item has multiple images) */}
      {hasMultiple && (
        <div
          className="absolute bottom-2 inset-x-0 z-20 flex items-center justify-center gap-1.5 pointer-events-auto"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
          }}
          onTouchStart={(e) => {
            e.stopPropagation();
          }}
          onTouchEnd={(e) => {
            e.stopPropagation();
          }}
        >
          {displayImages.slice(0, 5).map((_, dotIdx) => (
            <button
              key={dotIdx}
              type="button"
              aria-label={`View image ${dotIdx + 1}`}
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setActiveIndex(dotIdx);
              }}
              className={`h-1.5 rounded-full transition-[width,background-color] duration-300 ${
                currentIndex === dotIdx
                  ? "w-3.5 bg-white shadow-xs"
                  : "w-1.5 bg-white/50 hover:bg-white/80"
              }`}
            />
          ))}
        </div>
      )}
    </div>
  );
}
