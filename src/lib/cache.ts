import { Redis } from "@upstash/redis";

let cachedRedisKey: string | null = null;
let redisInstance: Redis | null = null;

const CATALOG_VERSION_KEY = "stitchfits:catalog:version";

export const CACHE_TTLS = {
  PRODUCT_LIST_SECONDS: 120,
  PRODUCT_DETAIL_SECONDS: 180,
  CURATED_LOOKS_SECONDS: 300,
  RECOMMENDATIONS_SECONDS: 180,
} as const;

function cleanEnv(value?: string): string | undefined {
  const cleaned = value?.trim().replace(/^["']|["']$/g, "").trim();
  return cleaned || undefined;
}

export function getRedisClient(): Redis | null {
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

  const key = `${url}|${token}`;
  if (!redisInstance || cachedRedisKey !== key) {
    redisInstance = new Redis({ url, token });
    cachedRedisKey = key;
  }

  return redisInstance;
}

export async function getCatalogCacheVersion(): Promise<number> {
  const redis = getRedisClient();
  if (!redis) return 1;

  try {
    const version = await redis.get<number>(CATALOG_VERSION_KEY);
    return typeof version === "number" && version > 0 ? version : 1;
  } catch {
    return 1;
  }
}

/**
 * Atomically bumps catalog cache version so stale product/look/recommendation
 * caches are invalidated immediately on admin product mutations.
 */
export async function invalidateCatalogCache(): Promise<number> {
  const redis = getRedisClient();
  if (!redis) return 1;

  try {
    const nextVersion = await redis.incr(CATALOG_VERSION_KEY);
    return nextVersion;
  } catch (err) {
    console.warn("[cache] Failed to invalidate catalog cache:", err);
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
