import { tool } from "@langchain/core/tools";
import { z } from "zod";
import {
  getProductByIdOrSlug,
  normalizeProductRow,
  queryCatalogProducts,
  UUID_REGEX,
} from "@/lib/catalog/repository";
import { createClient } from "@/lib/supabase/server";
import { ALL_SAMPLE_PRODUCTS } from "@/lib/data/sample-products";
import { areColorsHarmonious, categorizeProduct } from "@/lib/stylist/color-rules";
import { STITCHFITS_SIZE_CHART } from "@/lib/ai/intent";
import { formatPrice } from "@/lib/utils";
import type { Product } from "@/types";

export interface PendingTryOnConfirmation {
  requiresConfirmation: true;
  productId: string;
  slug?: string | null;
  title: string;
  imageUrl: string;
  tryOnPath: string;
}

export interface AgentOutfitBundle {
  items: Product[];
  totalPricePaise: number;
  totalPriceFormatted: string;
  budgetINR: number;
  withinBudget: boolean;
}

export interface ToolExecutionRegistry {
  verifiedProducts: Map<string, Product>;
  pendingTryOn: PendingTryOnConfirmation | null;
  outfitBundle: AgentOutfitBundle | null;
}

function summarizeProductForLlm(p: Product) {
  return {
    id: p.id,
    slug: p.slug || p.id,
    title: p.title,
    brand: p.brand,
    gender: p.gender,
    category: p.category,
    occasion: p.occasion,
    colors: p.colors,
    sizes: p.sizes,
    pricePaise: p.price,
    priceINR: Math.round(p.price / 100),
    priceFormatted: formatPrice(p.price),
    stock: p.stock,
    isAvailable: p.is_available,
    affiliateUrl: p.availablePlatforms?.[0]?.affiliateUrl || p.affiliate_link || null,
  };
}

