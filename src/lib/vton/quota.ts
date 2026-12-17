import { Redis } from "@upstash/redis";
import type { SupabaseClient } from "@supabase/supabase-js";
import { VTON_LIMITS } from "@/lib/constants";
import { getSignedPrivateImageUrl, isCloudinaryConfigured } from "@/lib/cloudinary";

export interface StoredTryOnJobRecord {
  id: string;
  user_id: string;
  product_id: string | null;
  product_slug?: string | null;
  product_title?: string | null;
  garment_image_url?: string | null;
  input_image_url: string;
  input_public_id?: string | null;
  result_image_url: string | null;
  result_public_id?: string | null;
  provider_name: string | null;
  provider_job_id: string | null;
  status: "pending" | "processing" | "completed" | "failed";
  error_message: string | null;
  generation_params?: Record<string, unknown>;
  created_at: string;
  completed_at?: string | null;
}

export interface DailyVtonQuotaSnapshot {
  dailyLimit: number;
  usedToday: number;
  remainingToday: number;
  tier: "free" | "pro";
  resetAt: string;
}

let cachedRedis: Redis | null | undefined;

function cleanEnv(value?: string): string | undefined {
  const cleaned = value?.trim().replace(/^["']|["']$/g, "").trim();
  return cleaned || undefined;
}

function getRedisClient(): Redis | null {
  if (cachedRedis !== undefined) return cachedRedis;
  const url = cleanEnv(process.env.UPSTASH_REDIS_REST_URL);
  const token = cleanEnv(process.env.UPSTASH_REDIS_REST_TOKEN);
  if (!url || !token || url.includes("placeholder") || token.includes("placeholder")) {
    cachedRedis = null;
    return null;
  }
  cachedRedis = new Redis({ url, token });
  return cachedRedis;
}

function getTodayUtcWindow(): { dateKey: string; startIso: string; resetAt: string } {
  const now = new Date();
  const start = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 0, 0, 0, 0)
  );
  const reset = new Date(start.getTime() + 24 * 60 * 60 * 1000);
  const dateKey = start.toISOString().slice(0, 10);
  return {
    dateKey,
    startIso: start.toISOString(),
    resetAt: reset.toISOString(),
  };
}

export async function getUserDailyVtonQuota(
  supabase: SupabaseClient,
  userId: string
): Promise<DailyVtonQuotaSnapshot> {
  const { dateKey, startIso, resetAt } = getTodayUtcWindow();

  let tier: "free" | "pro" = "free";
  let dbCompletedCount = 0;

  try {
    const [{ data: profile }, { count: completedCount }, { count: usageTableCount }] =
      await Promise.all([
        supabase.from("profiles").select("tier").eq("id", userId).single(),
        supabase
          .from("try_on_jobs")
          .select("*", { count: "exact", head: true })
          .eq("user_id", userId)
          .eq("status", "completed")
          .gte("created_at", startIso),
        supabase
          .from("vton_usage")
          .select("*", { count: "exact", head: true })
          .eq("user_id", userId)
          .gte("created_at", startIso),
      ]);

    if (profile?.tier === "pro") {
      tier = "pro";
    }
    dbCompletedCount = Math.max(completedCount ?? 0, usageTableCount ?? 0);
  } catch {
    // Graceful fallback when Supabase tables are not migrated yet
  }

  let redisCount = 0;
  const redis = getRedisClient();
  if (redis) {
    try {
      const raw = await redis.get<number>(`stitchfits:vton:quota:${userId}:${dateKey}`);
      if (typeof raw === "number" && Number.isFinite(raw)) {
        redisCount = raw;
      }
    } catch {
      // Ignore transient Redis read failures
    }
  }

  const dailyLimit = tier === "pro" ? VTON_LIMITS.PRO : VTON_LIMITS.FREE;
  const usedToday = Math.max(dbCompletedCount, redisCount);
  const remainingToday = Math.max(0, dailyLimit - usedToday);

  return {
    dailyLimit,
    usedToday,
    remainingToday,
    tier,
    resetAt,
  };
}

/**
 * Records a successful try-on generation toward the user's daily 20/day allowance.
 * Must NEVER be called for failed, blocked, timed-out, or quota-rejected requests.
 */
export async function incrementDailySuccessfulVtonUsage(userId: string): Promise<void> {
  const { dateKey } = getTodayUtcWindow();
  const redis = getRedisClient();
  if (!redis) return;
  try {
    const key = `stitchfits:vton:quota:${userId}:${dateKey}`;
    const next = await redis.incr(key);
    if (next === 1) {
      await redis.expire(key, 60 * 60 * 36); // 36 hours cover any UTC boundary cleanly
    }
  } catch {
    // Non-blocking
  }
}

