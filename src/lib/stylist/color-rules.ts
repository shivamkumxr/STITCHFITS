import type { Product } from "@/types";

/**
 * Fixed, deterministic color compatibility table.
 * Static rule lookup table — not an LLM judgment call.
 */
export const COLOR_HARMONY_MAP: Record<string, string[]> = {
  black: ["white", "ivory", "charcoal", "grey", "beige", "olive", "gold", "cream", "silver", "tan"],
  white: ["black", "charcoal", "navy", "olive", "beige", "brown", "tan", "burgundy", "green"],
  ivory: ["black", "charcoal", "navy", "olive", "beige", "brown", "tan", "burgundy", "gold"],
  beige: ["white", "ivory", "black", "charcoal", "brown", "tan", "olive", "navy", "gold"],
  charcoal: ["black", "white", "ivory", "beige", "olive", "navy", "burgundy", "grey", "silver"],
  grey: ["black", "white", "navy", "charcoal", "burgundy", "olive"],
  olive: ["beige", "black", "white", "ivory", "charcoal", "cream", "tan", "brown"],
  green: ["white", "ivory", "beige", "black", "cream", "gold"],
  navy: ["white", "ivory", "beige", "grey", "silver", "tan", "brown", "charcoal"],
  brown: ["white", "ivory", "beige", "cream", "olive", "black", "tan"],
  tan: ["white", "ivory", "black", "charcoal", "navy", "olive", "brown"],
  gold: ["black", "white", "ivory", "charcoal", "emerald", "burgundy", "beige"],
  silver: ["black", "white", "charcoal", "navy", "grey"],
};

export function areColorsHarmonious(colorA?: string, colorB?: string): boolean {
  if (!colorA || !colorB) return true; // neutral by default
  const a = colorA.toLowerCase().trim();
  const b = colorB.toLowerCase().trim();
  if (a === b) return true; // monochrome is always harmonious
  const allowed = COLOR_HARMONY_MAP[a];
  return allowed ? allowed.includes(b) : true;
}

export type PieceCategory = "top" | "bottom" | "outerwear" | "footwear" | "full";

export function categorizeProduct(product: Product): PieceCategory {
  const cat = (product.category || "").toLowerCase();
  const tags = (product.tags || []).map((t) => t.toLowerCase());

  if (cat === "dresses" || tags.some((t) => ["dress", "jumpsuit", "gown"].includes(t))) {
    return "full";
  }
  if (
    cat === "shirts" ||
    cat === "t-shirts" ||
    cat === "sweaters" ||
    tags.some((t) => ["top", "shirt", "corset", "sweater", "blouse", "halter"].includes(t))
  ) {
    return "top";
  }
  if (
    cat === "trousers" ||
    cat === "skirts" ||
    tags.some((t) => ["pant", "trouser", "skirt", "bottom", "pleated"].includes(t))
  ) {
    return "bottom";
  }
  if (
    cat === "outerwear" ||
    tags.some((t) => ["blazer", "jacket", "cardigan", "coat"].includes(t))
  ) {
    return "outerwear";
  }
  return "footwear";
}

export interface StylistCandidate {
  id: string;
  productId: string;
  title: string;
  brand: string;
  price: number; // in paise
  priceInRupees: number;
  category: string;
  imageUrl: string;
  color: string;
  occasion: string;
  pairingDescription: string;
  popularityScore: number;
  compatibilityScore: number;
}

/**
 * Step 3: Deterministic Grouping (code, no AI)
 * Groups filtered results by category (top/bottom/outerwear/footwear) and color compatibility.
 * Produces 15–30 candidate combinations.
 */
