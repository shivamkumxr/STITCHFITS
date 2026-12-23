"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState, useCallback } from "react";
import { ArrowRight } from "lucide-react";

const SLIDES = [
  {
    id: "slide-1",
    image: "https://images.unsplash.com/photo-1490481651871-ab68de25d43d?w=1400&q=90",
    eyebrow: "Autumn Winter 2026",
    headline: "Dress the\nmoment.",
    subtext: "Curated looks styled to match your life — not just your wardrobe.",
    cta: { label: "Explore Looks", href: "/search" },
  },
  {
    id: "slide-2",
    image: "https://images.unsplash.com/photo-1509631179647-0177331693ae?w=1400&q=90",
    eyebrow: "Style that knows you",
    headline: "No scrolling.\nJust shopping.",
    subtext: "Describe what you need. Our stylist builds your complete outfit.",
    cta: { label: "Ask your Stylist", href: "/stylist" },
  },
  {
    id: "slide-3",
    image: "https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=1400&q=90",
    eyebrow: "New Arrivals",
    headline: "Minimal.\nEffortless.",
    subtext: "500+ curated pieces from India's top fashion labels.",
    cta: { label: "Shop All", href: "/search?sort=newest" },
  },
] as const;

const AUTOPLAY_MS = 4500;

export function HeroSection() {
  const [active, setActive] = useState(0);
  const [isHovered, setIsHovered] = useState(false);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const pointerStartX = useRef<number | null>(null);
  const reducedMotion =
    typeof window !== "undefined"
      ? window.matchMedia("(prefers-reduced-motion: reduce)").matches
      : false;

  const goTo = useCallback((index: number) => {
    setActive(((index % SLIDES.length) + SLIDES.length) % SLIDES.length);
  }, []);

  const next = useCallback(() => goTo(active + 1), [active, goTo]);
  const prev = useCallback(() => goTo(active - 1), [active, goTo]);

  // Autoplay
  useEffect(() => {
    if (reducedMotion || isHovered) {
      if (timerRef.current) clearInterval(timerRef.current);
      return;
    }
    timerRef.current = setInterval(next, AUTOPLAY_MS);
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [isHovered, next, reducedMotion]);

  // Swipe / pointer events
  const handlePointerDown = (e: React.PointerEvent) => {
    pointerStartX.current = e.clientX;
  };
  const handlePointerUp = (e: React.PointerEvent) => {
    if (pointerStartX.current === null) return;
    const delta = e.clientX - pointerStartX.current;
    if (Math.abs(delta) > 50) {
      if (delta < 0) next();
      else prev();
    }
    pointerStartX.current = null;
  };

  return (
    <section
      className="relative w-full overflow-hidden select-none"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
      aria-label="Featured collections"
    >
      {/* Slide track */}
      <div
        className="flex h-[68svh] min-h-[420px] sm:h-[82vh] sm:min-h-[560px] max-h-[860px]"
        style={{
          transform: `translateX(-${active * 100}%)`,
          transition: reducedMotion ? "none" : "transform 500ms ease-in-out",
          willChange: "transform",
        }}
      >
        {SLIDES.map((slide) => (
          <div
            key={slide.id}
            className="relative w-full flex-shrink-0 h-full"
            aria-hidden={SLIDES[active].id !== slide.id}
          >
            <Image
              src={slide.image}
              alt={slide.headline.replace("\n", " ")}
              fill
              priority={slide.id === "slide-1"}
              loading={slide.id === "slide-1" ? "eager" : "lazy"}
              quality={80}
              className="object-cover object-top sm:object-center"
              sizes="100vw"
              draggable={false}
            />
            {/* Scrim */}
            <div
              className="absolute inset-0 pointer-events-none"
              style={{
                background:
                  "linear-gradient(to top, rgba(0,0,0,0.72) 0%, rgba(0,0,0,0.36) 52%, transparent 80%)",
              }}
            />
            {/* Slide content */}
            <div className="absolute inset-x-0 bottom-0 site-container pb-12 sm:pb-16">
              <p className="text-[11px] sm:text-xs uppercase tracking-[0.25em] text-white/65 font-medium mb-3">
                {slide.eyebrow}
              </p>
              <h1 className="text-4xl sm:text-5xl lg:text-6xl font-normal text-white leading-[1.05] tracking-tight whitespace-pre-line mb-4">
                {slide.headline}
              </h1>
              <p className="text-sm sm:text-base text-white/75 leading-relaxed max-w-md mb-6">
                {slide.subtext}
              </p>
              <Link
                href={slide.cta.href}
                className="inline-flex items-center gap-2 px-6 py-3 bg-white text-[#141414] text-xs sm:text-sm font-medium rounded-full hover:bg-white/90 transition-colors shadow-sm"
              >
                {slide.cta.label}
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        ))}
      </div>


      {/* Progress dots */}
      <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex items-center gap-2">
        {SLIDES.map((slide, i) => (
          <button
            key={slide.id}
            type="button"
            onClick={() => goTo(i)}
            aria-label={`Go to slide ${i + 1}`}
            aria-current={i === active}
            className="h-1 rounded-full transition-[width,opacity] duration-300 bg-white"
            style={{
              width: i === active ? "24px" : "8px",
              opacity: i === active ? 1 : 0.45,
            }}
          />
        ))}
      </div>
    </section>
  );
}
