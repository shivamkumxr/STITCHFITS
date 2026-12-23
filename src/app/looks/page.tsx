"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { formatPrice } from "@/lib/utils";
import { CardImageSwap } from "@/components/ui/CardImageSwap";
import { type CuratedLook } from "@/lib/data/looks-data";
import { LookBuyModal } from "@/components/looks/LookBuyModal";
import {
  getPersonalizedLooks,
  type PersonalizedLookItem,
  recordProductSelection,
  recordAffiliateClick,
} from "@/lib/user-tracker";

export default function LooksArchivePage() {
  const [selectedOccasion, setSelectedOccasion] = useState<string>("All");
  const [personalizedLooks, setPersonalizedLooks] = useState<PersonalizedLookItem[]>([]);
  const [activeBuyLook, setActiveBuyLook] = useState<CuratedLook | null>(null);

  const occasionTabs = [
    { key: "All", label: "All Outfits" },
    { key: "Party", label: "Party Wear" },
    { key: "Casual", label: "Everyday Casual" },
    { key: "Dinner", label: "Date Night" },
    { key: "Office", label: "Office Wear" },
    { key: "Festive", label: "Festive & Wedding" },
  ];

  useEffect(() => {
    let active = true;
    let receivedRemote = false;

    Promise.resolve().then(() => {
      if (active && !receivedRemote) {
        setPersonalizedLooks(getPersonalizedLooks());
      }
    });

    fetch("/api/looks")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && Array.isArray(data?.looks) && data.looks.length > 0) {
          receivedRemote = true;
          setPersonalizedLooks(getPersonalizedLooks(undefined, data.looks));
        }
      })
      .catch(() => { });
    return () => {
      active = false;
    };
  }, []);

  const handleBuyNow = (e: React.MouseEvent, look: CuratedLook) => {
    e.preventDefault();
    e.stopPropagation();

    // If Look has a single item
    if (look.items.length === 1) {
      const singleItem = look.items[0];
      const platforms = singleItem.product.availablePlatforms || [];
      if (platforms.length === 1) {
        recordProductSelection(singleItem.product);
        recordAffiliateClick(singleItem.product.id, platforms[0].platform, platforms[0].affiliateUrl);
        window.open(platforms[0].affiliateUrl, "_blank", "noopener,noreferrer,sponsored");
        return;
      }
    }

    // If multi-item look or single item with multiple platforms, open modal
    setActiveBuyLook(look);
  };

  const filteredLooks = personalizedLooks.filter(({ look }) => {
    if (selectedOccasion === "All") return true;
    return look.occasion.toLowerCase() === selectedOccasion.toLowerCase();
  });

  return (
    <div className="site-container py-8 sm:py-12">
      {/* Page Header */}
      <div className="mb-10 max-w-2xl">
        <h1 className="text-3xl sm:text-4xl font-normal tracking-tight text-[#141414]">
          Outfits for your style & taste
        </h1>
        <p className="mt-2 text-xs sm:text-sm text-[#736D66] leading-relaxed">
          Complete head-to-toe outfits styled for office wear, casual days, parties, and festive celebrations. Click any look to see the full set and try it on.
        </p>
      </div>

      {/* Occasion Filter Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-4 mb-8 border-b border-[#E8E4DD] no-scrollbar">
        {occasionTabs.map(({ key, label }) => (
          <button
            key={key}
            type="button"
            onClick={() => setSelectedOccasion(key)}
            className={`px-4 py-2 rounded-full text-xs font-medium transition-colors flex-shrink-0 ${selectedOccasion === key
              ? "bg-[#141414] text-white"
              : "bg-[#FAFAF9] text-[#736D66] hover:text-[#141414] border border-[#E8E4DD]"
              }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Looks Grid — 2 columns on mobile, 3 on tablet, 4 on desktop, 5 on wide screens */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4 sm:gap-5">
        {filteredLooks.map(({ look }) => {
          const totalPaise = look.items.reduce((acc, item) => acc + item.product.price, 0);

          return (
            <div
              key={look.id}
              className="bg-white border border-[#E8E4DD] rounded-2xl overflow-hidden shadow-xs hover:border-[#D1CCC4] transition-colors flex flex-col max-w-[330px] w-full mx-auto"
            >
              {/* Top: Model Image — 4:5 compact ratio container with blurred background, uncropped look & hover swap */}
              <Link href={`/looks/${look.id}`} className="block relative w-full overflow-hidden">
                <CardImageSwap
                  images={look.images && look.images.length > 0 ? look.images : [look.modelImage]}
                  alt={look.modelAlt}
                  aspectRatio="aspect-[4/5]"
                  lookMode={true}
                  sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, (max-width: 1440px) 25vw, 20vw"
                />
              </Link>

              {/* Look Info — flex-col so buttons are always at the bottom */}
              <div className="p-3.5 flex flex-col flex-1">
                {/* Price */}
                <span className="text-xs sm:text-sm font-semibold text-[#141414] mb-0.5">
                  {formatPrice(totalPaise)}
                </span>

                {/* Title */}
                <Link
                  href={`/looks/${look.id}`}
                  className="text-sm sm:text-base font-medium text-[#141414] hover:text-[#736D66] transition-colors leading-snug line-clamp-1"
                >
                  {look.title}
                </Link>

                {/* Description — capped at 2 lines */}
                <p className="text-xs text-[#736D66] line-clamp-2 mt-1 leading-relaxed">
                  {look.description}
                </p>

                {/* Buttons pinned to bottom */}
                <div className="mt-auto pt-3 border-t border-[#E8E4DD] grid grid-cols-2 gap-1.5 sm:gap-2">
                  <Link
                    href={`/looks/${look.id}?try=true`}
                    className="flex items-center justify-center py-2 px-1.5 sm:px-2.5 bg-white hover:bg-[#FAFAF9] border border-[#141414] text-[#141414] text-[11px] sm:text-xs font-medium rounded-lg transition-colors text-center whitespace-nowrap"
                  >
                    Try look
                  </Link>
                  <button
                    type="button"
                    onClick={(e) => handleBuyNow(e, look)}
                    className="flex items-center justify-center gap-1 py-2 px-1.5 sm:px-2.5 bg-[#141414] hover:bg-[#2A2A2A] text-white text-[11px] sm:text-xs font-medium rounded-lg transition-colors shadow-xs group/btn whitespace-nowrap"
                  >
                    <span>Buy now</span>
                    <ExternalLink className="w-3 h-3 text-[#A09B96] group-hover/btn:text-white transition-colors flex-shrink-0" />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Look Purchase Modal */}
      <LookBuyModal
        look={activeBuyLook}
        isOpen={Boolean(activeBuyLook)}
        onClose={() => setActiveBuyLook(null)}
      />
    </div>
  );
}
