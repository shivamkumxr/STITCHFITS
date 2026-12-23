"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { formatPrice, getSafeExternalUrl } from "@/lib/utils";
import type { Product } from "@/types";

export interface StylistRecommendation {
  product: Product;
  title: string;
  price: number;
  reason: string;
}

interface StylistResultsProps {
  recommendations: StylistRecommendation[];
  onRetake: () => void;
}

export function StylistResults({ recommendations, onRetake }: StylistResultsProps) {
  const router = useRouter();

  const handleAddToBag = (rec: StylistRecommendation) => {
    const rawUrl =
      rec.product.availablePlatforms?.[0]?.affiliateUrl || rec.product.affiliate_link;
    const safeUrl = getSafeExternalUrl(rawUrl);

    if (safeUrl) {
      window.open(safeUrl, "_blank", "noopener,noreferrer,sponsored");
    } else {
      router.push(`/product/${rec.product.id}`);
    }
  };

  return (
    <div className="w-full">
      {/* Section Header: Label the section "AI Stylist" — plain text, no icon */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[#E8E4DD] mb-8">
        <div>
          <h2 className="text-2xl sm:text-3xl font-normal text-[#141414] tracking-tight font-serif">
            AI Stylist
          </h2>
          <p className="text-xs sm:text-sm text-[#736D66] mt-1">
            Ranked looks tailored to your occasion, budget, and style preferences.
          </p>
        </div>
        <button
          type="button"
          onClick={onRetake}
          className="self-start sm:self-auto px-4 py-2 border border-[#E8E4DD] hover:border-[#141414] bg-white text-xs font-medium text-[#141414] rounded-xl transition-colors"
        >
          Retake Quiz
        </button>
      </div>

      {/* Grid of 4–6 recommended looks */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
        {recommendations.map((rec, idx) => {
          const prod = rec.product;
          const imageUrl =
            prod.thumbnail_url ||
            prod.images?.[0] ||
            prod.image_urls?.[0] ||
            "https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?w=600&q=80";

          return (
            <div
              key={prod.id + idx}
              className="group bg-white border border-[#E8E4DD] rounded-2xl p-4 flex flex-col justify-between shadow-xs hover:border-[#D1CCC4] transition-colors"
            >
              <div>
                {/* Product Image */}
                <Link
                  href={`/product/${prod.id}`}
                  className="block relative w-full aspect-[4/5] rounded-xl overflow-hidden bg-[#F4F2EE]"
                >
                  <Image
                    src={imageUrl}
                    alt={rec.title}
                    fill
                    sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                    className="object-cover object-top group-hover:scale-[1.03] transition-transform duration-500"
                  />
                </Link>

                {/* Brand & Name */}
                <div className="mt-3">
                  <span className="text-[11px] text-[#736D66] uppercase tracking-wider block">
                    {prod.brand || "StitchFits"}
                  </span>
                  <Link
                    href={`/product/${prod.id}`}
                    className="mt-0.5 text-sm font-medium text-[#141414] line-clamp-1 hover:text-[#736D66] transition-colors block"
                  >
                    {rec.title}
                  </Link>
                </div>

                {/* Price */}
                <div className="mt-1">
                  <span className="text-sm font-semibold text-[#141414] font-mono">
                    {formatPrice(rec.price)}
                  </span>
                </div>

                {/* One-line reason */}
                <div className="mt-2.5 p-2.5 rounded-lg bg-[#FAFAF8] border border-[#F4F2EE]">
                  <p className="text-xs text-[#55504A] leading-relaxed line-clamp-2">
                    {rec.reason}
                  </p>
                </div>
              </div>

              {/* Actions: "Try on" and "Add to bag" */}
              <div className="mt-4 pt-3 border-t border-[#F4F2EE] grid grid-cols-2 gap-2">
                <Link
                  href={`/try-on?productId=${prod.id}`}
                  prefetch={false}
                  className="py-2.5 px-3 text-center text-xs font-medium rounded-lg border border-[#E8E4DD] hover:border-[#141414] bg-white text-[#141414] transition-colors"
                >
                  Try on
                </Link>
                <button
                  type="button"
                  onClick={() => handleAddToBag(rec)}
                  className="py-2.5 px-3 text-center text-xs font-medium rounded-lg bg-[#141414] hover:bg-[#2A2A2A] text-white transition-colors shadow-xs"
                >
                  Add to bag
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
