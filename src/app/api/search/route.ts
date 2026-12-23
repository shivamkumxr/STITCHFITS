import { NextRequest, NextResponse } from "next/server";
import { searchQuerySchema } from "@/lib/search/filter-products";
import { queryCatalogProducts } from "@/lib/catalog/repository";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const parsed = searchQuerySchema.safeParse({
      q: searchParams.get("q") ?? "",
      category: searchParams.get("category") || undefined,
      gender: searchParams.get("gender") || undefined,
      occasion: searchParams.get("occasion") || undefined,
      brand: searchParams.get("brand") || undefined,
      size: searchParams.get("size") || undefined,
      color: searchParams.get("color") || undefined,
      minPrice: searchParams.get("minPrice"),
      maxPrice: searchParams.get("maxPrice"),
      sort: searchParams.get("sort") || "relevance",
      page: searchParams.get("page"),
      limit: searchParams.get("limit"),
    });

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid search parameters", details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const { q, category, gender, occasion, brand, size, color, minPrice, maxPrice, sort, page, limit } =
      parsed.data;

    const result = await queryCatalogProducts({
      q,
      category,
      gender,
      occasion,
      brand,
      size,
      color,
      minPriceInRupees: minPrice,
      maxPriceInRupees: maxPrice,
      sort,
      page,
      limit,
    });

    const totalPages = Math.max(1, Math.ceil(result.total / limit));

    return NextResponse.json(
      {
        products: result.products,
        total: result.total,
        page,
        limit,
        totalPages,
        source: result.source,
      },
      {
        headers: {
          "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300",
          "X-Catalog-Source": result.source,
        },
      }
    );
  } catch (err) {
    console.error("Search API error:", err);
    return NextResponse.json({ error: "Failed to search products" }, { status: 500 });
  }
}
