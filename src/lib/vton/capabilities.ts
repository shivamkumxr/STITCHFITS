/**
 * Client-safe capability helpers for Virtual Try-On garment compatibility.
 * FASHN VTON v1.5 supports upper-body tops, lower-body bottoms, and one-piece dresses;
 * bags, jewelry, scarves, and footwear are excluded from Try-On links.
 */

const TRYON_UNSUPPORTED_CATEGORIES = new Set([
  "accessories",
  "accessory",
  "footwear",
  "bags",
  "bag",
  "handbags",
  "tote",
  "clutches",
  "clutch",
  "wallets",
  "wallet",
  "jewelry",
  "jewellery",
  "shoes",
  "sneakers",
  "heels",
  "sandals",
  "boots",
  "loafers",
  "belts",
  "belt",
  "watches",
  "watch",
  "sunglasses",
  "eyewear",
  "hats",
  "hat",
  "caps",
  "cap",
  "scarves",
  "scarf",
]);

export function supportsVirtualTryOnCategory(category?: string | null): boolean {
  if (!category || typeof category !== "string") return false;
  const normalized = category.trim().toLowerCase();
  if (!normalized) return false;
  return !TRYON_UNSUPPORTED_CATEGORIES.has(normalized);
}

const KNOWN_FLATLAY_PATTERNS = [
  "look-item-blazer",
  "look-item-corset",
  "look-item-halter",
  "flat-lay",
  "flatlay",
  "hanger",
  "ghost-mannequin",
  "ghost_mannequin",
  "cutout",
];

const KNOWN_MODEL_PATTERNS = [
  "look-item-trousers",
  "look-item-ivory-trousers",
  "shop-the-look",
];

/**
 * Infers whether a garment reference image is a flat-lay/hanger product shot or model-worn photo.
 * Users can always override the detected value in the Try-On Studio.
 */
export function detectGarmentPhotoType(
  imageUrl?: string | null,
  tags?: string[] | null,
  titleOrDescription?: string | null
): "model" | "flat-lay" {
  const hay = [
    imageUrl || "",
    ...(Array.isArray(tags) ? tags : []),
    titleOrDescription || "",
  ]
    .join(" ")
    .toLowerCase();

  if (KNOWN_MODEL_PATTERNS.some((p) => hay.includes(p))) {
    return "model";
  }
  if (KNOWN_FLATLAY_PATTERNS.some((p) => hay.includes(p))) {
    return "flat-lay";
  }
  return "model";
}
