import { getRedisClient } from "../../db/redis";
import {
  CacheKeyOptions,
  CacheConfig,
  CacheStats,
  CacheItem,
  GraphQueryCacheOptions,
  PerformanceMetrics,
} from "./types";
import { log } from "../../observability/logger";
import crypto from "crypto";

class CacheService {
  private cacheStats: CacheStats;
  private cacheHits: number;
  private cacheMisses: number;

  constructor() {
    this.cacheStats = {
      totalItems: 0,
      hitCount: 0,
      missCount: 0,
      hitRate: 0,
      memoryUsage: 0,
      evictedCount: 0,
      expiredCount: 0,
      byType: {},
      lastUpdated: new Date(),
    };
    this.cacheHits = 0;
    this.cacheMisses = 0;
  }

  // 生成缓存键
  generateCacheKey(options: CacheKeyOptions): string {
    const { prefix, type, id, params, tenantId } = options;

    const baseParts = [prefix, type, id, tenantId].filter(Boolean);
    const baseKey = baseParts.join(":");

    if (params && Object.keys(params).length > 0) {
      const paramsStr = JSON.stringify(params, Object.keys(params).sort());
      const paramsHash = crypto
        .createHash("md5")
        .update(paramsStr)
        .digest("hex");
      return `${baseKey}:${paramsHash}`;
    }

    return baseKey;
  }

  // 设置缓存
  async set(key: string, value: any, config: CacheConfig): Promise<boolean> {
    try {
      const client = await getRedisClient();
      const serializedValue = JSON.stringify({
        value,
        createdAt: new Date().toISOString(),
        ttl: config.ttl,
        hitCount: 0,
        lastHitAt: new Date().toISOString(),
      });

      await client.set(key, serializedValue, {
        EX: config.ttl,
      });

      // 更新统计
      this.updateStats("set", key);

      return true;
    } catch (error) {
      log.error("Error setting cache", { error, key });
      return false;
    }
  }

  // 获取缓存
  async get<T>(
    key: string,
  ): Promise<{ value: T | null; hit: boolean; metrics: PerformanceMetrics }> {
    const startTime = performance.now();

    try {
      const client = await getRedisClient();
      const cachedValue = await client.get(key);

      const cacheTime = performance.now() - startTime;

      if (cachedValue) {
        const parsed = JSON.parse(cachedValue);

        // 更新命中计数
        parsed.hitCount += 1;
        parsed.lastHitAt = new Date().toISOString();

        // 重新设置缓存以更新命中信息
        await client.set(key, JSON.stringify(parsed), {
          EX: parsed.ttl,
        });

        // 更新统计
        this.cacheHits += 1;
        this.updateStats("hit", key);

        const totalTime = performance.now() - startTime;

        return {
          value: parsed.value as T,
          hit: true,
          metrics: {
            queryTime: 0,
            cacheHit: true,
            cacheTime: cacheTime,
            totalTime: totalTime,
            resultSize: JSON.stringify(parsed.value).length,
            memoryUsage: 0,
            timestamp: new Date(),
          },
        };
      } else {
        // 更新统计
        this.cacheMisses += 1;
        this.updateStats("miss", key);

        const totalTime = performance.now() - startTime;

        return {
          value: null,
          hit: false,
          metrics: {
            queryTime: 0,
            cacheHit: false,
            cacheTime: cacheTime,
            totalTime: totalTime,
            resultSize: 0,
            memoryUsage: 0,
            timestamp: new Date(),
          },
        };
      }
    } catch (error) {
      log.error("Error getting cache", { error, key });

      const totalTime = performance.now() - startTime;

      return {
        value: null,
        hit: false,
        metrics: {
          queryTime: 0,
          cacheHit: false,
          cacheTime: totalTime,
          totalTime: totalTime,
          resultSize: 0,
          memoryUsage: 0,
          timestamp: new Date(),
        },
      };
    }
  }

  // 删除缓存
  async delete(key: string): Promise<boolean> {
    try {
      const client = await getRedisClient();
      await client.del(key);

      // 更新统计
      this.updateStats("delete", key);

      return true;
    } catch (error) {
      log.error("Error deleting cache", { error, key });
      return false;
    }
  }

  // 清除缓存
  async clear(pattern: string): Promise<number> {
    try {
      const client = await getRedisClient();
      const keys = await client.keys(pattern);

      if (keys.length > 0) {
        await client.del(keys);
      }

      // 更新统计
      this.cacheStats.evictedCount += keys.length;
      this.updateStats("clear", pattern);

      return keys.length;
    } catch (error) {
      log.error("Error clearing cache", { error, pattern });
      return 0;
    }
  }

