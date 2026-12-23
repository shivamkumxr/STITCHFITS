import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getCatalogRecommendations } from "@/lib/recommendations/engine";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const baseProductId = req.nextUrl.searchParams.get("productId");
    const gender = req.nextUrl.searchParams.get("gender") || undefined;
    const category = req.nextUrl.searchParams.get("category") || undefined;
    const occasion = req.nextUrl.searchParams.get("occasion") || undefined;
    const rawBudget = req.nextUrl.searchParams.get("budgetMax");
    const budgetMax =
      rawBudget && Number.isFinite(Number(rawBudget)) && Number(rawBudget) > 0
        ? Number(rawBudget)
        : undefined;
    const rawLimit = Number(req.nextUrl.searchParams.get("limit") || "6");
    const limit = Number.isFinite(rawLimit) ? Math.min(Math.max(rawLimit, 1), 24) : 6;

    const hasAuthCookie = req.cookies
      .getAll()
      .some((cookie) => cookie.name.startsWith("sb-") && cookie.name.includes("auth-token"));

    let userId: string | null = null;
    if (hasAuthCookie) {
      const supabase = await createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      userId = user?.id ?? null;
    }

    const result = await getCatalogRecommendations({
      userId,
      baseProductId,
      gender,
      category,
      occasion,
      budgetMax,
      limit,
    });

    const cacheHeader = userId
      ? "private, no-store, max-age=0"
      : "public, s-maxage=60, stale-while-revalidate=300";

    return NextResponse.json(result, {
      headers: {
        "Cache-Control": cacheHeader,
      },
    });
  } catch (err) {
    console.error("Recommendations API error:", err);
    return NextResponse.json(
      { error: "Failed to load recommendations" },
      { status: 500 }
    );
  }
}
