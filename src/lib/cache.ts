import { Redis } from "@upstash/redis";
import { cleanEnv } from "@/lib/utils";

let cachedRedisKey: string | null = null;
let redisInstance: Redis | null = null;
let cachedCatalogVersion: { value: number; expiresAt: number } | null = null;

const CATALOG_VERSION_KEY = "stitchfits:catalog:version";
const VERSION_MEMORY_TTL_MS = 10_000;

export const CACHE_TTLS = {
  PRODUCT_LIST_SECONDS: 120,
  PRODUCT_DETAIL_SECONDS: 180,
  CURATED_LOOKS_SECONDS: 300,
  RECOMMENDATIONS_SECONDS: 180,
} as const;

export function getRedisClient(): Redis | null {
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

  const key = `${url}|${token}`;
  if (!redisInstance || cachedRedisKey !== key) {
    redisInstance = new Redis({ url, token });
    cachedRedisKey = key;
  }

  return redisInstance;
}

export async function getCatalogCacheVersion(): Promise<number> {
  if (cachedCatalogVersion && Date.now() < cachedCatalogVersion.expiresAt) {
    return cachedCatalogVersion.value;
  }

  const redis = getRedisClient();
  if (!redis) return 1;

  try {
    const version = await redis.get<number>(CATALOG_VERSION_KEY);
    const resolved = typeof version === "number" && version > 0 ? version : 1;
    cachedCatalogVersion = {
      value: resolved,
      expiresAt: Date.now() + VERSION_MEMORY_TTL_MS,
    };
    return resolved;
  } catch {
    return cachedCatalogVersion?.value ?? 1;
  }
}

/**
 * Atomically bumps catalog cache version so stale product/look/recommendation
 * caches are invalidated immediately on admin product mutations.
 */
export async function invalidateCatalogCache(): Promise<number> {
  const redis = getRedisClient();
  if (!redis) {
    cachedCatalogVersion = { value: 1, expiresAt: Date.now() + VERSION_MEMORY_TTL_MS };
    return 1;
  }

  try {
    const nextVersion = await redis.incr(CATALOG_VERSION_KEY);
    cachedCatalogVersion = {
      value: nextVersion,
      expiresAt: Date.now() + VERSION_MEMORY_TTL_MS,
    };
    return nextVersion;
  } catch (err) {
    console.warn("[cache] Failed to invalidate catalog cache:", err);
    cachedCatalogVersion = null;
    return 1;
  }
}

/**
 * Reads a public, non-user-specific JSON payload from Upstash Redis.
 */
export async function getCachedPublicJson<T>(key: string): Promise<T | null> {
  const redis = getRedisClient();
  if (!redis) return null;

  try {
    const version = await getCatalogCacheVersion();
    const versionedKey = `stitchfits:v${version}:${key}`;
    const cached = await redis.get<T>(versionedKey);
    return cached ?? null;
  } catch (err) {
    console.warn("[cache] Redis get failed:", err);
    return null;
  }
}

/**
 * Writes a public, non-user-specific JSON payload to Upstash Redis with TTL.
 */
export async function setCachedPublicJson<T>(
  key: string,
  value: T,
  ttlSeconds: number
): Promise<void> {
  const redis = getRedisClient();
  if (!redis) return;

  try {
    const version = await getCatalogCacheVersion();
    const versionedKey = `stitchfits:v${version}:${key}`;
    await redis.set(versionedKey, value, { ex: ttlSeconds });
  } catch (err) {
    console.warn("[cache] Redis set failed:", err);
  }
}
