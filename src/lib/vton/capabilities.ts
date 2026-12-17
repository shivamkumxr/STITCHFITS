/**
 * Client-safe capability helpers for Virtual Try-On garment compatibility.
 * FASHN VTON v1.5 supports upper-body tops, lower-body bottoms, and one-piece dresses;
 * bags, jewelry, scarves, and footwear are excluded from Try-On links.
 */

const TRYON_UNSUPPORTED_CATEGORIES = new Set(["accessories", "footwear", "bags", "jewelry", "jewellery", "shoes"]);

export function supportsVirtualTryOnCategory(category?: string | null): boolean {
  if (!category || typeof category !== "string") return false;
  const normalized = category.trim().toLowerCase();
  if (!normalized) return false;
  return !TRYON_UNSUPPORTED_CATEGORIES.has(normalized);
}
