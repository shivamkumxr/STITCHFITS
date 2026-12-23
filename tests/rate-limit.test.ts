import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { NextRequest } from "next/server";

const mockLimit = vi.fn();

vi.mock("@upstash/redis", () => {
  class MockRedis {
    constructor(_config: unknown) {}
  }
  return { Redis: MockRedis };
});

vi.mock("@upstash/ratelimit", () => {
  class MockRatelimit {
    static slidingWindow = vi.fn(() => ({}));
    limit = mockLimit;
    constructor(_config: unknown) {}
  }
  return { Ratelimit: MockRatelimit };
});

import {
  checkAiRateLimit,
  checkAuthRateLimitByIp,
  createRateLimitErrorResponse,
} from "@/lib/rate-limit";

function makeReq(ip = "203.0.113.1"): NextRequest {
  return new NextRequest("http://localhost:3000/api/stylist", {
    headers: { "x-forwarded-for": ip },
  });
}

describe("rate-limit", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    process.env = { ...originalEnv };
    mockLimit.mockReset();
  });

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  it("allows gracefully in non-production when Upstash is unconfigured", async () => {
    process.env = {
      ...originalEnv,
      NODE_ENV: "test",
      UPSTASH_REDIS_REST_URL: "",
      UPSTASH_REDIS_REST_TOKEN: "",
    };

    const res = await checkAiRateLimit(makeReq(), "stylist");
    expect(res.success).toBe(true);
    expect(res.reason).toBe("unconfigured");
  });

  it("fails closed (503) in production when Upstash is unconfigured", async () => {
    process.env = {
      ...originalEnv,
      NODE_ENV: "production",
      UPSTASH_REDIS_REST_URL: "",
      UPSTASH_REDIS_REST_TOKEN: "",
    };

    const res = await checkAiRateLimit(makeReq(), "stylist");
    expect(res.success).toBe(false);
    expect(res.reason).toBe("unconfigured");

    const httpRes = createRateLimitErrorResponse(res);
    expect(httpRes.status).toBe(503);
  });

  it("fails closed (503) in production when Redis throws an error", async () => {
    process.env = {
      ...originalEnv,
      NODE_ENV: "production",
      UPSTASH_REDIS_REST_URL: "https://example-redis.upstash.io",
      UPSTASH_REDIS_REST_TOKEN: "valid-token-123",
    };
    mockLimit.mockRejectedValueOnce(new Error("Redis connection timeout"));

    const res = await checkAiRateLimit(makeReq(), "assistant");
    expect(res.success).toBe(false);
    expect(res.reason).toBe("backend_error");

    const httpRes = createRateLimitErrorResponse(res);
    expect(httpRes.status).toBe(503);
  });

  it("returns 429 when Upstash reports limit exceeded", async () => {
    process.env = {
      ...originalEnv,
      NODE_ENV: "production",
      UPSTASH_REDIS_REST_URL: "https://example-redis.upstash.io",
      UPSTASH_REDIS_REST_TOKEN: "valid-token-123",
    };
    mockLimit.mockResolvedValueOnce({
      success: false,
      remaining: 0,
      reset: Date.now() + 30_000,
    });

    const res = await checkAiRateLimit(makeReq(), "stylist");
    expect(res.success).toBe(false);
    expect(res.reason).toBe("rate_limited");

    const httpRes = createRateLimitErrorResponse(res);
    expect(httpRes.status).toBe(429);
    expect(httpRes.headers.get("Retry-After")).toBeTruthy();
  });

  it("enforces bounded in-memory auth fallback in production when Redis is unconfigured", async () => {
    process.env = {
      ...originalEnv,
      NODE_ENV: "production",
      UPSTASH_REDIS_REST_URL: "",
      UPSTASH_REDIS_REST_TOKEN: "",
    };
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const ip = "198.51.100.77";

    for (let i = 0; i < 10; i++) {
      const allowed = await checkAuthRateLimitByIp(ip, "auth");
      expect(allowed.success).toBe(true);
    }
    const blocked = await checkAuthRateLimitByIp(ip, "auth");
    expect(blocked.success).toBe(false);
    expect(blocked.reason).toBe("rate_limited");
    warnSpy.mockRestore();
  });
});
