"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ExternalLink } from "lucide-react";
import { formatPrice } from "@/lib/utils";
import { CardImageSwap } from "@/components/ui/CardImageSwap";
import { ALL_CURATED_LOOKS, type CuratedLook } from "@/lib/data/looks-data";
import { LookBuyModal } from "@/components/looks/LookBuyModal";
import { recordProductSelection, recordAffiliateClick } from "@/lib/user-tracker";
import type { Product } from "@/types";

export function ShopTheLookSection({ looks: providedLooks }: { looks?: CuratedLook[] }) {
  const [activeBuyLook, setActiveBuyLook] = useState<CuratedLook | null>(null);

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

  const looks = (providedLooks && providedLooks.length > 0 ? providedLooks : ALL_CURATED_LOOKS).slice(0, 5);

  return (
    <section className="site-container w-full">
      {/* Section Header */}
      <div className="flex items-center justify-between mb-8">
        <h2 className="text-xl sm:text-2xl font-normal tracking-tight text-[#141414]">
          Shop Curated Outfits
        </h2>
        <Link
          href="/looks"
          className="text-xs font-normal text-[#736D66] hover:text-[#141414] flex items-center gap-1 transition-colors"
        >
          Explore all outfits
          <ArrowRight className="w-3 h-3" />
        </Link>
      </div>

      {/* Looks Grid — 2 columns on mobile, 3 on tablet, 4 on desktop, 5 on wide screens */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4 sm:gap-5 items-stretch">
        {looks.map((look) => {
          const totalLookPrice = look.items.reduce(
            (acc, item) => acc + item.product.price,
            0
          );

          return (
            <div
              key={look.id}
              className="bg-white border border-[#E8E4DD] rounded-2xl overflow-hidden shadow-xs hover:border-[#D1CCC4] transition-colors duration-200 flex flex-col justify-between max-w-[330px] w-full mx-auto"
            >
              {/* Top: 4:5 compact ratio container with blurred background, uncropped look & hover swap */}
              <Link href={`/looks/${look.id}`} className="block relative w-full overflow-hidden">
                <CardImageSwap
                  images={look.images && look.images.length > 0 ? look.images : [look.modelImage]}
                  alt={look.modelAlt}
                  aspectRatio="aspect-[4/5]"
                  lookMode={true}
                  sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, (max-width: 1440px) 25vw, 20vw"
                />
              </Link>

              {/* Look Description & Coordinated Pieces */}
              <div className="p-3.5 flex flex-col flex-1">
                {/* Price */}
                <span className="text-xs sm:text-sm font-semibold text-[#141414] mb-0.5">
                  {formatPrice(totalLookPrice)}
                </span>

                {/* Title */}
                <Link
                  href={`/looks/${look.id}`}
                  className="text-sm sm:text-base font-medium text-[#141414] hover:text-[#736D66] transition-colors leading-snug line-clamp-1 flex items-center justify-between group/title"
                >
                  <span>{look.title}</span>
                  <ArrowRight className="w-3 h-3 text-[#736D66] group-hover/title:translate-x-0.5 transition-transform flex-shrink-0" />
                </Link>

                {/* Description — capped at 2 lines */}
                <p className="text-xs text-[#736D66] line-clamp-2 mt-1 leading-relaxed">
                  {look.description}
                </p>

                {/* Bottom Bar: Pinned Dual Actions (Try look & Buy now) */}
                <div className="mt-auto pt-3 border-t border-[#E8E4DD] grid grid-cols-2 gap-2">
                  <Link
                    href={`/looks/${look.id}?try=true`}
                    className="flex items-center justify-center py-2 px-2 bg-white hover:bg-[#FAFAF9] border border-[#141414] text-[#141414] text-[11px] sm:text-xs font-medium rounded-lg text-center transition-colors"
                  >
                    Try look
                  </Link>
                  <button
                    type="button"
                    onClick={(e) => handleBuyNow(e, look as CuratedLook)}
                    className="flex items-center justify-center gap-1 py-2 px-2 bg-[#141414] hover:bg-[#2A2A2A] text-white text-[11px] sm:text-xs font-medium rounded-lg text-center transition-colors shadow-xs group/btn"
                  >
                    <span>Buy now</span>
                    <ExternalLink className="w-3 h-3 text-[#A09B96] group-hover/btn:text-white transition-colors" />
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
    </section>
  );
}
