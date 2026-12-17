import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/auth/require-admin";

export const dynamic = "force-dynamic";

export async function GET() {
  const guard = await requireAdminApi();
  if (!guard.ok) return guard.response;

  try {
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();

    const [
      { count: totalProducts },
      { count: activeProducts },
      { count: views7d },
      { count: affiliateClicks7d },
      { count: vtonTotal },
      { count: vtonCompleted },
      { count: aiRequests7d },
      { data: categoryRows },
    ] = await Promise.all([
      guard.supabase.from("products").select("*", { count: "exact", head: true }),
      guard.supabase
        .from("products")
        .select("*", { count: "exact", head: true })
        .eq("is_available", true),
      guard.supabase
        .from("product_events")
        .select("*", { count: "exact", head: true })
        .eq("event_type", "view")
        .gte("created_at", sevenDaysAgo),
      guard.supabase
        .from("product_events")
        .select("*", { count: "exact", head: true })
        .eq("event_type", "affiliate_click")
        .gte("created_at", sevenDaysAgo),
      guard.supabase.from("try_on_jobs").select("*", { count: "exact", head: true }),
      guard.supabase
        .from("try_on_jobs")
        .select("*", { count: "exact", head: true })
        .eq("status", "completed"),
      guard.supabase
        .from("ai_usage_logs")
        .select("*", { count: "exact", head: true })
        .gte("created_at", sevenDaysAgo),
      guard.supabase.from("products").select("category").eq("is_available", true),
    ]);

    const categoryCounts: Record<string, number> = {};
    for (const row of categoryRows || []) {
      const cat = String(row.category || "Uncategorized");
      categoryCounts[cat] = (categoryCounts[cat] || 0) + 1;
    }

    return NextResponse.json({
      totalProducts: totalProducts ?? 0,
      activeProducts: activeProducts ?? 0,
      views7d: views7d ?? 0,
      affiliateClicks7d: affiliateClicks7d ?? 0,
      vtonTotal: vtonTotal ?? 0,
      vtonCompleted: vtonCompleted ?? 0,
      aiRequests7d: aiRequests7d ?? 0,
      categoryCounts,
    });
  } catch (err) {
    console.error("Admin analytics GET error:", err);
    return NextResponse.json({ error: "Failed to load analytics" }, { status: 500 });
  }
}
