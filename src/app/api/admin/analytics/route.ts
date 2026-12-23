import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/auth/require-admin";
import { getAdminVtonAggregateCounts } from "@/lib/admin/vton-metrics";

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
      vtonCounts,
      { count: aiRequests7d },
      { data: categoryRows },
    ] = await Promise.all([
      guard.supabase.from("products").select("*", { count: "exact", head: true }),
      guard.supabase
        .from("products")
        .select("*", { count: "exact", head: true })
        .eq("is_available", true)
        .eq("is_active", true),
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
      // Aggregate-only HEAD counts after explicit requireAdminApi() check (no row data or PII).
      getAdminVtonAggregateCounts(),
      guard.supabase
        .from("ai_usage_logs")
        .select("*", { count: "exact", head: true })
        .gte("created_at", sevenDaysAgo),
      guard.supabase
        .from("products")
        .select("category")
        .eq("is_available", true)
        .eq("is_active", true),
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
      vtonTotal: vtonCounts.vtonTotal,
      vtonCompleted: vtonCounts.vtonCompleted,
      vtonMetricsAvailable: vtonCounts.metricsAvailable,
      aiRequests7d: aiRequests7d ?? 0,
      categoryCounts,
    });
  } catch (err) {
    console.error("[admin/analytics] GET error:", err instanceof Error ? err.message : "unknown");
    return NextResponse.json({ error: "Failed to load analytics" }, { status: 500 });
  }
}
