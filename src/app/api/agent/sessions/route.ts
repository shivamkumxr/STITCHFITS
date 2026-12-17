import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { normalizeProductRow, UUID_REGEX } from "@/lib/catalog/repository";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const sessionId = req.nextUrl.searchParams.get("sessionId")?.trim();

    if (sessionId) {
      if (!UUID_REGEX.test(sessionId)) {
        return NextResponse.json({ error: "Invalid sessionId" }, { status: 400 });
      }

      const { data: session } = await supabase
        .from("stylist_sessions")
        .select("*")
        .eq("id", sessionId)
        .eq("user_id", user.id)
        .maybeSingle();

      if (!session) {
        return NextResponse.json({ error: "Session not found" }, { status: 404 });
      }

      const { data: messages } = await supabase
        .from("stylist_messages")
        .select("*")
        .eq("session_id", sessionId)
        .eq("user_id", user.id)
        .order("created_at", { ascending: true });

      const allProductIds = Array.from(
        new Set(
          (messages || []).flatMap((m) =>
            Array.isArray(m.product_ids) ? m.product_ids : []
          )
        )
      ).filter((id) => UUID_REGEX.test(id));

      const productsById: Record<string, ReturnType<typeof normalizeProductRow>> = {};
      if (allProductIds.length > 0) {
        const { data: dbProds } = await supabase
          .from("products")
          .select("*")
          .in("id", allProductIds);
        for (const p of dbProds || []) {
          const norm = normalizeProductRow(p as Record<string, unknown>);
          productsById[norm.id] = norm;
        }
      }

      return NextResponse.json({
        session,
        messages: messages || [],
        productsById,
      });
    }

    const { data: sessions } = await supabase
      .from("stylist_sessions")
      .select("id, title, created_at, updated_at")
      .eq("user_id", user.id)
      .order("updated_at", { ascending: false })
      .limit(20);

    return NextResponse.json({ sessions: sessions || [] });
  } catch (err) {
    console.error("Agent sessions GET error:", err);
    return NextResponse.json({ error: "Failed to load sessions" }, { status: 500 });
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

    const sessionId = req.nextUrl.searchParams.get("sessionId")?.trim();
    if (!sessionId || !UUID_REGEX.test(sessionId)) {
      return NextResponse.json({ error: "Valid sessionId is required" }, { status: 400 });
    }

    await supabase
      .from("stylist_sessions")
      .delete()
      .eq("id", sessionId)
      .eq("user_id", user.id);

    return NextResponse.json({ deleted: true });
  } catch (err) {
    console.error("Agent sessions DELETE error:", err);
    return NextResponse.json({ error: "Failed to delete session" }, { status: 500 });
  }
}
