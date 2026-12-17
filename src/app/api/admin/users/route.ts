import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminApi } from "@/lib/auth/require-admin";
import { UUID_REGEX } from "@/lib/catalog/repository";

export const dynamic = "force-dynamic";

const updateUserSchema = z.object({
  userId: z.string().regex(UUID_REGEX, "Invalid userId"),
  role: z.enum(["user", "admin"]).optional(),
  tier: z.enum(["free", "pro"]).optional(),
});

export async function GET() {
  const guard = await requireAdminApi();
  if (!guard.ok) return guard.response;

  try {
    const { data, error } = await guard.supabase
      .from("profiles")
      .select("id, email, full_name, role, tier, created_at")
      .order("created_at", { ascending: false })
      .limit(50);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ users: data || [] });
  } catch (err) {
    console.error("Admin users GET error:", err);
    return NextResponse.json({ error: "Failed to load users" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  const guard = await requireAdminApi();
  if (!guard.ok) return guard.response;

  try {
    let rawBody: unknown;
    try {
      rawBody = await req.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }

    const parsed = updateUserSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid user update payload" }, { status: 400 });
    }

    const { userId, role, tier } = parsed.data;
    const updates: Record<string, string> = {};
    if (role) updates.role = role;
    if (tier) updates.tier = tier;

    if (Object.keys(updates).length === 0) {
      return NextResponse.json({ error: "No changes requested" }, { status: 400 });
    }

    const { data: updated, error } = await guard.supabase
      .from("profiles")
      .update(updates)
      .eq("id", userId)
      .select("id, email, full_name, role, tier")
      .single();

    if (error || !updated) {
      return NextResponse.json({ error: "Failed to update user" }, { status: 500 });
    }

    await guard.supabase.from("audit_logs").insert({
      actor_id: guard.userId,
      action: "user.update",
      target_type: "profile",
      target_id: userId,
      metadata: updates,
    });

    return NextResponse.json({ user: updated });
  } catch (err) {
    console.error("Admin users PATCH error:", err);
    return NextResponse.json({ error: "Failed to update user" }, { status: 500 });
  }
}
