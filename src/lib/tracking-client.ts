"use client";

import type { Product } from "@/types";

const VIEWS_KEY = "stitchfits_recent_views_v1";
const SELECTED_KEY = "stitchfits_selected_products_v1";
const SEARCH_KEY = "stitchfits_search_history_v1";
const ENGAGEMENT_KEY = "stitchfits_engagement_metrics_v1";
const AFFILIATE_CLICKS_KEY = "stitchfits_affiliate_clicks_v1";

export interface EngagementMetrics {
  categories: Record<string, number>;
  tags: Record<string, number>;
}

export interface AffiliateClickEvent {
  productId: string;
  platform: string;
  affiliateUrl: string;
  timestamp: string;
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
    const updated = [product, ...existing.filter((p) => p.id !== product.id)].slice(0, 10);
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
    const updated = [product, ...existing.filter((p) => p.id !== product.id)].slice(0, 8);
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
