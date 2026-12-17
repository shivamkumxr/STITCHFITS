import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";
import { NextResponse, type NextRequest } from "next/server";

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
};

function isProductionEnv(): boolean {
  return process.env.NODE_ENV === "production";
}

function cleanEnv(value?: string): string | undefined {
  const cleaned = value?.trim().replace(/^["']|["']$/g, "").trim();
  return cleaned || undefined;
}

function getRateLimiter(actionKey: string): Ratelimit | null {
  const url = cleanEnv(process.env.UPSTASH_REDIS_REST_URL);
  const token = cleanEnv(process.env.UPSTASH_REDIS_REST_TOKEN);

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
