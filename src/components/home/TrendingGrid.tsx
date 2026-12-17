"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight } from "lucide-react";
import { ProductCard } from "@/components/product/ProductCard";
import { ALL_SAMPLE_PRODUCTS } from "@/lib/data/sample-products";
import type { Product } from "@/types";

const ALL_CATEGORIES = [
  "All",
  "Shirts",
  "T-Shirts",
  "Tops",
  "Dresses",
  "Trousers",
  "Sweaters",
  "Outerwear",
  "Accessories",
  "Footwear",
  "Skirts",
] as const;

type Category = (typeof ALL_CATEGORIES)[number];

function filterProducts(source: Product[], category: Category): Product[] {
  if (category === "All") return source;
  return source.filter((p) => p.category === category);
}

export function TrendingGrid({ products }: { products?: Product[] }) {
  const [activeCategory, setActiveCategory] = useState<Category>("All");

  const source = products && products.length > 0 ? products : ALL_SAMPLE_PRODUCTS;
  const filtered = filterProducts(source, activeCategory);

  return (
    <section className="site-container w-full">
      {/* Section header */}
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg sm:text-xl font-medium tracking-tight text-[#141414]">
          Trending Outfits &amp; Picks
        </h2>
        <Link
          href="/search?sort=popularity"
          className="text-xs font-normal text-[#736D66] hover:text-[#141414] flex items-center gap-1 transition-colors"
        >
          View all
          <ArrowRight className="w-3 h-3" />
        </Link>
      </div>

      {/* Sticky pill tabs */}
      <div className="sticky top-16 z-30 -mx-4 px-4 sm:-mx-6 sm:px-6 pb-4 pt-2 bg-white/95 backdrop-blur-sm">
        <div
          className="flex items-center gap-2 overflow-x-auto no-scrollbar"
          role="tablist"
          aria-label="Filter by category"
        >
          {ALL_CATEGORIES.map((cat) => {
            const isActive = cat === activeCategory;
            return (
              <button
                key={cat}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActiveCategory(cat)}
                className={`flex-shrink-0 px-4 py-1.5 rounded-full text-xs font-medium border transition-colors ${
                  isActive
                    ? "bg-[#141414] text-white border-[#141414]"
                    : "bg-white text-[#736D66] border-[#E8E4DD] hover:border-[#141414] hover:text-[#141414]"
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>
      </div>

      {/* Product grid — key forces remount → CSS opacity fade */}
      {filtered.length > 0 ? (
        <div
          key={activeCategory}
          className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 sm:gap-6 trending-grid-fade"
        >
          {filtered.map((product, idx) => (
            <ProductCard
              key={product.id}
              product={product}
              priority={idx < 2}
            />
          ))}
        </div>
      ) : (
        <div className="py-16 text-center">
          <p className="text-sm text-[#736D66]">No products in this category yet.</p>
        </div>
      )}
    </section>
  );
}
