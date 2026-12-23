import { redirect } from "next/navigation";
import { Eye, MousePointerClick, Shirt, Sparkles, Camera } from "lucide-react";
import { formatPrice } from "@/lib/utils";
import { createClient } from "@/lib/supabase/server";
import { queryCatalogProducts } from "@/lib/catalog/repository";
import { getAdminVtonAggregateCounts } from "@/lib/admin/vton-metrics";

export const dynamic = "force-dynamic";

async function loadAdminDashboardMetrics() {
  const supabase = await createClient();
  // Defense-in-depth: re-verify admin role inside the page before fetching
  // site-wide aggregate VTON counts (layouts and pages render concurrently).
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    redirect("/login?next=/admin");
  }
  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();
  if (!profile || profile.role !== "admin") {
    redirect("/");
  }

  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();

  return Promise.all([
    queryCatalogProducts({ includeUnavailable: true, limit: 50 }),
    supabase
      .from("product_events")
      .select("*", { count: "exact", head: true })
      .eq("event_type", "view")
      .gte("created_at", sevenDaysAgo),
    supabase
      .from("product_events")
      .select("*", { count: "exact", head: true })
      .eq("event_type", "affiliate_click")
      .gte("created_at", sevenDaysAgo),
    getAdminVtonAggregateCounts(),
    supabase
      .from("ai_usage_logs")
      .select("*", { count: "exact", head: true })
      .gte("created_at", sevenDaysAgo),
  ]);
}

export default async function AdminDashboardPage() {
  const [
    catalogResult,
    { count: views7d },
    { count: affiliateClicks7d },
    vtonCounts,
    { count: aiRequests7d },
  ] = await loadAdminDashboardMetrics();

  const products = catalogResult.products;
  const activeCount = products.filter((p) => p.is_available && p.is_active !== false).length;
  const viewsCount = views7d ?? 0;
  const clicksCount = affiliateClicks7d ?? 0;
  const ctr = viewsCount > 0 ? `${((clicksCount / viewsCount) * 100).toFixed(1)}% CTR` : "0.0% CTR";
  const vtonTotalCount = vtonCounts.vtonTotal;
  const vtonCompletedCount = vtonCounts.vtonCompleted;
  const vtonRate = !vtonCounts.metricsAvailable
    ? "Metrics unavailable"
    : vtonTotalCount > 0
      ? `${Math.round((vtonCompletedCount / vtonTotalCount) * 100)}% completed`
      : "No jobs yet";

  const metrics = [
    {
      title: "Catalog Silhouettes",
      value: String(catalogResult.total),
      icon: Shirt,
      change: `${activeCount} active (${catalogResult.source})`,
    },
    {
      title: "Catalog Views (7d)",
      value: viewsCount.toLocaleString("en-IN"),
      icon: Eye,
      change: "From product_events",
    },
    {
      title: "Affiliate Clicks (7d)",
      value: clicksCount.toLocaleString("en-IN"),
      icon: MousePointerClick,
      change: ctr,
    },
    {
      title: "Try-On Jobs",
      value: vtonTotalCount.toLocaleString("en-IN"),
      icon: Camera,
      change: vtonRate,
    },
    {
      title: "AI Requests (7d)",
      value: (aiRequests7d ?? 0).toLocaleString("en-IN"),
      icon: Sparkles,
      change: "Groq & LangGraph",
    },
  ];

  // Category inventory breakdown
  const categoryStats = new Map<string, { count: number; stock: number }>();
  for (const p of products) {
    const cat = p.category || "Uncategorized";
    const prev = categoryStats.get(cat) || { count: 0, stock: 0 };
    categoryStats.set(cat, {
      count: prev.count + 1,
      stock: prev.stock + (p.stock || 0),
    });
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-medium text-[#141414] tracking-tight">
          Overview Dashboard
        </h1>
        <p className="text-xs text-[#736D66] mt-1">
          Live catalog inventory, Supabase event telemetry, Virtual Try-On jobs, and AI usage metrics.
        </p>
      </div>

      {/* Metrics Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {metrics.map((metric) => {
          const Icon = metric.icon;
          return (
            <div
              key={metric.title}
              className="bg-white border border-[#E8E4DD] rounded-xl p-5"
            >
              <div className="flex items-center justify-between text-[#736D66]">
                <span className="text-[11px] font-medium uppercase tracking-wider">
                  {metric.title}
                </span>
                <Icon className="w-4 h-4 text-[#141414]" />
              </div>
              <p className="text-2xl font-semibold text-[#141414] mt-3 font-mono">
                {metric.value}
              </p>
              <span className="text-[11px] text-[#444C3D] font-medium mt-1 block">
                {metric.change}
              </span>
            </div>
          );
        })}
      </div>

      {/* Category Inventory Summary */}
      <div className="bg-white border border-[#E8E4DD] rounded-xl p-6">
        <h2 className="text-sm font-medium text-[#141414] uppercase tracking-wider mb-4">
          Category Breakdown
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-5 gap-3">
          {Array.from(categoryStats.entries()).map(([cat, stats]) => (
            <div
              key={cat}
              className="p-3 rounded-lg bg-[#FAFAF8] border border-[#E8E4DD]"
            >
              <span className="text-xs font-medium text-[#141414] block">{cat}</span>
              <span className="text-[11px] text-[#736D66]">
                {stats.count} items · {stats.stock} units
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Recent Catalog Items */}
      <div className="bg-white border border-[#E8E4DD] rounded-xl p-6">
        <h2 className="text-sm font-medium text-[#141414] uppercase tracking-wider mb-4">
          Catalog Silhouettes
        </h2>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#E8E4DD] text-[#736D66]">
                <th className="pb-3 font-medium">Silhouette</th>
                <th className="pb-3 font-medium">Category</th>
                <th className="pb-3 font-medium">Price</th>
                <th className="pb-3 font-medium">Stock</th>
                <th className="pb-3 font-medium">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E8E4DD]">
              {products.slice(0, 15).map((prod) => (
                <tr key={prod.id} className="text-[#141414]">
                  <td className="py-3 font-medium">{prod.title}</td>
                  <td className="py-3 text-[#736D66]">{prod.category}</td>
                  <td className="py-3 font-medium font-mono">{formatPrice(prod.price)}</td>
                  <td className="py-3">{prod.stock} units</td>
                  <td className="py-3">
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-medium ${
                        prod.is_available
                          ? "bg-[#F4F2EE] text-[#444C3D]"
                          : "bg-red-50 text-red-700"
                      }`}
                    >
                      {prod.is_available ? "Active" : "Inactive"}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