export function generateCandidateCombinations(
  filteredProducts: Product[],
  budgetInPaise: number
): StylistCandidate[] {
  const tops: Product[] = [];
  const bottoms: Product[] = [];
  const outerwears: Product[] = [];
  const fullPieces: Product[] = [];
  const others: Product[] = [];

  for (const p of filteredProducts) {
    const role = categorizeProduct(p);
    if (role === "top") tops.push(p);
    else if (role === "bottom") bottoms.push(p);
    else if (role === "outerwear") outerwears.push(p);
    else if (role === "full") fullPieces.push(p);
    else others.push(p);
  }

  const candidates: StylistCandidate[] = [];
  const seenIds = new Set<string>();

  const addCandidate = (candidate: StylistCandidate) => {
    if (!seenIds.has(candidate.id)) {
      seenIds.add(candidate.id);
      candidates.push(candidate);
    }
  };

  // 1. Pair Tops + Bottoms with color harmony
  for (const top of tops) {
    const topColor = top.colors?.[0] || "Black";
    for (const bottom of bottoms) {
      const bottomColor = bottom.colors?.[0] || "Charcoal";
      if (areColorsHarmonious(topColor, bottomColor)) {
        const comboCost = top.price + bottom.price;
        if (comboCost <= budgetInPaise || top.price <= budgetInPaise) {
          addCandidate({
            id: `combo-${top.id}-${bottom.id}`,
            productId: top.id,
            title: `${top.title} styled with ${bottom.title}`,
            brand: top.brand || "StitchFits",
            price: top.price,
            priceInRupees: Math.round(top.price / 100),
            category: `${top.category} & ${bottom.category}`,
            imageUrl: top.thumbnail_url || top.images?.[0] || top.image_urls?.[0] || "",
            color: `${topColor} + ${bottomColor}`,
            occasion: top.occasion || bottom.occasion || "Casual",
            pairingDescription: `Coordinated ${topColor} ${top.title} with ${bottomColor} ${bottom.title}`,
            popularityScore: (top.popularity_score || 80) + (bottom.popularity_score || 80) / 2,
            compatibilityScore: 95,
          });
        }
      }
      if (candidates.length >= 25) break;
    }
    if (candidates.length >= 25) break;
  }

  // 2. Full pieces (Dresses) with Outerwear or standalone
  for (const dress of fullPieces) {
    const dressColor = dress.colors?.[0] || "Black";
    for (const jacket of outerwears) {
      const jacketColor = jacket.colors?.[0] || "Beige";
      if (areColorsHarmonious(dressColor, jacketColor)) {
        addCandidate({
          id: `combo-${dress.id}-${jacket.id}`,
          productId: dress.id,
          title: `${dress.title} layered with ${jacket.title}`,
          brand: dress.brand || "StitchFits",
          price: dress.price,
          priceInRupees: Math.round(dress.price / 100),
          category: `${dress.category} & ${jacket.category}`,
          imageUrl: dress.thumbnail_url || dress.images?.[0] || dress.image_urls?.[0] || "",
          color: `${dressColor} + ${jacketColor}`,
          occasion: dress.occasion || "Party",
          pairingDescription: `Layered ${dressColor} silhouette with tailored ${jacketColor} outerwear`,
          popularityScore: (dress.popularity_score || 85) + 10,
          compatibilityScore: 92,
        });
      }
    }
  }

  // 3. Standalone candidates from filtered list to satisfy 15–30 candidates threshold
  for (const p of filteredProducts) {
    if (candidates.length >= 30) break;
    addCandidate({
      id: `single-${p.id}`,
      productId: p.id,
      title: p.title,
      brand: p.brand || "StitchFits",
      price: p.price,
      priceInRupees: Math.round(p.price / 100),
      category: p.category || "Apparel",
      imageUrl: p.thumbnail_url || p.images?.[0] || p.image_urls?.[0] || "",
      color: p.colors?.[0] || "Neutral",
      occasion: p.occasion || "Casual",
      pairingDescription: `${p.title} in ${p.colors?.[0] || "neutral tone"}`,
      popularityScore: p.popularity_score || 75,
      compatibilityScore: 85,
    });
  }

  // Ensure between 15 and 30 candidates (or all available if filtered pool is smaller)
  candidates.sort((a, b) => b.compatibilityScore + b.popularityScore - (a.compatibilityScore + a.popularityScore));

  return candidates.slice(0, 30);
}
