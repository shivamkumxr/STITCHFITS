import type { PlatformAffiliateEntry, Product } from "@/types";
import { createClient } from "@/lib/supabase/server";
import { ALL_SAMPLE_PRODUCTS } from "@/lib/data/sample-products";
import { ALL_CURATED_LOOKS, type CuratedLook } from "@/lib/data/looks-data";
import { filterAndSortProducts, type SortOption } from "@/lib/search/filter-products";
import { UUID_REGEX } from "@/lib/utils";
import {
  CACHE_TTLS,
  getCachedPublicJson,
  setCachedPublicJson,
} from "@/lib/cache";

export { UUID_REGEX };

export function normalizeProductRow(raw: Record<string, unknown>): Product {
  const imageUrls = Array.isArray(raw.image_urls)
    ? raw.image_urls.filter((v): v is string => typeof v === "string")
    : [];

  const platformsRaw = Array.isArray(raw.platforms)
    ? raw.platforms
    : Array.isArray(raw.availablePlatforms)
    ? raw.availablePlatforms
    : [];

  const availablePlatforms = platformsRaw.filter(
    (entry): entry is PlatformAffiliateEntry =>
      typeof entry === "object" &&
      entry !== null &&
      typeof (entry as PlatformAffiliateEntry).platform === "string" &&
      typeof (entry as PlatformAffiliateEntry).affiliateUrl === "string"
  );

  return {
    id: String(raw.id),
    slug: typeof raw.slug === "string" ? raw.slug : null,
    title: String(raw.title || ""),
    description: typeof raw.description === "string" ? raw.description : null,
    brand: typeof raw.brand === "string" ? raw.brand : null,
    gender: typeof raw.gender === "string" ? raw.gender : null,
    category: typeof raw.category === "string" ? raw.category : null,
    subcategory: typeof raw.subcategory === "string" ? raw.subcategory : null,
    occasion: typeof raw.occasion === "string" ? raw.occasion : null,
    colors: Array.isArray(raw.colors)
      ? raw.colors.filter((v): v is string => typeof v === "string")
      : [],
    sizes: Array.isArray(raw.sizes)
      ? raw.sizes.filter((v): v is string => typeof v === "string")
      : [],
    tags: Array.isArray(raw.tags)
      ? raw.tags.filter((v): v is string => typeof v === "string")
      : [],
    price: Number(raw.price ?? 0),
    mrp: raw.mrp !== null && raw.mrp !== undefined ? Number(raw.mrp) : null,
    stock: Number(raw.stock ?? 0),
    is_available: Boolean(raw.is_available ?? true),
    is_active: Boolean(raw.is_active ?? true),
    is_affiliate: Boolean(raw.is_affiliate ?? false),
    affiliate_link: typeof raw.affiliate_link === "string" ? raw.affiliate_link : null,
    image_urls: imageUrls,
    images: imageUrls,
    image_public_ids: Array.isArray(raw.image_public_ids)
      ? raw.image_public_ids.filter((v): v is string => typeof v === "string")
      : [],
    availablePlatforms,
    platforms: availablePlatforms,
    thumbnail_url:
      typeof raw.thumbnail_url === "string" ? raw.thumbnail_url : imageUrls[0] || null,
    popularity_score: Number(raw.popularity_score ?? 0),
    created_at: String(raw.created_at || new Date().toISOString()),
    updated_at: String(raw.updated_at || new Date().toISOString()),
    rank: typeof raw.rank === "number" ? raw.rank : undefined,
  };
}

export interface ProductQueryOptions {
  q?: string;
  category?: string;
  gender?: string;
  occasion?: string;
  brand?: string;
  size?: string;
  color?: string;
  minPriceInRupees?: number;
  maxPriceInRupees?: number;
  sort?: SortOption;
  page?: number;
  limit?: number;
  includeUnavailable?: boolean;
}

