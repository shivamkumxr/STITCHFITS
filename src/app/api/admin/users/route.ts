import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminApi } from "@/lib/auth/require-admin";
import { UUID_REGEX } from "@/lib/catalog/repository";

export const dynamic = "force-dynamic";

const updateUserSchema = z
  .object({
    userId: z.string().regex(UUID_REGEX, "Invalid userId"),
    role: z.enum(["user", "admin"]).optional(),
    tier: z.enum(["free", "pro"]).optional(),
  })
  .strict();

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
      return NextResponse.json({ error: "Failed to load users" }, { status: 500 });
    }

    return NextResponse.json({ users: data || [] });
  } catch (err) {
    console.error("[admin/users] GET error:", err instanceof Error ? err.message : "unknown");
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
    if (role === undefined && tier === undefined) {
      return NextResponse.json({ error: "No changes requested" }, { status: 400 });
    }

    // Mirror RPC self-demotion guard before invoking the database function.
    if (role !== undefined && userId === guard.userId) {
      return NextResponse.json(
        { error: "Admins cannot change their own role" },
        { status: 400 }
      );
    }

    // Route role/tier changes strictly through public.admin_update_user_access()
    // so authorization, self-demotion protection, and audit logging happen
    // atomically inside a single database transaction.
    const { data, error } = await guard.supabase.rpc("admin_update_user_access", {
      target_user: userId,
      new_role: role ?? null,
      new_tier: tier ?? null,
    });

    if (error) {
      const code = error.code ?? null;
      const msg = (error.message || "").toLowerCase();

      if (code === "42501" || msg.includes("admin only")) {
        return NextResponse.json(
          { error: "Forbidden: Admin privileges required" },
          { status: 403 }
        );
      }
      if (msg.includes("cannot change their own role")) {
        return NextResponse.json(
          { error: "Admins cannot change their own role" },
          { status: 400 }
        );
      }
      if (msg.includes("user not found")) {
        return NextResponse.json({ error: "User not found" }, { status: 404 });
      }
      if (code === "23514") {
        return NextResponse.json({ error: "Invalid role or tier" }, { status: 400 });
      }

      // Includes audit_logs insert failures, which roll back the entire RPC transaction.
      console.error("[admin/users] admin_update_user_access RPC failed:", {
        code,
        targetUserId: userId,
      });
      return NextResponse.json({ error: "Failed to update user" }, { status: 500 });
    }

    const row = Array.isArray(data) ? data[0] : data;
    if (!row || typeof row !== "object") {
      console.error("[admin/users] admin_update_user_access returned no profile row:", {
        targetUserId: userId,
      });
      return NextResponse.json({ error: "Failed to update user" }, { status: 500 });
    }

    const record = row as Record<string, unknown>;
    return NextResponse.json({
      user: {
        id: record.id,
        email: record.email,
        full_name: record.full_name,
        role: record.role,
        tier: record.tier,
      },
    });
  } catch (err) {
    console.error("[admin/users] PATCH error:", err instanceof Error ? err.message : "unknown");
    return NextResponse.json({ error: "Failed to update user" }, { status: 500 });
  }
}
