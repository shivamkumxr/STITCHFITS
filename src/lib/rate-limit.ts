import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";
import { NextResponse, type NextRequest } from "next/server";
import { cleanEnv } from "@/lib/utils";

export interface RateLimitResult {
  success: boolean;
  remaining: number;
  reset: number;
  reason?: "rate_limited" | "unconfigured" | "backend_error";
}

const cachedLimiterKeys = new Map<string, Ratelimit>();

const ACTION_RATE_WINDOWS: Record<string, { requests: number; window: `${number} s` }> = {
  try_on: { requests: 10, window: "60 s" },
  ai_agent: { requests: 15, window: "60 s" },
  stylist: { requests: 15, window: "60 s" },
  assistant: { requests: 20, window: "60 s" },
  ai_search: { requests: 20, window: "60 s" },
  media_upload: { requests: 20, window: "60 s" },
  admin_tags: { requests: 20, window: "60 s" },
  auth: { requests: 10, window: "60 s" },
  events: { requests: 60, window: "60 s" },
};

function isProductionEnv(): boolean {
  return process.env.NODE_ENV === "production";
}

function getRateLimiter(actionKey: string): Ratelimit | null {
  const url = cleanEnv(process.env.UPSTASH_REDIS_REST_URL) || undefined;
  const token = cleanEnv(process.env.UPSTASH_REDIS_REST_TOKEN) || undefined;

  if (
    !url ||
    !token ||
    url.toLowerCase().includes("placeholder") ||
    token.toLowerCase().includes("placeholder")
  ) {
    return null;
  }

  const policy = ACTION_RATE_WINDOWS[actionKey] || { requests: 15, window: "60 s" };
  const cacheKey = `${url}|${token}|${actionKey}|${policy.requests}|${policy.window}`;
  const existing = cachedLimiterKeys.get(cacheKey);
  if (existing) {
    return existing;
  }

  const redis = new Redis({ url, token });
  const limiter = new Ratelimit({
    redis,
    limiter: Ratelimit.slidingWindow(policy.requests, policy.window),
    analytics: true,
    prefix: `stitchfits_ratelimit_${actionKey}`,
  });

  cachedLimiterKeys.set(cacheKey, limiter);
  return limiter;
}

export function getClientIp(req: NextRequest): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = req.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  return "127.0.0.1";
}

export async function checkAiRateLimit(
  req: NextRequest,
  actionKey = "ai"
): Promise<RateLimitResult> {
  const limiter = getRateLimiter(actionKey);
  const isProd = isProductionEnv();

  if (!limiter) {
    if (isProd) {
      console.error(
        `[rate-limit] Upstash Redis credentials missing in production for action "${actionKey}". Failing closed.`
      );
      return {
        success: false,
        remaining: 0,
        reset: Date.now() + 60_000,
        reason: "unconfigured",
      };
    }

    return {
      success: true,
      remaining: 15,
      reset: 0,
      reason: "unconfigured",
    };
  }

  const clientIp = getClientIp(req);
  const identifier = `${actionKey}:${clientIp}`;

  try {
    const result = await limiter.limit(identifier);
    if (!result.success) {
      return {
        success: false,
        remaining: result.remaining,
        reset: result.reset,
        reason: "rate_limited",
      };
    }

    return {
      success: true,
      remaining: result.remaining,
      reset: result.reset,
    };
  } catch (err) {
    if (isProd) {
      console.error(
        `[rate-limit] Upstash rate limit check failed in production for "${actionKey}". Failing closed:`,
        err
      );
      return {
        success: false,
        remaining: 0,
        reset: Date.now() + 60_000,
        reason: "backend_error",
      };
    }

    console.warn("Upstash rate limit check failed in non-production, allowing fallback:", err);
    return {
      success: true,
      remaining: 15,
      reset: 0,
      reason: "backend_error",
    };
  }
}

const MAX_AUTH_FALLBACK_KEYS = 5_000;
const AUTH_FALLBACK_WINDOW_MS = 60_000;
const AUTH_FALLBACK_LIMIT = 10;
const authFallbackBuckets = new Map<string, number[]>();

