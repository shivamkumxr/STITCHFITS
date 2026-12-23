"use client";

import { ALL_SAMPLE_PRODUCTS } from "@/lib/data/sample-products";
import { ALL_CURATED_LOOKS, type CuratedLook } from "@/lib/data/looks-data";
import {
  getEngagementMetrics,
  getSearchHistory,
  getSelectedAndRecentProducts,
  recordAffiliateClick,
  recordProductSelection,
  recordProductView,
  recordSearchQuery,
  recordTimeSpent,
  type AffiliateClickEvent,
  type EngagementMetrics,
} from "@/lib/tracking-client";
import type { Product } from "@/types";

export {
  getEngagementMetrics,
  getSearchHistory,
  getSelectedAndRecentProducts,
  recordAffiliateClick,
  recordProductSelection,
  recordProductView,
  recordSearchQuery,
  recordTimeSpent,
  type AffiliateClickEvent,
  type EngagementMetrics,
};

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