export function createFashionAgentTools(registry: ToolExecutionRegistry) {
  const registerProducts = (items: Product[]) => {
    for (const p of items) {
      registry.verifiedProducts.set(p.id, p);
      if (p.slug) {
        registry.verifiedProducts.set(p.slug, p);
      }
    }
  };

  const searchProductsTool = tool(
    async ({ query, limit }) => {
      const { products } = await queryCatalogProducts({
        q: query,
        limit: limit ?? 8,
      });
      registerProducts(products);
      return JSON.stringify({
        count: products.length,
        products: products.map(summarizeProductForLlm),
      });
    },
    {
      name: "search_products",
      description:
        "Search the StitchFits Supabase product catalog by natural-language keywords (garment type, fabric, vibe, brand, or color).",
      schema: z.object({
        query: z.string().min(1).max(150).describe("Search keywords"),
        limit: z.number().int().min(1).max(15).optional().describe("Max results (default 8)"),
      }),
    }
  );

  const filterProductsTool = tool(
    async ({ category, gender, occasion, maxPriceINR, minPriceINR, size, color, sort, limit }) => {
      const { products } = await queryCatalogProducts({
        category,
        gender,
        occasion,
        maxPriceInRupees: maxPriceINR,
        minPriceInRupees: minPriceINR,
        size,
        color,
        sort: sort ?? "popularity",
        limit: limit ?? 10,
      });
      registerProducts(products);
      return JSON.stringify({
        count: products.length,
        products: products.map(summarizeProductForLlm),
      });
    },
    {
      name: "filter_products",
      description:
        "Filter products in the Supabase catalog by category, gender (Women/Men/Unisex), occasion, INR price range, size, and color.",
      schema: z.object({
        category: z.string().optional(),
        gender: z.enum(["Women", "Men", "Unisex"]).optional(),
        occasion: z.string().optional(),
        minPriceINR: z.number().nonnegative().optional(),
        maxPriceINR: z.number().positive().optional(),
        size: z.string().optional(),
        color: z.string().optional(),
        sort: z.enum(["relevance", "newest", "price_asc", "price_desc", "popularity"]).optional(),
        limit: z.number().int().min(1).max(15).optional(),
      }),
    }
  );

  const getProductDetailsTool = tool(
    async ({ productId }) => {
      const product = await getProductByIdOrSlug(productId);
      if (!product) {
        return JSON.stringify({ error: "Product not found in catalog." });
      }
      registerProducts([product]);
      return JSON.stringify({
        ...summarizeProductForLlm(product),
        description: product.description,
        tags: product.tags,
        platforms: product.availablePlatforms || [],
      });
    },
    {
      name: "get_product_details",
      description: "Get full verified details for a specific product by its ID or slug.",
      schema: z.object({
        productId: z.string().min(1).describe("Product UUID or slug"),
      }),
    }
  );

  const getAvailableSizesTool = tool(
    async ({ productId }) => {
      const product = await getProductByIdOrSlug(productId);
      if (!product) {
        return JSON.stringify({
          error: "Product not found.",
          officialSizeChartInches: STITCHFITS_SIZE_CHART,
        });
      }
      registerProducts([product]);
      return JSON.stringify({
        productId: product.id,
        title: product.title,
        sizes: product.sizes,
        stock: product.stock,
        isAvailable: product.is_available,
        officialSizeChartInches: STITCHFITS_SIZE_CHART,
        measurementTip:
          "Chest: measure around fullest part; Waist: narrowest natural waistline; Hip: fullest part. Exact garment-specific tolerances vary by ±1 inch.",
      });
    },
    {
      name: "get_available_sizes",
      description:
        "Check available sizes, stock status, and verified StitchFits XS-XXL size chart measurements for a product.",
      schema: z.object({
        productId: z.string().min(1),
      }),
    }
  );

  const getProductPriceTool = tool(
    async ({ productId }) => {
      const product = await getProductByIdOrSlug(productId);
      if (!product) {
        return JSON.stringify({ error: "Product not found." });
      }
      registerProducts([product]);
      return JSON.stringify({
        productId: product.id,
        title: product.title,
        priceINR: Math.round(product.price / 100),
        priceFormatted: formatPrice(product.price),
        mrpFormatted: product.mrp ? formatPrice(product.mrp) : null,
      });
    },
    {
      name: "get_product_price",
      description: "Retrieve the verified current price and MRP in INR for a product.",
      schema: z.object({
        productId: z.string().min(1),
      }),
    }
  );

  const getSimilarProductsTool = tool(
    async ({ productId, limit }) => {
      const base = await getProductByIdOrSlug(productId);
      if (!base) {
        return JSON.stringify({ error: "Base product not found." });
      }
      registerProducts([base]);

      let similar: Product[] = [];
      if (UUID_REGEX.test(base.id)) {
        try {
          const supabase = await createClient();
          const { data, error } = await supabase.rpc("similar_products", {
            base_id: base.id,
            limit_count: limit ?? 6,
          });
          if (!error && Array.isArray(data) && data.length > 0) {
            similar = data.map((r) => normalizeProductRow(r as Record<string, unknown>));
          }
        } catch {
          // fallback below
        }
      }

      if (similar.length === 0) {
        const { products: pool } = await queryCatalogProducts({ limit: 30 });
        similar = (pool.length > 0 ? pool : ALL_SAMPLE_PRODUCTS)
          .filter(
            (p) =>
              p.id !== base.id &&
              (p.category === base.category ||
                p.occasion === base.occasion ||
                p.colors.some((c) => base.colors.includes(c)))
          )
          .slice(0, limit ?? 6);
      }

      registerProducts(similar);
      return JSON.stringify({
        baseProductId: base.id,
        similarProducts: similar.map(summarizeProductForLlm),
      });
    },
    {
      name: "get_similar_products",
      description: "Find products similar to a given product ID or slug.",
      schema: z.object({
        productId: z.string().min(1),
        limit: z.number().int().min(1).max(10).optional(),
      }),
    }
  );

  const buildOutfitTool = tool(
    async ({ gender, occasion, budgetINR, anchorProductId }) => {
      const { products: pool } = await queryCatalogProducts({
        gender,
        limit: 40,
      });

      const budgetPaise = budgetINR * 100;
      const anchor = anchorProductId ? await getProductByIdOrSlug(anchorProductId) : null;
      const candidates = anchor
        ? [anchor, ...pool.filter((p) => p.id !== anchor.id)]
        : pool;

      const filtered = occasion
        ? candidates.filter(
            (p) =>
              p.id === anchor?.id ||
              p.occasion?.toLowerCase() === occasion.toLowerCase() ||
              p.tags.some((t) => t.toLowerCase() === occasion.toLowerCase())
          )
        : candidates;

      const workingPool = filtered.length >= 4 ? filtered : candidates;

      const chosen: Product[] = [];
      let totalPaise = 0;

      const tryAdd = (p: Product | undefined) => {
        if (!p) return false;
        if (chosen.some((c) => c.id === p.id)) return false;
        if (chosen.length > 0 && totalPaise + p.price > budgetPaise) return false;
        if (chosen.length === 0 && p.price > budgetPaise) return false;
        const anchorColor = chosen[0]?.colors?.[0];
        const candidateColor = p.colors?.[0];
        if (chosen.length > 0 && !areColorsHarmonious(anchorColor, candidateColor)) {
          return false;
        }
        chosen.push(p);
        totalPaise += p.price;
        return true;
      };

      if (anchor) {
        tryAdd(anchor);
      }

      const byRole = {
        full: workingPool.filter((p) => categorizeProduct(p) === "full"),
        top: workingPool.filter((p) => categorizeProduct(p) === "top"),
        bottom: workingPool.filter((p) => categorizeProduct(p) === "bottom"),
        outerwear: workingPool.filter((p) => categorizeProduct(p) === "outerwear"),
        footwear: workingPool.filter(
          (p) => p.category?.toLowerCase() === "footwear"
        ),
        accessories: workingPool.filter(
          (p) => p.category?.toLowerCase() === "accessories"
        ),
      };

      if (chosen.length === 0 && byRole.top.length > 0 && byRole.bottom.length > 0) {
        tryAdd(byRole.top[0]);
        tryAdd(byRole.bottom.find((b) => areColorsHarmonious(chosen[0]?.colors?.[0], b.colors?.[0])));
      } else if (chosen.length === 0 && byRole.full.length > 0) {
        tryAdd(byRole.full[0]);
      } else {
        for (const roleList of [byRole.top, byRole.bottom, byRole.outerwear]) {
          if (chosen.length < 2 && roleList.length > 0) {
            tryAdd(roleList[0]);
          }
        }
      }

      // Add footwear and accessory if budget permits
      for (const shoe of byRole.footwear) {
        if (tryAdd(shoe)) break;
      }
      for (const acc of byRole.accessories) {
        if (tryAdd(acc)) break;
      }

      // Ensure at least one item if budget was tighter than all multi-piece combos
      if (chosen.length === 0 && workingPool.length > 0) {
        const cheapest = [...workingPool].sort((a, b) => a.price - b.price)[0];
        if (cheapest) {
          chosen.push(cheapest);
          totalPaise = cheapest.price;
        }
      }

      registerProducts(chosen);

      const bundle: AgentOutfitBundle = {
        items: chosen,
        totalPricePaise: totalPaise,
        totalPriceFormatted: formatPrice(totalPaise),
        budgetINR,
        withinBudget: totalPaise <= budgetPaise,
      };
      registry.outfitBundle = bundle;

      return JSON.stringify({
        items: chosen.map(summarizeProductForLlm),
        totalPricePaise: totalPaise,
        totalPriceFormatted: formatPrice(totalPaise),
        budgetINR,
        withinBudget: bundle.withinBudget,
      });
    },
    {
      name: "build_outfit",
      description:
        "Build a color-coordinated outfit combining tops, bottoms, outerwear, footwear, and accessories within the user's INR budget using real Supabase products.",
      schema: z.object({
        gender: z.enum(["Women", "Men", "Unisex"]).optional(),
        occasion: z.string().optional(),
        budgetINR: z.number().positive().max(200_000),
        anchorProductId: z.string().optional().describe("Optional product ID/slug to build the outfit around"),
      }),
    }
  );

  const prepareVirtualTryOnTool = tool(
    async ({ productId }) => {
      const product = await getProductByIdOrSlug(productId);
      if (!product) {
        return JSON.stringify({ error: "Cannot prepare try-on: product not found." });
      }
      registerProducts([product]);

      const confirmation: PendingTryOnConfirmation = {
        requiresConfirmation: true,
        productId: product.id,
        slug: product.slug || product.id,
        title: product.title,
        imageUrl: product.thumbnail_url || product.image_urls[0] || "",
        tryOnPath: `/try-on?productId=${encodeURIComponent(product.slug || product.id)}`,
      };
      registry.pendingTryOn = confirmation;

      return JSON.stringify({
        status: "awaiting_user_confirmation",
        message: `Prepared "${product.title}" for Virtual Try-On. Ask the user to click "Confirm & Open Virtual Try-On" before launching try-on.`,
        confirmation,
      });
    },
    {
      name: "prepare_virtual_try_on",
      description:
        "Prepare a selected garment for Virtual Try-On. Always requires explicit user confirmation before launching the try-on workflow.",
      schema: z.object({
        productId: z.string().min(1).describe("Verified product ID or slug from the catalog"),
      }),
    }
  );

  return [
    searchProductsTool,
    filterProductsTool,
    getProductDetailsTool,
    getAvailableSizesTool,
    getProductPriceTool,
    getSimilarProductsTool,
    buildOutfitTool,
    prepareVirtualTryOnTool,
  ];
}
