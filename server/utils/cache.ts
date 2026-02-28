import { getRedisClient } from "../db/redis";
import { log } from "../observability/logger";

interface CacheOptions {
  ttl?: number;
  keyPrefix?: string;
}

const DEFAULT_TTL = 5 * 60 * 1000;
const DEFAULT_KEY_PREFIX = "cache";

function generateKey(key: string, prefix: string = DEFAULT_KEY_PREFIX): string {
  return `${prefix}:${key}`;
}

export async function getCache<T>(
  key: string,
  options?: CacheOptions,
): Promise<T | null> {
  try {
    const redis = await getRedisClient();
    const cacheKey = generateKey(key, options?.keyPrefix);
    const value = await redis.get(cacheKey);

    if (!value) {
      return null;
    }

    return JSON.parse(value) as T;
  } catch (error) {
    log("warn", "cache_get_error", { key, error: (error as Error).message });
    return null;
  }
}

export async function setCache<T>(
  key: string,
  value: T,
  options?: CacheOptions,
): Promise<void> {
  try {
    const redis = await getRedisClient();
    const cacheKey = generateKey(key, options?.keyPrefix);
    const ttl = options?.ttl || DEFAULT_TTL;

    await redis.setEx(cacheKey, Math.ceil(ttl / 1000), JSON.stringify(value));
  } catch (error) {
    log("warn", "cache_set_error", { key, error: (error as Error).message });
  }
}

export async function deleteCache(
  key: string,
  options?: CacheOptions,
): Promise<void> {
  try {
    const redis = await getRedisClient();
    const cacheKey = generateKey(key, options?.keyPrefix);
    await redis.del(cacheKey);
  } catch (error) {
    log("warn", "cache_delete_error", { key, error: (error as Error).message });
  }
}

export async function deleteCachePattern(
  pattern: string,
  options?: CacheOptions,
): Promise<void> {
  try {
    const redis = await getRedisClient();
    const cachePattern = generateKey(pattern, options?.keyPrefix);
    const keys = await redis.keys(cachePattern);

    if (keys.length > 0) {
      await redis.del(keys);
    }
  } catch (error) {
    log("warn", "cache_delete_pattern_error", {
      pattern,
      error: (error as Error).message,
    });
  }
}

export async function clearAllCache(options?: CacheOptions): Promise<void> {
  try {
    const redis = await getRedisClient();
    const prefix = options?.keyPrefix || DEFAULT_KEY_PREFIX;
    const keys = await redis.keys(`${prefix}:*`);

    if (keys.length > 0) {
      await redis.del(keys);
    }
  } catch (error) {
    log("warn", "cache_clear_error", { error: (error as Error).message });
  }
}

export async function cacheWrapper<T>(
  key: string,
  fn: () => Promise<T>,
  options?: CacheOptions,
): Promise<T> {
  const cached = await getCache<T>(key, options);
  if (cached !== null) {
    return cached;
  }

  const value = await fn();
  await setCache(key, value, options);
  return value;
}

export function createCacheKey(...parts: string[]): string {
  return parts.join(":");
}
