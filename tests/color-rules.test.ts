import { describe, it, expect } from "vitest";
import {
  areColorsHarmonious,
  categorizeProduct,
  generateCandidateCombinations,
} from "@/lib/stylist/color-rules";
import { ALL_SAMPLE_PRODUCTS } from "@/lib/data/sample-products";

describe("stylist color rules", () => {
  it("recognizes harmonious and monochrome pairings", () => {
    expect(areColorsHarmonious("Black", "White")).toBe(true);
    expect(areColorsHarmonious("Navy", "Navy")).toBe(true);
    expect(areColorsHarmonious("Beige", "Olive")).toBe(true);
  });

  it("categorizes pieces across top, bottom, outerwear, full, and footwear", () => {
    const shirt = ALL_SAMPLE_PRODUCTS.find((p) => p.id === "prod-2")!;
    const trousers = ALL_SAMPLE_PRODUCTS.find((p) => p.id === "prod-4")!;
    const blazer = ALL_SAMPLE_PRODUCTS.find((p) => p.id === "prod-6")!;
    const dress = ALL_SAMPLE_PRODUCTS.find((p) => p.id === "prod-7")!;
    const sneakers = ALL_SAMPLE_PRODUCTS.find((p) => p.id === "prod-10")!;

    expect(categorizeProduct(shirt)).toBe("top");
    expect(categorizeProduct(trousers)).toBe("bottom");
    expect(categorizeProduct(blazer)).toBe("outerwear");
    expect(categorizeProduct(dress)).toBe("full");
    expect(categorizeProduct(sneakers)).toBe("footwear");
  });

  it("generates up to 30 candidate combinations for Men's catalog within budget", () => {
    const mensPool = ALL_SAMPLE_PRODUCTS.filter(
      (p) => p.gender === "Men" || p.gender === "Unisex"
    );
    const candidates = generateCandidateCombinations(mensPool, 500_000);
    expect(candidates.length).toBeGreaterThan(0);
    expect(candidates.length).toBeLessThanOrEqual(30);
  });
});
