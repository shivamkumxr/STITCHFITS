import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { ALL_SAMPLE_PRODUCTS } from "@/lib/data/sample-products";
import { checkAiRateLimit, createRateLimitErrorResponse } from "@/lib/rate-limit";
import { getSafeExternalUrl, UUID_REGEX } from "@/lib/utils";
import type { PlatformAffiliateEntry } from "@/types";

export const dynamic = "force-dynamic";

const PRODUCT_ID_REGEX = /^[A-Za-z0-9_-]{1,120}$/;
const PLATFORM_REGEX = /^[a-z0-9_-]{1,40}$/;

function parseSafeAffiliateUrl(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const safe = getSafeExternalUrl(raw);
  if (!safe) return null;
  try {
    const parsed = new URL(safe);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null;
    if (!parsed.hostname || parsed.username || parsed.password) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

function resolveAffiliateDestination(
  record: {
    affiliate_link?: unknown;
    platforms?: unknown;
    availablePlatforms?: unknown;
  },
  requestedPlatform: string | null
): { url: string; platform: string } | null {
  const rawPlatforms = Array.isArray(record.platforms)
    ? record.platforms
    : Array.isArray(record.availablePlatforms)
      ? record.availablePlatforms
      : [];

  const entries = rawPlatforms.filter(
    (entry): entry is PlatformAffiliateEntry =>
      typeof entry === "object" &&
      entry !== null &&
      typeof (entry as PlatformAffiliateEntry).platform === "string" &&
      typeof (entry as PlatformAffiliateEntry).affiliateUrl === "string"
  );

  if (requestedPlatform) {
    const exactMatch = entries.find(
      (e) => e.platform.trim().toLowerCase() === requestedPlatform
    );
    const matchedUrl = exactMatch ? parseSafeAffiliateUrl(exactMatch.affiliateUrl) : null;
    if (exactMatch && matchedUrl) {
      return { url: matchedUrl, platform: exactMatch.platform.trim().toLowerCase() };
    }
  }

  for (const entry of entries) {
    const safeUrl = parseSafeAffiliateUrl(entry.affiliateUrl);
    if (safeUrl) {
      return { url: safeUrl, platform: entry.platform.trim().toLowerCase() };
    }
  }

  const fallbackUrl = parseSafeAffiliateUrl(record.affiliate_link);
  if (fallbackUrl) {
    return { url: fallbackUrl, platform: "partner" };
  }

  return null;
}

function buildRedirectResponse(destinationUrl: string): NextResponse {
  const response = NextResponse.redirect(destinationUrl, 302);
  response.headers.set("Cache-Control", "no-store, max-age=0");
  response.headers.set("Referrer-Policy", "no-referrer");
  response.headers.set("X-Robots-Tag", "noindex, nofollow");
  response.headers.set("X-Content-Type-Options", "nosniff");
  return response;
}

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ productId: string }> }
) {
  try {
    const rateLimit = await checkAiRateLimit(req, "events");
    if (!rateLimit.success) {
      return createRateLimitErrorResponse(
        rateLimit,
        "Too many outbound requests. Please wait a moment and try again."
      );
    }

    const { productId: rawProductId } = await context.params;
    const productId = rawProductId.trim();
    if (!PRODUCT_ID_REGEX.test(productId)) {
      return NextResponse.json({ error: "Invalid product identifier" }, { status: 400 });
    }

    const rawPlatform = req.nextUrl.searchParams.get("platform")?.trim().toLowerCase() || null;
    if (rawPlatform && !PLATFORM_REGEX.test(rawPlatform)) {
      return NextResponse.json({ error: "Invalid platform parameter" }, { status: 400 });
    }

    // Never accept destination URLs from query strings; resolve strictly from product records.
    const supabase = await createClient();
    const lookupColumn = UUID_REGEX.test(productId) ? "id" : "slug";

    const { data: dbProduct, error: dbError } = await supabase
      .from("products")
      .select("id, slug, is_available, is_active, is_affiliate, affiliate_link, platforms")
      .eq(lookupColumn, productId)
      .maybeSingle();

    if (dbError) {
      console.error("[out] Product lookup failed:", {
        code: dbError.code ?? null,
      });
      return NextResponse.json({ error: "Unable to resolve product link" }, { status: 500 });
    }

    if (dbProduct) {
      // Never redirect for deactivated, unavailable, or non-affiliate DB products.
      if (
        dbProduct.is_available === false ||
        dbProduct.is_active === false ||
        dbProduct.is_affiliate === false
      ) {
        return NextResponse.json({ error: "Affiliate link not available" }, { status: 404 });
      }

      const destination = resolveAffiliateDestination(dbProduct, rawPlatform);
      if (!destination) {
        return NextResponse.json({ error: "Affiliate link not available" }, { status: 404 });
      }

      // Derive user_id optionally from a verified auth session; never trust caller input.
      let userId: string | null = null;
      const hasAuthCookie = req.cookies
        .getAll()
        .some((cookie) => cookie.name.startsWith("sb-") && cookie.name.includes("auth-token"));

      if (hasAuthCookie) {
        try {
          const { data } = await supabase.auth.getUser();
          userId = data.user?.id ?? null;
        } catch {
          userId = null;
        }
      }

      // Trusted server-side affiliate_click recording via service_role only.
      try {
        const admin = createAdminClient();
        const { error: eventErr } = await admin.from("product_events").insert({
          user_id: userId,
          session_id: userId ? null : `out:${destination.platform}`,
          product_id: String(dbProduct.id),
          event_type: "affiliate_click",
        });
        if (eventErr) {
          console.warn("[out] affiliate_click insert failed:", {
            code: eventErr.code ?? null,
            productId: String(dbProduct.id),
          });
        }
      } catch (err) {
        console.warn("[out] Service-role client unavailable for affiliate_click:", {
          message: err instanceof Error ? err.message : "unknown",
        });
      }

      return buildRedirectResponse(destination.url);
    }

    // Fallback strictly to verified static sample products when the DB has no matching row
    // (without writing any synthetic product_events row).
    const sampleProduct = ALL_SAMPLE_PRODUCTS.find(
      (p) => p.id === productId || p.slug === productId
    );
    if (!sampleProduct || !sampleProduct.is_affiliate) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 });
    }

    const sampleDestination = resolveAffiliateDestination(sampleProduct, rawPlatform);
    if (!sampleDestination) {
      return NextResponse.json({ error: "Affiliate link not available" }, { status: 404 });
    }

    return buildRedirectResponse(sampleDestination.url);
  } catch (err) {
    console.error("[out] Redirect handler error:", err instanceof Error ? err.message : "unknown");
    return NextResponse.json({ error: "Failed to redirect" }, { status: 500 });
  }
}