export async function acquireTryOnInFlightLock(
  userId: string,
  productKey: string
): Promise<boolean> {
  const redis = getRedisClient();
  if (!redis) return true;
  try {
    const safeProd = productKey.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 64) || "item";
    const res = await redis.set(`stitchfits:vton:inflight:${userId}:${safeProd}`, "1", {
      nx: true,
      ex: 110,
    });
    return res === "OK";
  } catch {
    return true;
  }
}

export async function releaseTryOnInFlightLock(
  userId: string,
  productKey: string
): Promise<void> {
  const redis = getRedisClient();
  if (!redis) return;
  try {
    const safeProd = productKey.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 64) || "item";
    await redis.del(`stitchfits:vton:inflight:${userId}:${safeProd}`);
  } catch {
    // Ignore
  }
}

export async function saveTryOnJobToCache(job: StoredTryOnJobRecord): Promise<void> {
  const redis = getRedisClient();
  if (!redis) return;
  try {
    const jobKey = `stitchfits:vton:job:${job.user_id}:${job.id}`;
    const histKey = `stitchfits:vton:history:${job.user_id}`;
    await redis.set(jobKey, JSON.stringify(job), { ex: 60 * 60 * 24 * 7 });
    const existing = (await redis.get<StoredTryOnJobRecord[]>(histKey)) || [];
    const updated = [
      job,
      ...existing.filter((item) => item.id !== job.id),
    ].slice(0, 20);
    await redis.set(histKey, JSON.stringify(updated), { ex: 60 * 60 * 24 * 7 });
  } catch {
    // Non-blocking
  }
}

export async function getTryOnJobFromCache(
  userId: string,
  jobId: string
): Promise<StoredTryOnJobRecord | null> {
  const redis = getRedisClient();
  if (!redis) return null;
  try {
    const raw = await redis.get<StoredTryOnJobRecord | string>(
      `stitchfits:vton:job:${userId}:${jobId}`
    );
    if (!raw) return null;
    return typeof raw === "string"
      ? (JSON.parse(raw) as StoredTryOnJobRecord)
      : raw;
  } catch {
    return null;
  }
}

export async function deleteTryOnJobFromCache(
  userId: string,
  jobId: string
): Promise<void> {
  const redis = getRedisClient();
  if (!redis) return;
  try {
    await redis.del(`stitchfits:vton:job:${userId}:${jobId}`);
    const histKey = `stitchfits:vton:history:${userId}`;
    const existing = (await redis.get<StoredTryOnJobRecord[]>(histKey)) || [];
    const filtered = existing.filter((item) => item.id !== jobId);
    await redis.set(histKey, JSON.stringify(filtered), { ex: 60 * 60 * 24 * 7 });
  } catch {
    // Non-blocking
  }
}

function signStoredResultUrl(job: StoredTryOnJobRecord): StoredTryOnJobRecord {
  if (job.status === "completed" && job.result_public_id && isCloudinaryConfigured()) {
    try {
      return {
        ...job,
        result_image_url: getSignedPrivateImageUrl(job.result_public_id, 3600),
      };
    } catch {
      return job;
    }
  }
  return job;
}

export async function listUserTryOnHistory(
  supabase: SupabaseClient,
  userId: string,
  limit = 10
): Promise<StoredTryOnJobRecord[]> {
  let dbRows: StoredTryOnJobRecord[] = [];
  try {
    const { data, error } = await supabase
      .from("try_on_jobs")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(limit);
    if (!error && Array.isArray(data)) {
      dbRows = data as StoredTryOnJobRecord[];
    }
  } catch {
    // Fall back to Redis cache history
  }

  let cacheRows: StoredTryOnJobRecord[] = [];
  const redis = getRedisClient();
  if (redis) {
    try {
      const raw = await redis.get<StoredTryOnJobRecord[]>(
        `stitchfits:vton:history:${userId}`
      );
      if (Array.isArray(raw)) {
        cacheRows = raw;
      }
    } catch {
      // Ignore
    }
  }

  const merged = new Map<string, StoredTryOnJobRecord>();
  for (const row of [...dbRows, ...cacheRows]) {
    if (!merged.has(row.id)) {
      merged.set(row.id, signStoredResultUrl(row));
    }
  }

  return Array.from(merged.values())
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
    .slice(0, limit);
}
