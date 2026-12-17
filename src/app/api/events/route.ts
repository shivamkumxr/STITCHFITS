import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { UUID_REGEX } from "@/lib/catalog/repository";

export const dynamic = "force-dynamic";

const eventSchema = z.object({
  productId: z.string().trim().min(1).max(120),
  eventType: z.enum([
    "view",
    "cart",
    "wishlist",
    "affiliate_click",
    "try_on",
    "purchase",
    "search_click",
  ]),
  sessionId: z.string().trim().max(120).optional(),
});

export async function POST(req: NextRequest) {
  try {
    let rawBody: unknown;
    try {
      rawBody = await req.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }

    const parsed = eventSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid event payload" }, { status: 400 });
    }

    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    let resolvedProductId: string | null = null;
    if (UUID_REGEX.test(parsed.data.productId)) {
      resolvedProductId = parsed.data.productId;
    } else {
      const { data: prod } = await supabase
        .from("products")
        .select("id")
        .eq("slug", parsed.data.productId)
        .maybeSingle();
      resolvedProductId = prod?.id ? String(prod.id) : null;
    }

    if (!resolvedProductId) {
      return NextResponse.json({ recorded: false, reason: "product_not_in_db" });
    }

    if (user) {
      const { error } = await supabase.from("product_events").insert({
        user_id: user.id,
        session_id: parsed.data.sessionId || null,
        product_id: resolvedProductId,
        event_type: parsed.data.eventType,
      });

      if (error) {
        return NextResponse.json({ recorded: false }, { status: 200 });
      }
      return NextResponse.json({ recorded: true });
    }

    // Anonymous event logging via service role if available
    try {
      const admin = createAdminClient();
      await admin.from("product_events").insert({
        user_id: null,
        session_id: parsed.data.sessionId || "anon",
        product_id: resolvedProductId,
        event_type: parsed.data.eventType,
      });
      return NextResponse.json({ recorded: true });
    } catch {
      return NextResponse.json({ recorded: false });
    }
  } catch (err) {
    console.error("Events API error:", err);
    return NextResponse.json({ error: "Failed to record event" }, { status: 500 });
  }
}
