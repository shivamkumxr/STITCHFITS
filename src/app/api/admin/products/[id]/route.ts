import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminApi } from "@/lib/auth/require-admin";
import { normalizeProductRow, UUID_REGEX } from "@/lib/catalog/repository";
import { invalidateCatalogCache } from "@/lib/cache";

export const dynamic = "force-dynamic";

const patchProductSchema = z.object({
  title: z.string().trim().min(2).max(160).optional(),
  priceInRupees: z.number().int().nonnegative().max(1_000_000).optional(),
  stock: z.number().int().nonnegative().max(100_000).optional(),
  category: z.string().trim().min(1).max(60).optional(),
  is_available: z.boolean().optional(),
  is_active: z.boolean().optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const guard = await requireAdminApi();
  if (!guard.ok) return guard.response;

  try {
    const { id } = await context.params;
    if (!UUID_REGEX.test(id)) {
      return NextResponse.json({ error: "Invalid product UUID" }, { status: 400 });
    }

    let rawBody: unknown;
    try {
      rawBody = await req.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }

    const parsed = patchProductSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid update payload" }, { status: 400 });
    }

    const updates: Record<string, unknown> = {};
    if (parsed.data.title !== undefined) updates.title = parsed.data.title;
    if (parsed.data.priceInRupees !== undefined) updates.price = parsed.data.priceInRupees * 100;
    if (parsed.data.stock !== undefined) updates.stock = parsed.data.stock;
    if (parsed.data.category !== undefined) updates.category = parsed.data.category;
    if (parsed.data.is_available !== undefined) updates.is_available = parsed.data.is_available;
    if (parsed.data.is_active !== undefined) updates.is_active = parsed.data.is_active;

    if (Object.keys(updates).length === 0) {
      return NextResponse.json({ error: "No changes requested" }, { status: 400 });
    }

    const { data: updated, error } = await guard.supabase
      .from("products")
      .update(updates)
      .eq("id", id)
      .select("*")
      .single();

    if (error || !updated) {
      console.error("[admin/products] Update failed:", {
        targetId: id,
        code: error?.code ?? null,
      });
      return NextResponse.json({ error: "Failed to update product" }, { status: 500 });
    }

    const { error: auditErr } = await guard.supabase.from("audit_logs").insert({
      actor_id: guard.userId,
      action: "product.update",
      target_type: "product",
      target_id: id,
      metadata: updates,
    });

    if (auditErr) {
      console.error("[admin/products] Audit log insert failed:", {
        action: "product.update",
        targetId: id,
        code: auditErr.code ?? null,
      });
    }

    await invalidateCatalogCache();

    return NextResponse.json({
      product: normalizeProductRow(updated as Record<string, unknown>),
      auditLogged: !auditErr,
      ...(auditErr
        ? { auditWarning: "Product updated, but the audit log entry failed to record." }
        : {}),
    });
  } catch (err) {
    console.error("[admin/products] PATCH error:", err instanceof Error ? err.message : "unknown");
    return NextResponse.json({ error: "Failed to update product" }, { status: 500 });
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const guard = await requireAdminApi();
  if (!guard.ok) return guard.response;

  try {
    const { id } = await context.params;
    if (!UUID_REGEX.test(id)) {
      return NextResponse.json({ error: "Invalid product UUID" }, { status: 400 });
    }

    // Soft-delete product per project policy
    const { data: updated, error } = await guard.supabase
      .from("products")
      .update({ is_available: false, is_active: false })
      .eq("id", id)
      .select("id")
      .single();

    if (error || !updated) {
      console.error("[admin/products] Deactivate failed:", {
        targetId: id,
        code: error?.code ?? null,
      });
      return NextResponse.json({ error: "Failed to deactivate product" }, { status: 500 });
    }

    const { error: auditErr } = await guard.supabase.from("audit_logs").insert({
      actor_id: guard.userId,
      action: "product.deactivate",
      target_type: "product",
      target_id: id,
      metadata: { is_available: false, is_active: false },
    });

    if (auditErr) {
      console.error("[admin/products] Audit log insert failed:", {
        action: "product.deactivate",
        targetId: id,
        code: auditErr.code ?? null,
      });
    }

    await invalidateCatalogCache();

    return NextResponse.json({
      deactivated: true,
      id,
      auditLogged: !auditErr,
      ...(auditErr
        ? { auditWarning: "Product deactivated, but the audit log entry failed to record." }
        : {}),
    });
  } catch (err) {
    console.error("[admin/products] DELETE error:", err instanceof Error ? err.message : "unknown");
    return NextResponse.json({ error: "Failed to deactivate product" }, { status: 500 });
  }
}
