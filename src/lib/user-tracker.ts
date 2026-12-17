"use client";

import { ALL_SAMPLE_PRODUCTS } from "@/lib/data/sample-products";
import { ALL_CURATED_LOOKS, type CuratedLook } from "@/lib/data/looks-data";
import type { Product } from "@/types";

const VIEWS_KEY = "stitchfits_recent_views_v1";
const SELECTED_KEY = "stitchfits_selected_products_v1";
const SEARCH_KEY = "stitchfits_search_history_v1";
const ENGAGEMENT_KEY = "stitchfits_engagement_metrics_v1";

export interface EngagementMetrics {
  categories: Record<string, number>; // category -> seconds spent
  tags: Record<string, number>; // tag -> seconds spent
}

export function recordSearchQuery(query: string) {
  if (typeof window === "undefined" || !query.trim()) return;
  try {
    const raw = localStorage.getItem(SEARCH_KEY);
    const searches: string[] = raw ? JSON.parse(raw) : [];
    const clean = query.trim().toLowerCase();
    const updated = [clean, ...searches.filter((s) => s.toLowerCase() !== clean)].slice(0, 10);
    localStorage.setItem(SEARCH_KEY, JSON.stringify(updated));
  } catch (err) {
    console.warn("Could not save search history", err);
  }
}