function checkInMemoryAuthFallback(key: string): RateLimitResult {
  const now = Date.now();
  const windowStart = now - AUTH_FALLBACK_WINDOW_MS;

  if (authFallbackBuckets.size > MAX_AUTH_FALLBACK_KEYS) {
    for (const [k, timestamps] of authFallbackBuckets.entries()) {
      const fresh = timestamps.filter((t) => t > windowStart);
      if (fresh.length === 0) authFallbackBuckets.delete(k);
      else authFallbackBuckets.set(k, fresh);
    }
    if (authFallbackBuckets.size > MAX_AUTH_FALLBACK_KEYS) {
      const oldestKey = authFallbackBuckets.keys().next().value;
      if (oldestKey) authFallbackBuckets.delete(oldestKey);
    }
  }

  const hits = (authFallbackBuckets.get(key) || []).filter((t) => t > windowStart);
  if (hits.length >= AUTH_FALLBACK_LIMIT) {
    const oldest = hits[0] ?? now;
    authFallbackBuckets.set(key, hits);
    return {
      success: false,
      remaining: 0,
      reset: oldest + AUTH_FALLBACK_WINDOW_MS,
      reason: "rate_limited",
    };
  }

  hits.push(now);
  authFallbackBuckets.set(key, hits);
  return {
    success: true,
    remaining: Math.max(0, AUTH_FALLBACK_LIMIT - hits.length),
    reset: now + AUTH_FALLBACK_WINDOW_MS,
  };
}

export async function checkAuthRateLimitByIp(
  ipAddress: string,
  actionKey = "auth"
): Promise<RateLimitResult> {
  const safeIp = ipAddress.trim().slice(0, 80) || "unknown";
  const bucketKey = `${actionKey}:${safeIp}`;
  const isProd = isProductionEnv();
  const limiter = getRateLimiter(actionKey);

  if (!limiter) {
    if (isProd) {
      console.warn(
        `[rate-limit] Upstash Redis unconfigured in production for "${actionKey}"; enforcing bounded in-memory fallback.`
      );
      return checkInMemoryAuthFallback(bucketKey);
    }
    return {
      success: true,
      remaining: AUTH_FALLBACK_LIMIT,
      reset: 0,
      reason: "unconfigured",
    };
  }

  try {
    const result = await limiter.limit(bucketKey);
    if (!result.success) {
      return {
        success: false,
        remaining: result.remaining,
        reset: result.reset,
        reason: "rate_limited",
      };
    }
    return {
      success: true,
      remaining: result.remaining,
      reset: result.reset,
    };
  } catch (err) {
    if (isProd) {
      console.warn(
        `[rate-limit] Upstash Redis unavailable in production for "${actionKey}"; enforcing bounded in-memory fallback:`,
        err instanceof Error ? err.message : "unknown"
      );
      return checkInMemoryAuthFallback(bucketKey);
    }
    return {
      success: true,
      remaining: AUTH_FALLBACK_LIMIT,
      reset: 0,
      reason: "backend_error",
    };
  }
}

export function createRateLimitErrorResponse(
  rateLimit: RateLimitResult,
  rateLimitedMessage = "Too many requests. Please wait a moment before retrying."
): NextResponse {
  const isUnavailable =
    rateLimit.reason === "unconfigured" || rateLimit.reason === "backend_error";
  const retryAfterSeconds =
    rateLimit.reset > Date.now()
      ? Math.max(1, Math.ceil((rateLimit.reset - Date.now()) / 1000))
      : 60;

  return NextResponse.json(
    {
      error: isUnavailable
        ? "Service temporarily unavailable while rate limiting is offline."
        : rateLimitedMessage,
    },
    {
      status: isUnavailable ? 503 : 429,
      headers: {
        "Retry-After": String(retryAfterSeconds),
        "X-RateLimit-Remaining": String(Math.max(0, rateLimit.remaining)),
      },
    }
  );
}
