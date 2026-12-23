"use client";

import { useEffect, useState, useTransition, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { Search, SlidersHorizontal, ArrowUpDown } from "lucide-react";
import { ProductCard } from "@/components/product/ProductCard";
import { CATEGORIES, OCCASIONS, GENDERS } from "@/lib/constants";
import { recordSearchQuery } from "@/lib/tracking-client";
import type { Product } from "@/types";

function SearchContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const query = searchParams.get("q") || "";
  const selectedCategory = searchParams.get("category") || "All";
  const selectedGender = searchParams.get("gender") || "All";
  const selectedOccasion = searchParams.get("occasion") || "All";
  const selectedSort = searchParams.get("sort") || "relevance";
  const currentPage = Math.max(1, Number(searchParams.get("page") || "1") || 1);

  const params = new URLSearchParams();
  if (query) params.set("q", query);
  if (selectedCategory && selectedCategory !== "All") params.set("category", selectedCategory);
  if (selectedGender && selectedGender !== "All") params.set("gender", selectedGender);
  if (selectedOccasion && selectedOccasion !== "All") params.set("occasion", selectedOccasion);
  if (selectedSort) params.set("sort", selectedSort);
  params.set("page", String(currentPage));
  params.set("limit", "20");
  const requestKey = params.toString();

  const [products, setProducts] = useState<Product[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const loading = loadedKey !== requestKey;
  const [searchInput, setSearchInput] = useState(query);
  const [prevQuery, setPrevQuery] = useState(query);
  if (query !== prevQuery) {
    setPrevQuery(query);
    setSearchInput(query);
  }
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    if (query) {
      recordSearchQuery(query);
    }
  }, [query]);

  useEffect(() => {
    let isCurrent = true;

    fetch(`/api/search?${requestKey}`)
      .then((res) => res.json())
      .then((data) => {
        if (isCurrent && data.products) {
          setProducts(data.products);
          setTotalCount(typeof data.total === "number" ? data.total : data.products.length);
          setTotalPages(typeof data.totalPages === "number" ? data.totalPages : 1);
        }
      })
      .catch((err) => console.error("Fetch products error:", err))
      .finally(() => {
        if (isCurrent) setLoadedKey(requestKey);
      });

    return () => {
      isCurrent = false;
    };
  }, [requestKey]);

  const updateParam = (key: string, value: string) => {
    const params = new URLSearchParams(searchParams.toString());
    if (key !== "page") {
      params.delete("page");
    }
    if (value === "All" || !value) {
      params.delete(key);
    } else {
      params.set(key, value);
    }
    startTransition(() => {
      router.push(`/search?${params.toString()}`);
    });
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    updateParam("q", searchInput.trim());
  };

  return (
    <div className="site-container py-8">
      {/* Search Header Bar */}
      <div className="flex flex-col md:flex-row gap-4 items-center justify-between pb-6 border-b border-[#E8E4DD]">
        <form onSubmit={handleSearchSubmit} className="relative w-full md:max-w-md">
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search by vibe, drip, occasion, or piece..."
            className="w-full pl-9 pr-4 py-2.5 text-xs rounded-full bg-white border border-[#E8E4DD] text-[#141414] placeholder-[#8C867E] focus:outline-none focus:border-[#444C3D] focus:ring-1 focus:ring-[#444C3D] transition-colors"
          />
          <Search className="w-4 h-4 text-[#736D66] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        </form>

        <div className="flex items-center gap-3 w-full md:w-auto justify-between md:justify-end">
          <div className="flex items-center gap-1.5 text-xs text-[#736D66]">
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>{totalCount || products.length} pieces</span>
          </div>

          {/* Sort Dropdown */}
          <div className="flex items-center gap-1.5 border border-[#E8E4DD] rounded-md px-2.5 py-1.5 bg-white">
            <ArrowUpDown className="w-3 h-3 text-[#736D66]" />
            <select
              value={selectedSort}
              onChange={(e) => updateParam("sort", e.target.value)}
              className="text-xs bg-transparent border-0 text-[#141414] focus:outline-none cursor-pointer"
            >
              <option value="relevance">Relevance</option>
              <option value="newest">Newest</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
              <option value="popularity">Popularity</option>
            </select>
          </div>
        </div>
      </div>

      {/* Filter Chips Bar */}
      <div className="py-4 flex gap-2 overflow-x-auto no-scrollbar border-b border-[#E8E4DD]">
        {CATEGORIES.map((cat) => {
          const isActive = selectedCategory === cat;
          return (
            <button
              key={cat}
              onClick={() => updateParam("category", cat)}
              className={`px-3 py-1.5 rounded-full text-xs transition-colors whitespace-nowrap ${isActive
                ? "bg-[#141414] text-white font-medium"
                : "bg-white border border-[#E8E4DD] text-[#736D66] hover:text-[#141414]"
                }`}
            >
              {cat}
            </button>
          );
        })}
      </div>

      {/* Secondary filter options (Gender & Occasions) */}
      <div className="py-3 flex flex-wrap items-center gap-x-3 gap-y-2 text-xs text-[#736D66]">
        <span className="font-medium text-[#141414]">Gender:</span>
        {["All", ...GENDERS].map((g) => (
          <button
            key={g}
            type="button"
            onClick={() => updateParam("gender", g)}
            className={`hover:text-[#141414] transition-colors py-1 ${selectedGender === g ? "text-[#141414] font-medium underline underline-offset-4" : ""
              }`}
          >
            {g}
          </button>
        ))}

        <span className="hidden sm:inline mx-1 text-[#E8E4DD]">|</span>

        <span className="font-medium text-[#141414] w-full sm:w-auto">Occasion:</span>
        {["All", ...OCCASIONS].map((occ) => (
          <button
            key={occ}
            type="button"
            onClick={() => updateParam("occasion", occ)}
            className={`hover:text-[#141414] transition-colors py-1 ${selectedOccasion === occ ? "text-[#141414] font-medium underline underline-offset-4" : ""
              }`}
          >
            {occ}
          </button>
        ))}
      </div>

      {/* Product Results Grid */}
      <div className="mt-8">
        {loading || isPending ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-6">
            {[...Array(8)].map((_, i) => (
              <div key={i} className="animate-pulse space-y-3">
                <div className="aspect-[4/5] bg-[#F4F2EE] rounded-lg" />
                <div className="h-3 bg-[#F4F2EE] rounded w-3/4" />
                <div className="h-3 bg-[#F4F2EE] rounded w-1/2" />
              </div>
            ))}
          </div>
        ) : products.length === 0 ? (
          <div className="py-24 text-center">
            <h3 className="text-base font-normal text-[#141414]">
              No garments found matching your criteria.
            </h3>
            <p className="text-xs text-[#736D66] mt-2">
              Try adjusting your search terms or clearing selected filters.
            </p>
            <button
              onClick={() => router.push("/search")}
              className="mt-6 px-4 py-2 bg-[#141414] text-white text-xs font-medium rounded-md hover:bg-[#2A2A2A] transition-colors"
            >
              Reset all filters
            </button>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-6">
              {products.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>

            {totalPages > 1 && (
              <div className="mt-10 flex items-center justify-center gap-3">
                <button
                  type="button"
                  disabled={currentPage <= 1}
                  onClick={() => updateParam("page", String(currentPage - 1))}
                  className="px-4 py-2 rounded-lg border border-[#E8E4DD] bg-white text-xs font-medium text-[#141414] disabled:opacity-40 hover:border-[#141414] transition-colors"
                >
                  Previous
                </button>
                <span className="text-xs text-[#736D66] font-mono">
                  Page {currentPage} of {totalPages}
                </span>
                <button
                  type="button"
                  disabled={currentPage >= totalPages}
                  onClick={() => updateParam("page", String(currentPage + 1))}
                  className="px-4 py-2 rounded-lg border border-[#E8E4DD] bg-white text-xs font-medium text-[#141414] disabled:opacity-40 hover:border-[#141414] transition-colors"
                >
                  Next
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

export default function SearchPage() {
  return (
    <Suspense
      fallback={
        <div className="site-container py-16 text-center text-xs text-[#736D66]">
          Loading catalog...
        </div>
      }
    >
      <SearchContent />
    </Suspense>
  );
}