export async function queryCatalogProducts(
  options: ProductQueryOptions = {}
): Promise<{ products: Product[]; total: number; source: "supabase" | "demo_fallback" }> {
  const limit = Math.min(Math.max(options.limit ?? 36, 1), 50);
  const page = Math.max(options.page ?? 1, 1);
  const offset = (page - 1) * limit;
  const maxPriceInPaise =
    options.maxPriceInRupees !== undefined ? Math.round(options.maxPriceInRupees * 100) : null;
  const minPriceInPaise =
    options.minPriceInRupees !== undefined ? Math.round(options.minPriceInRupees * 100) : null;

  const canUsePublicCache = !options.includeUnavailable;
  const cacheKey = canUsePublicCache
    ? `products:${JSON.stringify({ ...options, page, limit })}`
    : null;

  if (cacheKey) {
    const cached = await getCachedPublicJson<{
      products: Product[];
      total: number;
      source: "supabase" | "demo_fallback";
    }>(cacheKey);
    if (cached) {
      return cached;
    }
  }

  try {
    const supabase = await createClient();

    if (options.q) {
      const { data: rpcData, error: rpcErr } = await supabase.rpc("search_products", {
        query_text: options.q,
        category_filter:
          options.category && options.category !== "All" ? options.category : null,
        gender_filter: null,
        max_price: maxPriceInPaise,
        limit_count: 100,
      });

      if (!rpcErr && Array.isArray(rpcData) && rpcData.length > 0) {
        let normalized = rpcData.map((row) =>
          normalizeProductRow(row as Record<string, unknown>)
        );
        if (minPriceInPaise !== null) {
          normalized = normalized.filter((p) => p.price >= minPriceInPaise);
        }
        if (options.brand) {
          const b = options.brand.toLowerCase();
          normalized = normalized.filter((p) => p.brand?.toLowerCase().includes(b));
        }
        if (options.size) {
          const s = options.size.toLowerCase();
          normalized = normalized.filter((p) =>
            p.sizes.some((sz) => sz.toLowerCase() === s)
          );
        }
        if (options.color) {
          const c = options.color.toLowerCase();
          normalized = normalized.filter((p) =>
            p.colors.some((col) => col.toLowerCase().includes(c))
          );
        }

        const filtered = filterAndSortProducts(
          normalized,
          {
            q: options.q,
            category: options.category,
            gender: options.gender,
            occasion: options.occasion,
            maxPriceInPaise,
            sort: options.sort,
            limit: 100,
          },
          true
        );

        const result = {
          products: filtered.slice(offset, offset + limit),
          total: filtered.length,
          source: "supabase" as const,
        };
        if (cacheKey) {
          await setCachedPublicJson(cacheKey, result, CACHE_TTLS.PRODUCT_LIST_SECONDS);
        }
        return result;
      }
    }

    let query = supabase
      .from("products")
      .select("*", { count: "exact" });

    if (!options.includeUnavailable) {
      query = query.eq("is_available", true);
    }
    if (options.category && options.category !== "All") {
      query = query.eq("category", options.category);
    }
    if (options.gender && options.gender !== "All") {
      if (options.gender === "Unisex") {
        query = query.eq("gender", "Unisex");
      } else {
        query = query.in("gender", [options.gender, "Unisex"]);
      }
    }
    if (options.occasion && options.occasion !== "All") {
      query = query.eq("occasion", options.occasion);
    }
    if (options.brand) {
      query = query.ilike("brand", `%${options.brand}%`);
    }
    if (minPriceInPaise !== null) {
      query = query.gte("price", minPriceInPaise);
    }
    if (maxPriceInPaise !== null) {
      query = query.lte("price", maxPriceInPaise);
    }
    if (options.size) {
      query = query.contains("sizes", [options.size]);
    }
    if (options.color) {
      query = query.contains("colors", [options.color]);
    }

    if (options.sort === "price_asc") {
      query = query.order("price", { ascending: true });
    } else if (options.sort === "price_desc") {
      query = query.order("price", { ascending: false });
    } else if (options.sort === "newest") {
      query = query.order("created_at", { ascending: false });
    } else {
      query = query
        .order("popularity_score", { ascending: false })
        .order("created_at", { ascending: false });
    }

    const { data, count, error } = await query.range(offset, offset + limit - 1);

    if (!error && Array.isArray(data) && (data.length > 0 || (count ?? 0) > 0)) {
      const result = {
        products: data.map((row) => normalizeProductRow(row as Record<string, unknown>)),
        total: count ?? data.length,
        source: "supabase" as const,
      };
      if (cacheKey) {
        await setCachedPublicJson(cacheKey, result, CACHE_TTLS.PRODUCT_LIST_SECONDS);
      }
      return result;
    }
  } catch (err) {
    console.warn("[catalog] Supabase query failed, using demo fallback:", err);
  }

  // Demo fallback when Supabase tables are empty or unmigrated
  let demoPool = [...ALL_SAMPLE_PRODUCTS];
  if (minPriceInPaise !== null) {
    demoPool = demoPool.filter((p) => p.price >= minPriceInPaise);
  }
  if (options.brand) {
    const b = options.brand.toLowerCase();
    demoPool = demoPool.filter((p) => p.brand?.toLowerCase().includes(b));
  }
  if (options.size) {
    const s = options.size.toLowerCase();
    demoPool = demoPool.filter((p) => p.sizes.some((sz) => sz.toLowerCase() === s));
  }
  if (options.color) {
    const c = options.color.toLowerCase();
    demoPool = demoPool.filter((p) =>
      p.colors.some((col) => col.toLowerCase().includes(c))
    );
  }

  const allFiltered = filterAndSortProducts(demoPool, {
    q: options.q,
    category: options.category,
    gender: options.gender,
    occasion: options.occasion,
    maxPriceInPaise,
    sort: options.sort,
    limit: demoPool.length || 50,
  });

  return {
    products: allFiltered.slice(offset, offset + limit),
    total: allFiltered.length,
    source: "demo_fallback",
  };
}

