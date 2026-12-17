import { createClient } from "@/lib/supabase/server";
import { normalizeProductRow, queryCatalogProducts, UUID_REGEX } from "@/lib/catalog/repository";
import { areColorsHarmonious } from "@/lib/stylist/color-rules";
import {
  CACHE_TTLS,
  getCachedPublicJson,
  setCachedPublicJson,
} from "@/lib/cache";
import type { Product, UserPreferences } from "@/types";

export interface RecommendationBundle {
  products: Product[];
  strategy: "rule_and_preference_scoring";
  reason: string;
}

/**
 * Deterministic rule-based and preference-driven recommendation engine.
 * Combines Supabase user_preferences, recent product_events, color harmony,
 * budget, gender, and occasion compatibility without labeling rules as trained ML.
 */
export async function getCatalogRecommendations(options: {
  userId?: string | null;
  baseProductId?: string | null;
  gender?: string;
  category?: string;
  occasion?: string;
  budgetMax?: number;
  limit?: number;
}): Promise<RecommendationBundle> {
  const limit = Math.min(Math.max(options.limit ?? 6, 1), 24);
  const hasExplicitFilters = Boolean(
    options.gender || options.category || options.occasion || options.budgetMax
  );

  // Public non-user-specific baseline cache
  if (!options.userId && !options.baseProductId) {
    const cacheKey = `recs:public:${limit}:${options.gender || "all"}:${options.budgetMax || "any"}:${options.category || "all"}:${options.occasion || "all"}`;
    const cached = await getCachedPublicJson<RecommendationBundle>(cacheKey);
    if (cached) return cached;
  }

  let prefs: Partial<UserPreferences> | null = null;
  const recentCategories = new Set<string>();
  const recentColors: string[] = [];

  if (options.userId) {
    try {
      const supabase = await createClient();
      const [{ data: prefRow }, { data: eventRows }] = await Promise.all([
        supabase
          .from("user_preferences")
          .select("*")
          .eq("user_id", options.userId)
          .maybeSingle(),
        supabase
          .from("product_events")
          .select("product_id, event_type, products(category, colors)")
          .eq("user_id", options.userId)
          .order("created_at", { ascending: false })
          .limit(15),
      ]);

      if (prefRow) {
        prefs = prefRow as Partial<UserPreferences>;
      }

      for (const ev of eventRows || []) {
        const prod = (ev as { products?: { category?: string; colors?: string[] } | null }).products;
        if (prod?.category) recentCategories.add(prod.category.toLowerCase());
        if (Array.isArray(prod?.colors) && prod.colors[0]) {
          recentColors.push(prod.colors[0]);
        }
      }
    } catch {
      // Graceful fallback if DB not migrated yet
    }
  }

  // If baseProductId is provided and valid UUID, try Supabase similar_products RPC first
  if (options.baseProductId && UUID_REGEX.test(options.baseProductId)) {
    try {
      const supabase = await createClient();
      const { data: simData, error } = await supabase.rpc("similar_products", {
        base_id: options.baseProductId,
        limit_count: limit,
      });

      if (!error && Array.isArray(simData) && simData.length > 0) {
        return {
          products: simData.map((r) => normalizeProductRow(r as Record<string, unknown>)),
          strategy: "rule_and_preference_scoring",
          reason: "Matched by category, color harmony, and occasion similarity.",
        };
      }
    } catch {
      // fallback to pool scoring
    }
  }

  const { products: pool } = await queryCatalogProducts({
    gender: options.gender || prefs?.gender || undefined,
    category: options.category || undefined,
    occasion: options.occasion || undefined,
    maxPriceInRupees: options.budgetMax || prefs?.budget_max || undefined,
    limit: 50,
  });

  const preferredOccasions = new Set(
    (prefs?.preferred_occasions || []).map((o) => o.toLowerCase())
  );
  const stylePrefs = new Set(
    (prefs?.style_preferences || []).map((s) => s.toLowerCase())
  );
  const preferredSizes = new Set(
    (prefs?.preferred_sizes || []).map((s) => s.toLowerCase())
  );

  const scored = pool
    .filter(
      (p) =>
        !options.baseProductId ||
        (p.id !== options.baseProductId && p.slug !== options.baseProductId)
    )
    .map((product) => {
      let score = (product.popularity_score || 70) / 10;

      if (product.occasion && preferredOccasions.has(product.occasion.toLowerCase())) {
        score += 12;
      }
      if (product.tags.some((t) => stylePrefs.has(t.toLowerCase()))) {
        score += 10;
      }
      if (
        preferredSizes.size > 0 &&
        product.sizes.some((s) => preferredSizes.has(s.toLowerCase()))
      ) {
        score += 6;
      }
      if (product.category && recentCategories.has(product.category.toLowerCase())) {
        score += 8;
      }
      if (
        recentColors.length > 0 &&
        product.colors[0] &&
        areColorsHarmonious(recentColors[0], product.colors[0])
      ) {
        score += 5;
      }

      return { product, score };
    });

  scored.sort((a, b) => b.score - a.score);

  const bundle: RecommendationBundle = {
    products: scored.slice(0, limit).map((s) => s.product),
    strategy: "rule_and_preference_scoring",
    reason: prefs
      ? "Matched to your saved wardrobe preferences, budget, and color harmony rules."
      : hasExplicitFilters
        ? "Filtered by gender, budget ceiling, occasion, and color harmony rules."
        : "Curated from catalog popularity, occasion balance, and color compatibility rules.",
  };

  if (!options.userId && !options.baseProductId) {
    await setCachedPublicJson(
      `recs:public:${limit}:${options.gender || "all"}:${options.budgetMax || "any"}:${options.category || "all"}:${options.occasion || "all"}`,
      bundle,
      CACHE_TTLS.RECOMMENDATIONS_SECONDS
    );
  }

  return bundle;
}
