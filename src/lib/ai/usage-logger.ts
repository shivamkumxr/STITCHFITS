import { createAdminClient } from "@/lib/supabase/admin";

export async function logAiUsage(params: {
  userId?: string | null;
  endpoint: string;
  model: string;
  status: "success" | "fallback" | "error" | "rate_limited";
  latencyMs?: number;
}): Promise<void> {
  try {
    const admin = createAdminClient();
    await admin.from("ai_usage_logs").insert({
      user_id: params.userId ?? null,
      endpoint: params.endpoint,
      model: params.model,
      status: params.status,
      latency_ms: params.latencyMs ?? null,
    });
  } catch {
    // Telemetry is best-effort and must never fail user requests
  }
}
