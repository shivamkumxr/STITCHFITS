import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { normalizeProductRow, UUID_REGEX } from "@/lib/catalog/repository";

export const dynamic = "force-dynamic";

const wishlistBodySchema = z.object({
  productId: z.string().trim().min(1).max(120),
});

async function resolveProductUuid(
  supabase: Awaited<ReturnType<typeof createClient>>,
  productIdOrSlug: string
): Promise<string | null> {
  if (UUID_REGEX.test(productIdOrSlug)) {
    return productIdOrSlug;
  }

  const { data } = await supabase
    .from("products")
    .select("id")
    .eq("slug", productIdOrSlug)
    .maybeSingle();

  return data?.id ? String(data.id) : null;
}

export async function GET() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { data, error } = await supabase
      .from("wishlists")
      .select("id, product_id, created_at, products(*)")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });

    if (error) {
      return NextResponse.json({ items: [], error: error.message }, { status: 200 });
    }

    const items = (data || []).map((row) => ({
      id: row.id,
      product_id: row.product_id,
      created_at: row.created_at,
      product: row.products
        ? normalizeProductRow(row.products as unknown as Record<string, unknown>)
        : undefined,
    }));

    return NextResponse.json({ items });
  } catch (err) {
    console.error("Wishlist GET error:", err);
    return NextResponse.json({ error: "Failed to load wishlist" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    let rawBody: unknown;
    try {
      rawBody = await req.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }

    const parsed = wishlistBodySchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json({ error: "Valid productId is required" }, { status: 400 });
    }

    const resolvedId = await resolveProductUuid(supabase, parsed.data.productId);
    if (!resolvedId) {
      return NextResponse.json(
        { error: "Product not found in database catalog" },
        { status: 404 }
      );
    }

    const { data, error } = await supabase
      .from("wishlists")
      .upsert(
        { user_id: user.id, product_id: resolvedId },
        { onConflict: "user_id,product_id" }
      )
      .select("id, product_id, created_at")
      .single();

    if (error) {
      return NextResponse.json({ error: "Failed to save wishlist item" }, { status: 500 });
    }

    // Log wishlist event (best-effort)
    await supabase.from("product_events").insert({
      user_id: user.id,
      product_id: resolvedId,
      event_type: "wishlist",
    });

    return NextResponse.json({ item: data, wishlisted: true }, { status: 201 });
  } catch (err) {
    console.error("Wishlist POST error:", err);
    return NextResponse.json({ error: "Failed to update wishlist" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const productId = req.nextUrl.searchParams.get("productId")?.trim();
    if (!productId) {
      return NextResponse.json({ error: "productId query param is required" }, { status: 400 });
    }

    const resolvedId = await resolveProductUuid(supabase, productId);
    if (!resolvedId) {
      return NextResponse.json({ wishlisted: false });
    }

    const { error } = await supabase
      .from("wishlists")
      .delete()
      .eq("user_id", user.id)
      .eq("product_id", resolvedId);

    if (error) {
      return NextResponse.json({ error: "Failed to remove wishlist item" }, { status: 500 });
    }

    return NextResponse.json({ wishlisted: false });
  } catch (err) {
    console.error("Wishlist DELETE error:", err);
    return NextResponse.json({ error: "Failed to remove wishlist item" }, { status: 500 });
  }
}
