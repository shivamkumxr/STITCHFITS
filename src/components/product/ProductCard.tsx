"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Heart, Plus } from "lucide-react";
import { formatPrice, calculateDiscount, getSafeExternalUrl } from "@/lib/utils";
import { CardImageSwap } from "@/components/ui/CardImageSwap";
import { recordProductSelection } from "@/lib/tracking-client";
import type { Product } from "@/types";

// Map common color names to CSS colour values for swatch dots
const COLOR_MAP: Record<string, string> = {
  Black: "#141414",
  White: "#F5F5F5",
  Beige: "#D9C9A3",
  Sand: "#C8B89A",
  Camel: "#C19A6B",
  Cream: "#F5F0E0",
  Oatmeal: "#E8DCC8",
  Champagne: "#F7E7C0",
  Ivory: "#FFFFF0",
  Rust: "#B7410E",
  Terracotta: "#C87941",
  Cognac: "#9A4F2D",
  Brown: "#7B4F2E",
  Charcoal: "#4A4A4A",
  Green: "#4A7C59",
  Teal: "#2E8B7A",
  Multi: "linear-gradient(135deg, #FF6B6B 0%, #4ECDC4 50%, #45B7D1 100%)",
  Gold: "#C9A84C",
  Noir: "#1A1A1A",
  Blush: "#F4A7B9",
  Floral: "linear-gradient(135deg, #FF85A2 0%, #FFD166 100%)",
};

function getSwatchBg(color: string): string {
  const mapped = COLOR_MAP[color];
  if (!mapped) return "#A09B96";
  if (mapped.startsWith("linear-gradient")) return mapped;
  return mapped;
}

interface ProductCardProps {
  product: Product;
  priority?: boolean;
  initialWishlisted?: boolean;
}

export function ProductCard({
  product,
  priority = false,
  initialWishlisted = false,
}: ProductCardProps) {
  const router = useRouter();
  const [wishlisted, setWishlisted] = useState(initialWishlisted);
  const [wishlistBusy, setWishlistBusy] = useState(false);

  const productHref = `/product/${product.slug || product.id}`;

  const images =
    product.images && product.images.length > 0
      ? product.images
      : product.image_urls && product.image_urls.length > 0
        ? product.image_urls
        : [product.thumbnail_url || "https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?w=600&q=80"];

  const primaryPlatform = product.availablePlatforms?.[0]?.platform;
  const affiliateUrl = product.availablePlatforms?.[0]?.affiliateUrl || product.affiliate_link;
  const discount = calculateDiscount(product.price, product.mrp);

  // Swatches: show up to 3 dots + overflow count
  const colors = product.colors ?? [];
  const swatchesVisible = colors.slice(0, 3);
  const swatchOverflow = colors.length > 3 ? colors.length - 3 : 0;

  const handleWishlist = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (wishlistBusy) return;

    const nextState = !wishlisted;
    setWishlisted(nextState);
    setWishlistBusy(true);

    try {
      const res = nextState
        ? await fetch("/api/wishlist", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ productId: product.id }),
        })
        : await fetch(
          `/api/wishlist?productId=${encodeURIComponent(product.id)}`,
          { method: "DELETE" }
        );

      if (res.status === 401) {
        setWishlisted(!nextState);
        router.push(`/login?next=${encodeURIComponent(productHref)}`);
        return;
      }

      if (!res.ok) {
        setWishlisted(!nextState);
      }
    } catch {
      setWishlisted(!nextState);
    } finally {
      setWishlistBusy(false);
    }
  };

  const handleQuickNav = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    recordProductSelection(product);
    const safeUrl = getSafeExternalUrl(affiliateUrl);
    if (safeUrl) {
      const targetId = product.slug || product.id;
      const platformQuery = primaryPlatform
        ? `?platform=${encodeURIComponent(primaryPlatform.trim().toLowerCase())}`
        : "";
      const outUrl = `/api/out/${encodeURIComponent(targetId)}${platformQuery}`;
      window.open(outUrl, "_blank", "noopener,noreferrer,sponsored");
    } else {
      router.push(productHref);
    }
  };

  return (
    <div className="group flex flex-col justify-between h-full">
      {/* Image container */}
      <div className="relative w-full overflow-hidden rounded-xl">
        <Link href={productHref} className="block">
          <div className="card-img-hover">
            <CardImageSwap
              images={images}
              alt={product.title}
              aspectRatio="aspect-[4/5]"
              priority={priority}
              sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 20vw"
            />
          </div>
        </Link>

        {/* Discount badge (top-left) */}
        {discount !== null && (
          <span className="absolute top-2 left-2 bg-[#141414] text-white text-[9px] font-semibold px-1.5 py-0.5 rounded-full pointer-events-none">
            {discount}% off
          </span>
        )}

        {/* Wishlist heart (top-right) */}
        <button
          type="button"
          onClick={handleWishlist}
          aria-label={wishlisted ? "Remove from wishlist" : "Add to wishlist"}
          aria-pressed={wishlisted}
          className="absolute top-2 right-2 w-8 h-8 sm:w-7 sm:h-7 rounded-full bg-white/90 backdrop-blur-sm flex items-center justify-center shadow-sm transition-opacity opacity-100 sm:opacity-0 sm:group-hover:opacity-100"
        >
          <Heart
            className="w-3.5 h-3.5 transition-colors"
            style={{
              fill: wishlisted ? "#E84848" : "transparent",
              stroke: wishlisted ? "#E84848" : "#736D66",
            }}
          />
        </button>

        {/* Quick-add + (bottom-right, hover on desktop, always subtle on touch) */}
        <button
          type="button"
          onClick={handleQuickNav}
          aria-label={`View ${product.title}`}
          className="absolute bottom-2 right-2 w-8 h-8 sm:w-7 sm:h-7 rounded-full bg-[#141414] flex items-center justify-center shadow-sm transition-opacity opacity-90 sm:opacity-0 sm:group-hover:opacity-100"
        >
          <Plus className="w-3.5 h-3.5 text-white" />
        </button>
      </div>

      {/* Card body */}
      <div className="mt-3 flex flex-col gap-1">
        <Link
          href={productHref}
          className="text-xs sm:text-sm font-medium text-[#141414] line-clamp-1 hover:text-[#736D66] transition-colors"
        >
          {product.title}
        </Link>

        {/* Brand + Pricing row */}
        <div className="flex items-center justify-between text-xs">
          <span className="text-[#736D66] font-normal truncate mr-2">
            {product.brand || "StitchFits"}
          </span>
          <div className="flex items-baseline gap-1.5 flex-shrink-0">
            <span className="text-[#141414] font-medium tracking-tight">
              {formatPrice(product.price)}
            </span>
            {product.mrp && product.mrp > product.price && (
              <span className="text-[#A09B96] line-through text-[10px]">
                {formatPrice(product.mrp)}
              </span>
            )}
          </div>
        </div>

        {/* Color swatches */}
        {swatchesVisible.length > 0 && (
          <div className="flex items-center gap-1 mt-0.5">
            {swatchesVisible.map((color) => {
              const bg = getSwatchBg(color);
              const isGradient = bg.startsWith("linear-gradient");
              return (
                <span
                  key={color}
                  title={color}
                  className="w-3 h-3 rounded-full border border-white shadow-sm flex-shrink-0"
                  style={isGradient ? { backgroundImage: bg } : { backgroundColor: bg }}
                />
              );
            })}
            {swatchOverflow > 0 && (
              <span className="text-[9px] text-[#736D66] font-medium ml-0.5">
                +{swatchOverflow}
              </span>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
