import { describe, it, expect, vi, beforeEach } from "vitest";

const store = new Map<string, unknown>();

vi.mock("@upstash/redis", () => {
  class MockRedis {
    async get<T>(key: string): Promise<T | null> {
      return (store.get(key) as T) ?? null;
    }
    async set(key: string, value: unknown): Promise<string> {
      store.set(key, value);
      return "OK";
    }
    async incr(key: string): Promise<number> {
      const current = Number(store.get(key) ?? 1);
      const next = current + 1;
      store.set(key, next);
      return next;
    }
  }
  return { Redis: MockRedis };
});

import {
  getCachedPublicJson,
  setCachedPublicJson,
  invalidateCatalogCache,
} from "@/lib/cache";

describe("Upstash Redis versioned catalog cache", () => {
  beforeEach(() => {
    store.clear();
    process.env.UPSTASH_REDIS_REST_URL = "https://example-redis.upstash.io";
    process.env.UPSTASH_REDIS_REST_TOKEN = "valid-token-123";
  });

  it("stores and retrieves public JSON payloads and invalidates on version bump", async () => {
    await setCachedPublicJson("products:all", { total: 18 }, 120);
    const hit = await getCachedPublicJson<{ total: number }>("products:all");
    expect(hit).toEqual({ total: 18 });

    const nextVer = await invalidateCatalogCache();
    expect(nextVer).toBeGreaterThan(1);

    const missAfterInvalidation = await getCachedPublicJson<{ total: number }>("products:all");
    expect(missAfterInvalidation).toBeNull();
  });
});
