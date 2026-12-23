import { createAdminClient } from "@/lib/supabase/admin";

export interface VtonAggregateCounts {
  vtonTotal: number;
  vtonCompleted: number;
  metricsAvailable: boolean;
}

/**
 * Returns aggregate Virtual Try-On job counts (HEAD count only — zero row data,
 * zero user IDs, zero image URLs) for ALREADY-VERIFIED admin callers.
 *
 * Callers MUST verify admin role before invoking this function.
 */
export async function getAdminVtonAggregateCounts(): Promise<VtonAggregateCounts> {
  try {
    const adminDb = createAdminClient();
    const [totalRes, completedRes] = await Promise.all([
      adminDb.from("try_on_jobs").select("id", { count: "exact", head: true }),
      adminDb
        .from("try_on_jobs")
        .select("id", { count: "exact", head: true })
        .eq("status", "completed"),
    ]);

    if (totalRes.error || completedRes.error) {
      console.warn("[admin/analytics] VTON aggregate count failed:", {
        totalCode: totalRes.error?.code ?? null,
        completedCode: completedRes.error?.code ?? null,
      });
      return { vtonTotal: 0, vtonCompleted: 0, metricsAvailable: false };
    }

    return {
      vtonTotal: totalRes.count ?? 0,
      vtonCompleted: completedRes.count ?? 0,
      metricsAvailable: true,
    };
  } catch (err) {
    console.warn("[admin/analytics] Service-role aggregate unavailable:", {
      message: err instanceof Error ? err.message : "unknown",
    });
    return { vtonTotal: 0, vtonCompleted: 0, metricsAvailable: false };
  }
}
