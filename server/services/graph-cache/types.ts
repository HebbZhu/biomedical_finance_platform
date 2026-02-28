// 缓存键生成类型
export interface CacheKeyOptions {
  prefix: string;
  type: string;
  id: string;
  params?: Record<string, any>;
  tenantId?: string;
}

// 缓存配置类型
export interface CacheConfig {
  ttl: number; // 缓存过期时间（秒）
  maxSize?: number; // 最大缓存大小
  priority?: "low" | "medium" | "high"; // 缓存优先级
}

// 缓存项类型
export interface CacheItem {
  key: string;
  value: any;
  createdAt: Date;
  expiresAt: Date;
  ttl: number;
  hitCount: number;
  lastHitAt: Date;
  metadata?: Record<string, any>;
}

// 缓存统计类型
export interface CacheStats {
  totalItems: number;
  hitCount: number;
  missCount: number;
  hitRate: number;
  memoryUsage: number;
  evictedCount: number;
  expiredCount: number;
  byType: Record<string, number>;
  lastUpdated: Date;
}

// 图查询缓存类型
export interface GraphQueryCacheOptions extends CacheConfig {
  queryType: string;
  entityType?: string;
  relationType?: string;
  timeout?: number; // 查询超时时间（毫秒）
}

// 索引配置类型
export interface IndexConfig {
  name: string;
  type: "btree" | "hash" | "fulltext";
  fields: string[];
  enabled: boolean;
  createdAt: Date;
  lastUpdated: Date;
}

// 性能指标类型
export interface PerformanceMetrics {
  queryTime: number; // 毫秒
  cacheHit: boolean;
  cacheTime: number; // 毫秒
  totalTime: number; // 毫秒
  resultSize: number;
  memoryUsage: number;
  timestamp: Date;
}
