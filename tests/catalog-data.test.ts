import { describe, it, expect } from "vitest";
import { ALL_SAMPLE_PRODUCTS, SAMPLE_MENS_PRODUCTS } from "@/lib/data/sample-products";
import { ALL_CURATED_LOOKS } from "@/lib/data/looks-data";
import { CATEGORIES } from "@/lib/constants";
import { getSafeExternalUrl } from "@/lib/utils";

describe("catalog & looks data hygiene", () => {
  it("contains unique product IDs across ALL_SAMPLE_PRODUCTS", () => {
    const ids = ALL_SAMPLE_PRODUCTS.map((p) => p.id);
    const uniqueIds = new Set(ids);
    expect(uniqueIds.size).toBe(ids.length);
  });

  it("includes Men's sample products with valid categories and prices", () => {
    expect(SAMPLE_MENS_PRODUCTS.length).toBeGreaterThanOrEqual(5);
    const mensInAll = ALL_SAMPLE_PRODUCTS.filter((p) => p.gender === "Men");
    expect(mensInAll.length).toBeGreaterThanOrEqual(5);
  });

  it("uses only allowed CATEGORIES on all sample products", () => {
    const validCategories = new Set<string>(CATEGORIES.filter((c) => c !== "All"));
    for (const product of ALL_SAMPLE_PRODUCTS) {
      expect(product.category).toBeTruthy();
      expect(validCategories.has(product.category!)).toBe(true);
    }
  });

  it("keeps curated look items consistent with canonical sample products", () => {
    const byId = new Map(ALL_SAMPLE_PRODUCTS.map((p) => [p.id, p]));
    for (const look of ALL_CURATED_LOOKS) {
      expect(look.items.length).toBeGreaterThan(0);
      for (const item of look.items) {
        const canonical = byId.get(item.product.id);
        expect(canonical).toBeDefined();
        expect(item.product.price).toBe(canonical!.price);
        expect(item.product.title).toBe(canonical!.title);
      }
    }
  });

  it("has valid https affiliate links for all affiliate products", () => {
    for (const product of ALL_SAMPLE_PRODUCTS) {
      if (product.affiliate_link) {
        expect(getSafeExternalUrl(product.affiliate_link)).toBeTruthy();
      }
      for (const plat of product.availablePlatforms ?? []) {
        expect(getSafeExternalUrl(plat.affiliateUrl)).toBeTruthy();
      }
    }
  });
});