  // 获取缓存统计
  async getStats(): Promise<CacheStats> {
    try {
      const client = await getRedisClient();
      const keys = await client.keys("*");
      const totalItems = keys.length;

      // 计算命中率
      const totalRequests = this.cacheHits + this.cacheMisses;
      const hitRate = totalRequests > 0 ? this.cacheHits / totalRequests : 0;

      this.cacheStats = {
        ...this.cacheStats,
        totalItems,
        hitCount: this.cacheHits,
        missCount: this.cacheMisses,
        hitRate,
        lastUpdated: new Date(),
      };

      return this.cacheStats;
    } catch (error) {
      log.error("Error getting cache stats", { error });
      return this.cacheStats;
    }
  }

  // 缓存图查询
  async cacheGraphQuery<T>(
    query: string,
    result: T,
    options: GraphQueryCacheOptions,
  ): Promise<boolean> {
    const key = this.generateCacheKey({
      prefix: "graph",
      type: options.queryType,
      id: crypto.createHash("md5").update(query).digest("hex"),
      params: {
        entityType: options.entityType,
        relationType: options.relationType,
      },
    });

    return this.set(key, result, options);
  }

  // 获取缓存的图查询
  async getCachedGraphQuery<T>(
    query: string,
    options: GraphQueryCacheOptions,
  ): Promise<{ value: T | null; hit: boolean; metrics: PerformanceMetrics }> {
    const key = this.generateCacheKey({
      prefix: "graph",
      type: options.queryType,
      id: crypto.createHash("md5").update(query).digest("hex"),
      params: {
        entityType: options.entityType,
        relationType: options.relationType,
      },
    });

    return this.get<T>(key);
  }

  // 清除图查询缓存
  async clearGraphQueryCache(pattern?: string): Promise<number> {
    const clearPattern = pattern || "graph:*";
    return this.clear(clearPattern);
  }

  // 批量获取缓存
  async getBatch<T>(
    keys: string[],
  ): Promise<Map<string, { value: T | null; hit: boolean }>> {
    const result = new Map<string, { value: T | null; hit: boolean }>();

    for (const key of keys) {
      const { value, hit } = await this.get<T>(key);
      result.set(key, { value, hit });
    }

    return result;
  }

  // 批量设置缓存
  async setBatch(
    items: Array<{ key: string; value: any; config: CacheConfig }>,
  ): Promise<number> {
    let successCount = 0;

    for (const item of items) {
      const success = await this.set(item.key, item.value, item.config);
      if (success) successCount++;
    }

    return successCount;
  }

  // 检查缓存是否存在
  async exists(key: string): Promise<boolean> {
    try {
      const client = await getRedisClient();
      const exists = await client.exists(key);
      return exists > 0;
    } catch (error) {
      log.error("Error checking cache existence", { error, key });
      return false;
    }
  }

  // 获取缓存过期时间
  async getTTL(key: string): Promise<number> {
    try {
      const client = await getRedisClient();
      const ttl = await client.ttl(key);
      return ttl;
    } catch (error) {
      log.error("Error getting cache TTL", { error, key });
      return -1;
    }
  }

  // 更新缓存统计
  private updateStats(action: string, key: string): void {
    const type = key.split(":")[1] || "unknown";

    if (!this.cacheStats.byType[type]) {
      this.cacheStats.byType[type] = 0;
    }

    this.cacheStats.byType[type]++;
    this.cacheStats.lastUpdated = new Date();

    if (action === "hit") {
      this.cacheStats.hitCount++;
    } else if (action === "miss") {
      this.cacheStats.missCount++;
    } else if (action === "set") {
      this.cacheStats.totalItems++;
    } else if (action === "delete") {
      this.cacheStats.totalItems--;
    }
  }

  // 缓存预热
  async warmupCache(
    items: Array<{ key: string; value: any; config: CacheConfig }>,
  ): Promise<number> {
    return this.setBatch(items);
  }

  // 缓存清理（按模式）
  async cleanupCache(pattern: string, maxAge: number): Promise<number> {
    try {
      const client = await getRedisClient();
      const keys = await client.keys(pattern);
      let deletedCount = 0;

      for (const key of keys) {
        const ttl = await client.ttl(key);
        if (ttl < 0 || (ttl > 0 && ttl < maxAge)) {
          await client.del(key);
          deletedCount++;
        }
      }

      this.cacheStats.evictedCount += deletedCount;
      return deletedCount;
    } catch (error) {
      log.error("Error cleaning up cache", { error, pattern });
      return 0;
    }
  }
}

export const cacheService = new CacheService();
