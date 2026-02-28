import type { Request, Response, NextFunction } from "express";
import { getRedisClient } from "../db/redis";
import { RateLimitError } from "../errors";
import { log } from "../observability/logger";

interface RateLimitConfig {
  windowMs: number;
  max: number;
  keyPrefix?: string;
}

const DEFAULT_CONFIG: RateLimitConfig = {
  windowMs: 60 * 1000,
  max: 100,
  keyPrefix: "rate_limit",
};

function getClientKey(req: Request): string {
  return req.ip || "unknown";
}

function getUserKey(req: Request): string | null {
  const auth = (req as any).auth;
  return auth?.userId || null;
}

export function rateLimit(config: Partial<RateLimitConfig> = {}) {
  const finalConfig = { ...DEFAULT_CONFIG, ...config };

  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const redis = await getRedisClient();
      const clientKey = getClientKey(req);
      const userKey = getUserKey(req);
      const now = Date.now();
      const windowStart = now - finalConfig.windowMs;

      const keys: string[] = [];
      keys.push(`${finalConfig.keyPrefix}:client:${clientKey}`);
      if (userKey) {
        keys.push(`${finalConfig.keyPrefix}:user:${userKey}`);
      }
      keys.push(`${finalConfig.keyPrefix}:endpoint:${req.method}:${req.path}`);

      for (const key of keys) {
        await redis.zRemRangeByScore(key, 0, windowStart);
        const requestCount = await redis.zCard(key);

        if (requestCount >= finalConfig.max) {
          const ttl = Math.ceil(
            (windowStart + finalConfig.windowMs - now) / 1000,
          );
          res.setHeader("X-RateLimit-Limit", finalConfig.max);
          res.setHeader("X-RateLimit-Remaining", 0);
          res.setHeader(
            "X-RateLimit-Reset",
            Math.ceil((windowStart + finalConfig.windowMs) / 1000),
          );
          res.setHeader("Retry-After", ttl);

          log("warn", "rate_limit_exceeded", {
            key,
            clientKey,
            userKey,
            endpoint: `${req.method} ${req.path}`,
          });

          throw new RateLimitError(
            `Too many requests, try again in ${ttl} seconds`,
          );
        }

        await redis.zAdd(key, { score: now, value: now.toString() });
        await redis.expire(key, Math.ceil(finalConfig.windowMs / 1000));

        const remaining = finalConfig.max - requestCount - 1;
        res.setHeader("X-RateLimit-Limit", finalConfig.max);
        res.setHeader("X-RateLimit-Remaining", Math.max(0, remaining));
      }

      next();
    } catch (error) {
      if (error instanceof RateLimitError) {
        next(error);
      } else {
        log("warn", "rate_limit_redis_error", {
          error: (error as Error).message,
        });
        next();
      }
    }
  };
}

export function strictRateLimit(
  max: number = 10,
  windowMs: number = 60 * 1000,
) {
  return rateLimit({ max, windowMs });
}

export function moderateRateLimit(
  max: number = 100,
  windowMs: number = 60 * 1000,
) {
  return rateLimit({ max, windowMs });
}

export function looseRateLimit(
  max: number = 1000,
  windowMs: number = 60 * 1000,
) {
  return rateLimit({ max, windowMs });
}