export async function getProductByIdOrSlug(
  idOrSlug: string
): Promise<Product | null> {
  const cacheKey = `product:${idOrSlug}`;
  const cached = await getCachedPublicJson<Product>(cacheKey);
  if (cached) {
    return cached;
  }

  try {
    const supabase = await createClient();
    const isUuid = UUID_REGEX.test(idOrSlug);
    const column = isUuid ? "id" : "slug";

    const { data, error } = await supabase
      .from("products")
      .select("*")
      .eq(column, idOrSlug)
      .eq("is_available", true)
      .maybeSingle();

    if (!error && data) {
      const prod = normalizeProductRow(data as Record<string, unknown>);
      await setCachedPublicJson(cacheKey, prod, CACHE_TTLS.PRODUCT_DETAIL_SECONDS);
      return prod;
    }
  } catch (err) {
    console.warn("[catalog] getProductByIdOrSlug DB lookup failed:", err);
  }

  return ALL_SAMPLE_PRODUCTS.find((p) => p.id === idOrSlug || p.slug === idOrSlug) || null;
}

export async function listCuratedLooks(): Promise<CuratedLook[]> {
  const cacheKey = "looks:all";
  const cached = await getCachedPublicJson<CuratedLook[]>(cacheKey);
  if (cached && cached.length > 0) {
    return cached;
  }
  try {
    const supabase = await createClient();
    const { data: looksData, error } = await supabase
      .from("curated_looks")
      .select("*")
      .eq("is_available", true)
      .order("created_at", { ascending: true });

    if (!error && Array.isArray(looksData) && looksData.length > 0) {
      const { data: dbProducts } = await supabase
        .from("products")
        .select("*")
        .eq("is_available", true);

      const productMap = new Map<string, Product>();
      for (const row of dbProducts || []) {
        const prod = normalizeProductRow(row as Record<string, unknown>);
        productMap.set(prod.id, prod);
        if (prod.slug) productMap.set(prod.slug, prod);
      }

      const mapped: CuratedLook[] = [];
      for (const rawLook of looksData) {
        const rawItems = Array.isArray(rawLook.items) ? rawLook.items : [];
        const resolvedItems: CuratedLook["items"] = [];

        for (const item of rawItems) {
          const itemObj = item as {
            productId?: string;
            slug?: string;
            label?: string;
            tag?: string;
          };
          const product =
            (itemObj.productId ? productMap.get(itemObj.productId) : undefined) ||
            (itemObj.slug ? productMap.get(itemObj.slug) : undefined);

          if (product) {
            resolvedItems.push({
              product,
              label: itemObj.label || product.title,
              tag: itemObj.tag || product.category || "Piece",
            });
          }
        }

        if (resolvedItems.length > 0) {
          mapped.push({
            id: String(rawLook.slug || rawLook.id),
            tag: String(rawLook.tag || ""),
            title: String(rawLook.title || ""),
            occasion: String(rawLook.occasion || ""),
            description: String(rawLook.description || ""),
            editorialNotes: String(rawLook.editorial_notes || ""),
            stylingTips: Array.isArray(rawLook.styling_tips)
              ? rawLook.styling_tips.filter((t: unknown): t is string => typeof t === "string")
              : [],
            modelImage: String(rawLook.model_image || ""),
            images: Array.isArray(rawLook.images)
              ? rawLook.images.filter((i: unknown): i is string => typeof i === "string")
              : [],
            modelAlt: String(rawLook.model_alt || ""),
            tags: Array.isArray(rawLook.tags)
              ? rawLook.tags.filter((t: unknown): t is string => typeof t === "string")
              : [],
            items: resolvedItems,
          });
        }
      }

      if (mapped.length > 0) {
        await setCachedPublicJson(cacheKey, mapped, CACHE_TTLS.CURATED_LOOKS_SECONDS);
        return mapped;
      }
    }
  } catch (err) {
    console.warn("[catalog] listCuratedLooks DB lookup failed:", err);
  }

  return ALL_CURATED_LOOKS;
}

export async function getCuratedLookBySlug(slugOrId: string): Promise<CuratedLook | null> {
  const looks = await listCuratedLooks();
  return looks.find((l) => l.id === slugOrId) || null;
}
