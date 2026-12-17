import { z } from "zod";
import type { Product } from "@/types";

export const SORT_VALUES = [
  "relevance",
  "newest",
  "price_asc",
  "price_desc",
  "popularity",
] as const;

export type SortOption = (typeof SORT_VALUES)[number];

export const searchQuerySchema = z.object({
  q: z.string().trim().max(200).default(""),
  category: z.string().trim().max(60).optional(),
  gender: z.string().trim().max(30).optional(),
  occasion: z.string().trim().max(40).optional(),
  brand: z.string().trim().max(60).optional(),
  size: z.string().trim().max(20).optional(),
  color: z.string().trim().max(30).optional(),
  minPrice: z.preprocess(
    (v) => (v === null || v === undefined || v === "" ? undefined : Number(v)),
    z.number().finite().nonnegative().max(10_000_000).optional()
  ),
  maxPrice: z.preprocess(
    (v) => (v === null || v === undefined || v === "" ? undefined : Number(v)),
    z.number().finite().positive().max(10_000_000).optional()
  ),
  sort: z.preprocess(
    (v) => (typeof v === "string" && SORT_VALUES.includes(v as SortOption) ? v : "relevance"),
    z.enum(SORT_VALUES)
  ),
  page: z.preprocess(
    (v) => (v === null || v === undefined || v === "" ? 1 : Number(v)),
    z.number().int().min(1).max(100)
  ),
  limit: z.preprocess(
    (v) => (v === null || v === undefined || v === "" ? 24 : Number(v)),
    z.number().int().min(1).max(50)
  ),
});

export function filterAndSortProducts(
  source: Product[],
  params: {
    q?: string;
    category?: string;
    gender?: string;
    occasion?: string;
    maxPriceInPaise?: number | null;
    sort?: SortOption;
    limit?: number;
  },
  skipTextFilter = false
): Product[] {
  let results = [...source];

  if (!skipTextFilter && params.q) {
    const lower = params.q.toLowerCase();
    const compact = lower.replace(/[-_\s]+/g, "");
    const matchesQuery = (val?: string | null) => {
      if (!val) return false;
      const v = val.toLowerCase();
      return v.includes(lower) || (compact.length >= 3 && v.replace(/[-_\s]+/g, "").includes(compact));
    };
    results = results.filter(
      (p) =>
        matchesQuery(p.title) ||
        p.tags.some((t) => matchesQuery(t)) ||
        matchesQuery(p.category) ||
        matchesQuery(p.subcategory) ||
        matchesQuery(p.brand) ||
        matchesQuery(p.description)
    );
  }

  if (params.category && params.category !== "All") {
    results = results.filter(
      (p) => p.category?.toLowerCase() === params.category!.toLowerCase()
    );
  }

  if (params.gender && params.gender !== "All") {
    const targetGender = params.gender.toLowerCase();
    results = results.filter((p) => {
      const pGender = p.gender?.toLowerCase();
      if (targetGender === "unisex") return pGender === "unisex";
      return pGender === targetGender || pGender === "unisex";
    });
  }

  if (params.occasion && params.occasion !== "All") {
    const targetOcc = params.occasion.toLowerCase();
    results = results.filter(
      (p) =>
        p.occasion?.toLowerCase() === targetOcc ||
        p.tags.some((t) => t.toLowerCase() === targetOcc)
    );
  }

  if (params.maxPriceInPaise !== null && params.maxPriceInPaise !== undefined) {
    results = results.filter((p) => p.price <= params.maxPriceInPaise!);
  }

  if (params.sort === "price_asc") {
    results.sort((a, b) => a.price - b.price);
  } else if (params.sort === "price_desc") {
    results.sort((a, b) => b.price - a.price);
  } else if (params.sort === "popularity") {
    results.sort((a, b) => (b.popularity_score || 0) - (a.popularity_score || 0));
  } else if (params.sort === "newest") {
    results.sort(
      (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    );
  }

  return results.slice(0, params.limit ?? 36);
}