export function getSearchHistory(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(SEARCH_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function recordProductView(product: Product) {
  if (typeof window === "undefined" || !product) return;
  try {
    const raw = localStorage.getItem(VIEWS_KEY);
    const existing: Product[] = raw ? JSON.parse(raw) : [];
    const updated = [
      product,
      ...existing.filter((p) => p.id !== product.id),
    ].slice(0, 10);
    localStorage.setItem(VIEWS_KEY, JSON.stringify(updated));
  } catch (err) {
    console.warn("Could not save recent views", err);
  }
}

export function recordProductSelection(product: Product) {
  if (typeof window === "undefined" || !product) return;
  try {
    const raw = localStorage.getItem(SELECTED_KEY);
    const existing: Product[] = raw ? JSON.parse(raw) : [];
    const updated = [
      product,
      ...existing.filter((p) => p.id !== product.id),
    ].slice(0, 8);
    localStorage.setItem(SELECTED_KEY, JSON.stringify(updated));
  } catch (err) {
    console.warn("Could not save selected products", err);
  }
}

export function getSelectedAndRecentProducts(excludeId?: string): Product[] {
  if (typeof window === "undefined") return [];
  try {
    const selRaw = localStorage.getItem(SELECTED_KEY);
    const viewRaw = localStorage.getItem(VIEWS_KEY);
    const selected: Product[] = selRaw ? JSON.parse(selRaw) : [];
    const viewed: Product[] = viewRaw ? JSON.parse(viewRaw) : [];

    // Combine unique
    const combined = [...selected, ...viewed];
    const map = new Map<string, Product>();
    for (const p of combined) {
      if (p && p.id && p.id !== excludeId && !map.has(p.id)) {
        map.set(p.id, p);
      }
    }
    return Array.from(map.values()).slice(0, 6);
  } catch {
    return [];
  }
}

export function recordTimeSpent(category: string, tags: string[], seconds: number) {
  if (typeof window === "undefined" || seconds <= 0) return;
  try {
    const raw = localStorage.getItem(ENGAGEMENT_KEY);
    const metrics: EngagementMetrics = raw
      ? JSON.parse(raw)
      : { categories: {}, tags: {} };

    if (category) {
      metrics.categories[category] = (metrics.categories[category] || 0) + seconds;
    }

    if (Array.isArray(tags)) {
      for (const t of tags) {
        if (t) {
          metrics.tags[t] = (metrics.tags[t] || 0) + seconds;
        }
      }
    }

    localStorage.setItem(ENGAGEMENT_KEY, JSON.stringify(metrics));
  } catch (err) {
    console.warn("Could not record time spent", err);
  }
}

export function getEngagementMetrics(): EngagementMetrics {
  if (typeof window === "undefined") return { categories: {}, tags: {} };
  try {
    const raw = localStorage.getItem(ENGAGEMENT_KEY);
    return raw ? JSON.parse(raw) : { categories: {}, tags: {} };
  } catch {
    return { categories: {}, tags: {} };
  }
}

export interface RecommendationResult {
  products: Product[];
  reason: string;
  matchedTerms: string[];
}

export function getPersonalizedRecommendations(
  currentProductId?: string,
  limit = 6
): RecommendationResult {
  const searches = getSearchHistory();
  const metrics = getEngagementMetrics();
  const recentProducts = getSelectedAndRecentProducts(currentProductId);

  // Top engagement categories
  const topCategories = Object.entries(metrics.categories)
    .sort((a, b) => b[1] - a[1])
    .filter(([_, sec]) => sec > 3)
    .map(([cat]) => cat);

  // Top engagement tags
  const topTags = Object.entries(metrics.tags)
    .sort((a, b) => b[1] - a[1])
    .filter(([_, sec]) => sec > 3)
    .map(([tag]) => tag);

  // Search tokens
  const searchTokens = searches
    .flatMap((s) => s.toLowerCase().split(/\s+/))
    .filter((t) => t.length > 2);

  const scored: { product: Product; score: number; matchedReasons: string[] }[] = [];

  for (const product of ALL_SAMPLE_PRODUCTS) {
    if (product.id === currentProductId) continue;

    let score = 0;
    const reasons: string[] = [];

    // Check search terms
    const productText = `${product.title} ${product.category} ${product.description || ""} ${product.tags.join(" ")}`.toLowerCase();
    for (const term of searchTokens) {
      if (productText.includes(term)) {
        score += 8;
        if (!reasons.includes(`search "${term}"`)) {
          reasons.push(`search "${term}"`);
        }
      }
    }

    // Check category time spent
    if (product.category) {
      const catTime = metrics.categories[product.category] || 0;
      if (catTime > 5) {
        const boost = Math.min(15, Math.floor(catTime / 3));
        score += boost;
        if (!reasons.includes(`${product.category} interest`)) {
          reasons.push(`${product.category} interest`);
        }
      }
    }

    // Check tag time spent
    for (const tag of product.tags) {
      const tagTime = metrics.tags[tag] || 0;
      if (tagTime > 5) {
        score += Math.min(10, Math.floor(tagTime / 3));
      }
    }

    // Affinity to recently viewed items
    for (const recent of recentProducts) {
      if (recent.category === product.category) {
        score += 4;
      }
      if (recent.gender === product.gender) {
        score += 2;
      }
    }

    // Baseline popularity
    score += (product.popularity_score || 80) / 20;

    scored.push({ product, score, matchedReasons: reasons });
  }

  scored.sort((a, b) => b.score - a.score);

  const topProducts = scored.slice(0, limit).map((s) => s.product);

  // Generate a friendly explanation
  let reason = "Picks curated for your style and taste.";
  const matchedTerms: string[] = [];

  if (searches.length > 0 && topCategories.length > 0) {
    reason = `Based on your interest in ${topCategories[0]} and search for "${searches[0]}".`;
    matchedTerms.push(searches[0], topCategories[0]);
  } else if (searches.length > 0) {
    reason = `Based on your search for "${searches[0]}".`;
    matchedTerms.push(searches[0]);
  } else if (topCategories.length > 0) {
    reason = `Based on your interest in ${topCategories[0]}.`;
    matchedTerms.push(topCategories[0]);
  } else if (recentProducts.length > 0) {
    reason = `Selected to pair well with "${recentProducts[0].title}".`;
    matchedTerms.push(recentProducts[0].title);
  }

  return {
    products: topProducts,
    reason,
    matchedTerms,
  };
}

export interface PersonalizedLookItem {
  look: CuratedLook;
  matchScore: number;
  matchPercentage: number;
  matchReason: string;
}

export function getPersonalizedLooks(
  currentLookId?: string,
  looksSource: CuratedLook[] = ALL_CURATED_LOOKS
): PersonalizedLookItem[] {
  const searches = getSearchHistory();
  const metrics = getEngagementMetrics();
  const recentProducts = getSelectedAndRecentProducts();

  const searchTokens = searches
    .flatMap((s) => s.toLowerCase().split(/\s+/))
    .filter((t) => t.length > 2);

  const scored: PersonalizedLookItem[] = looksSource
    .filter((look) => look.id !== currentLookId)
    .map((look) => {
      let score = 65; // high baseline
      let reason = "Curated ensemble for your aesthetic profile";

      // Match search tokens
      const lookText = `${look.title} ${look.occasion} ${look.description} ${look.tags.join(" ")}`.toLowerCase();
      let matchedSearch = false;
      for (const token of searchTokens) {
        if (lookText.includes(token)) {
          score += 15;
          matchedSearch = true;
          reason = `Matches your search for "${token}"`;
        }
      }

      // Match engagement categories
      for (const item of look.items) {
        if (item.product.category) {
          const catTime = metrics.categories[item.product.category] || 0;
          if (catTime > 3) {
            score += Math.min(15, Math.floor(catTime / 2));
            if (!matchedSearch) {
              reason = `Tailored to your interest in ${item.product.category}`;
            }
          }
        }
      }

      // Match recent product occasions
      for (const p of recentProducts) {
        if (p.occasion === look.occasion) {
          score += 8;
        }
      }

      const matchPercentage = Math.min(99, Math.max(82, score));

      return {
        look,
        matchScore: score,
        matchPercentage,
        matchReason: reason,
      };
    });

  scored.sort((a, b) => b.matchScore - a.matchScore);
  return scored;
}

export interface AffiliateClickEvent {
  productId: string;
  platform: string;
  affiliateUrl: string;
  timestamp: string;
}

const AFFILIATE_CLICKS_KEY = "stitchfits_affiliate_clicks_v1";

export function recordAffiliateClick(
  productId: string,
  platform: string,
  affiliateUrl: string
): void {
  if (typeof window === "undefined") return;
  try {
    const raw = localStorage.getItem(AFFILIATE_CLICKS_KEY);
    const existing: AffiliateClickEvent[] = raw ? JSON.parse(raw) : [];
    const event: AffiliateClickEvent = {
      productId,
      platform,
      affiliateUrl,
      timestamp: new Date().toISOString(),
    };
    const updated = [event, ...existing].slice(0, 50);
    localStorage.setItem(AFFILIATE_CLICKS_KEY, JSON.stringify(updated));
  } catch (err) {
    console.warn("Could not record affiliate click", err);
  }
}
