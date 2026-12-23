import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminApi } from "@/lib/auth/require-admin";
import { normalizeProductRow } from "@/lib/catalog/repository";
import { invalidateCatalogCache } from "@/lib/cache";
import { getSafeExternalUrl } from "@/lib/utils";

export const dynamic = "force-dynamic";

const createProductSchema = z.object({
  title: z.string().trim().min(2).max(160),
  description: z.string().trim().max(2000).optional().default(""),
  brand: z.string().trim().min(1).max(100),
  gender: z.enum(["Women", "Men", "Unisex"]),
  category: z.string().trim().min(1).max(60),
  subcategory: z.string().trim().max(60).optional().default(""),
  occasion: z.string().trim().min(1).max(60),
  colors: z.array(z.string().trim().min(1)).default([]),
  sizes: z.array(z.string().trim().min(1)).default([]),
  tags: z.array(z.string().trim().min(1)).default([]),
  priceInRupees: z.number().int().nonnegative().max(1_000_000),
  mrpInRupees: z.number().int().nonnegative().max(1_000_000).optional().nullable(),
  stock: z.number().int().nonnegative().max(100_000).default(0),
  isAffiliate: z.boolean().default(true),
  affiliateLink: z.string().trim().optional().nullable(),
  imageUrl: z.string().trim().min(1),
  imagePublicId: z.string().trim().optional().nullable(),
});

export async function GET(req: NextRequest) {
  const guard = await requireAdminApi();
  if (!guard.ok) return guard.response;

  try {
    const page = Math.max(1, Number(req.nextUrl.searchParams.get("page") || "1") || 1);
    const limit = Math.min(50, Math.max(1, Number(req.nextUrl.searchParams.get("limit") || "25") || 25));
    const offset = (page - 1) * limit;

    const { data, count, error } = await guard.supabase
      .from("products")
      .select("*", { count: "exact" })
      .order("created_at", { ascending: false })
      .range(offset, offset + limit - 1);

    if (error) {
      console.error("[admin/products] GET failed:", { code: error.code ?? null });
      return NextResponse.json({ error: "Failed to load products" }, { status: 500 });
    }

    return NextResponse.json({
      products: (data || []).map((r) => normalizeProductRow(r as Record<string, unknown>)),
      total: count ?? 0,
      page,
      limit,
    });
  } catch (err) {
    console.error("[admin/products] GET error:", err instanceof Error ? err.message : "unknown");
    return NextResponse.json({ error: "Failed to load products" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const guard = await requireAdminApi();
  if (!guard.ok) return guard.response;

  try {
    let rawBody: unknown;
    try {
      rawBody = await req.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }

    const parsed = createProductSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid product data", details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const safeImage = getSafeExternalUrl(data.imageUrl);
    if (!safeImage) {
      return NextResponse.json({ error: "imageUrl must be a valid http/https URL" }, { status: 400 });
    }

    const safeAffiliate = data.affiliateLink ? getSafeExternalUrl(data.affiliateLink) : null;
    if (data.affiliateLink && !safeAffiliate) {
      return NextResponse.json(
        { error: "affiliateLink must be a valid http/https URL" },
        { status: 400 }
      );
    }

    const pricePaise = data.priceInRupees * 100;
    const mrpPaise =
      data.mrpInRupees && data.mrpInRupees >= data.priceInRupees
        ? data.mrpInRupees * 100
        : null;

    const slug = `${data.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 48)}-${Date.now().toString(36)}`;

    const { data: inserted, error } = await guard.supabase
      .from("products")
      .insert({
        slug,
        title: data.title,
        description: data.description,
        brand: data.brand,
        gender: data.gender,
        category: data.category,
        subcategory: data.subcategory || null,
        occasion: data.occasion,
        colors: data.colors,
        sizes: data.sizes,
        tags: data.tags,
        price: pricePaise,
        mrp: mrpPaise,
        stock: data.stock,
        is_available: true,
        is_active: true,
        is_affiliate: data.isAffiliate,
        affiliate_link: safeAffiliate,
        platforms: safeAffiliate
          ? [{ platform: "ajio", affiliateUrl: safeAffiliate }]
          : [],
        image_urls: [safeImage],
        image_public_ids: data.imagePublicId ? [data.imagePublicId] : [],
        thumbnail_url: safeImage,
        popularity_score: 80,
      })
      .select("*")
      .single();

    if (error || !inserted) {
      console.error("[admin/products] Insert failed:", { code: error?.code ?? null });
      return NextResponse.json(
        { error: "Failed to insert product" },
        { status: 500 }
      );
    }

    const { error: auditErr } = await guard.supabase.from("audit_logs").insert({
      actor_id: guard.userId,
      action: "product.create",
      target_type: "product",
      target_id: String(inserted.id),
      metadata: { title: data.title, category: data.category },
    });

    if (auditErr) {
      console.error("[admin/products] Audit log insert failed:", {
        action: "product.create",
        targetId: String(inserted.id),
        code: auditErr.code ?? null,
      });
    }

    await invalidateCatalogCache();

    return NextResponse.json(
      {
        product: normalizeProductRow(inserted as Record<string, unknown>),
        auditLogged: !auditErr,
        ...(auditErr
          ? { auditWarning: "Product created, but the audit log entry failed to record." }
          : {}),
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("[admin/products] POST error:", err instanceof Error ? err.message : "unknown");
    return NextResponse.json({ error: "Failed to create product" }, { status: 500 });
  }
}
