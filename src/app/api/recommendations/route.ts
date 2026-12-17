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

    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    const result = await getCatalogRecommendations({
      userId: user?.id ?? null,
      baseProductId,
      gender,
      category,
      occasion,
      budgetMax,
      limit,
    });

    return NextResponse.json(result);
  } catch (err) {
    console.error("Recommendations API error:", err);
    return NextResponse.json(
      { error: "Failed to load recommendations" },
      { status: 500 }
    );
  }
}
