import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { UUID_REGEX } from "@/lib/catalog/repository";
import { checkAiRateLimit, createRateLimitErrorResponse } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

const ALL_EVENT_TYPES = [
  "view",
  "cart",
  "wishlist",
  "search_click",
  "affiliate_click",
  "try_on",
  "purchase",
] as const;

const PRIVILEGED_EVENT_TYPES = new Set<string>([
  "affiliate_click",
  "try_on",
  "purchase",
]);

const AUTH_REQUIRED_CLIENT_EVENT_TYPES = new Set<string>(["cart", "wishlist"]);

const ANON_ALLOWED_EVENT_TYPES = new Set<string>(["view", "search_click"]);

const eventSchema = z
  .object({
    productId: z.string().trim().min(1).max(120),
    eventType: z.enum(ALL_EVENT_TYPES),
    sessionId: z
      .string()
      .trim()
      .min(1)
      .max(64)
      .regex(/^[A-Za-z0-9._:-]+$/, "Invalid sessionId format")
      .optional(),
  })
  .strict();

export async function POST(req: NextRequest) {
  try {
    const rateLimit = await checkAiRateLimit(req, "events");
    if (!rateLimit.success) {
      return createRateLimitErrorResponse(
        rateLimit,
        "Too many analytics events submitted. Please slow down."
      );
    }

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

    const { productId, eventType, sessionId } = parsed.data;

    // Privileged events (purchase, try_on, affiliate_click) must originate only
    // from trusted server-side workflows (e.g., /api/try-on), never from clients.
    if (PRIVILEGED_EVENT_TYPES.has(eventType)) {
      return NextResponse.json(
        { error: "Privileged event types cannot be submitted directly" },
        { status: 403 }
      );
    }

    const hasAuthCookie = req.cookies
      .getAll()
      .some((cookie) => cookie.name.startsWith("sb-") && cookie.name.includes("auth-token"));

    const supabase = await createClient();
    let user: { id: string } | null = null;
    if (hasAuthCookie) {
      const { data } = await supabase.auth.getUser();
      user = data.user;
    }

    // Account-scoped events require an authenticated user context.
    if (AUTH_REQUIRED_CLIENT_EVENT_TYPES.has(eventType) && !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Confirm product exists and is publicly visible before recording any event.
    let resolvedProductId: string | null = null;
    const productQuery = supabase
      .from("products")
      .select("id")
      .eq("is_available", true)
      .eq("is_active", true);

    if (UUID_REGEX.test(productId)) {
      const { data: prod } = await productQuery.eq("id", productId).maybeSingle();
      resolvedProductId = prod?.id ? String(prod.id) : null;
    } else {
      const { data: prod } = await productQuery.eq("slug", productId).maybeSingle();
      resolvedProductId = prod?.id ? String(prod.id) : null;
    }

    if (!resolvedProductId) {
      return NextResponse.json({ recorded: false, reason: "product_not_in_db" });
    }

    if (user) {
      const { error } = await supabase.from("product_events").insert({
        user_id: user.id,
        session_id: sessionId || null,
        product_id: resolvedProductId,
        event_type: eventType,
      });

      if (error) {
        console.warn("[events] Client event insert failed:", {
          code: error.code ?? null,
          eventType,
        });
        return NextResponse.json({ recorded: false }, { status: 200 });
      }
      return NextResponse.json({ recorded: true });
    }

    // Unauthenticated callers may record only low-risk discovery events
    // (view, search_click) with user_id = null.
    if (!ANON_ALLOWED_EVENT_TYPES.has(eventType)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    try {
      const admin = createAdminClient();
      const { error } = await admin.from("product_events").insert({
        user_id: null,
        session_id: sessionId || "anon",
        product_id: resolvedProductId,
        event_type: eventType,
      });
      if (error) {
        console.warn("[events] Anonymous discovery event insert failed:", {
          code: error.code ?? null,
          eventType,
        });
        return NextResponse.json({ recorded: false });
      }
      return NextResponse.json({ recorded: true });
    } catch (err) {
      console.warn("[events] Service-role client unavailable:", {
        message: err instanceof Error ? err.message : "unknown",
      });
      return NextResponse.json({ recorded: false });
    }
  } catch (err) {
    console.error("[events] API error:", err instanceof Error ? err.message : "unknown");
    return NextResponse.json({ error: "Failed to record event" }, { status: 500 });
  }
}
