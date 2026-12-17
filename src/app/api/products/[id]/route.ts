import { NextRequest, NextResponse } from "next/server";
import { getProductByIdOrSlug, normalizeProductRow, UUID_REGEX } from "@/lib/catalog/repository";
import { createClient } from "@/lib/supabase/server";
import { ALL_SAMPLE_PRODUCTS } from "@/lib/data/sample-products";
import type { Product } from "@/types";

export const dynamic = "force-dynamic";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const product = await getProductByIdOrSlug(id);

    if (!product) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 });
    }

    let similar: Product[] = [];
    if (UUID_REGEX.test(product.id)) {
      try {
        const supabase = await createClient();
        const { data: simData, error } = await supabase.rpc("similar_products", {
          base_id: product.id,
          limit_count: 6,
        });
        if (!error && Array.isArray(simData) && simData.length > 0) {
          similar = simData.map((row) =>
            normalizeProductRow(row as Record<string, unknown>)
          );
        }
      } catch {
        // fallback below
      }
    }

    if (similar.length === 0) {
      similar = ALL_SAMPLE_PRODUCTS.filter(
        (p) =>
          p.id !== product.id &&
          (p.category === product.category ||
            p.occasion === product.occasion ||
            p.colors.some((c) => product.colors.includes(c)))
      ).slice(0, 6);
    }

    return NextResponse.json({ product, similarProducts: similar });
  } catch (err) {
    console.error("Product detail API error:", err);
    return NextResponse.json({ error: "Failed to load product" }, { status: 500 });
  }
}
