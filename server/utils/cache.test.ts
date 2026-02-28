import { describe, it, expect, beforeEach, vi, afterEach } from "vitest";
import {
  getCache,
  setCache,
  deleteCache,
  deleteCachePattern,
  clearAllCache,
} from "./cache";

const { mockRedis } = vi.hoisted(() => {
  return {
    mockRedis: {
      get: vi.fn(),
      setEx: vi.fn(),
      del: vi.fn(),
      keys: vi.fn(),
    },
  };
});

vi.mock("../db/redis", () => ({
  getRedisClient: vi.fn().mockResolvedValue(mockRedis),
}));

describe("Cache Utils", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("getCache", () => {
    it("should return null when cache miss", async () => {
      mockRedis.get.mockResolvedValue(null);
      const result = await getCache("test-key");
      expect(result).toBeNull();
      expect(mockRedis.get).toHaveBeenCalled();
    });

    it("should return parsed JSON when cache hit", async () => {
      const data = { foo: "bar" };
      mockRedis.get.mockResolvedValue(JSON.stringify(data));
      const result = await getCache("test-key");
      expect(result).toEqual(data);
    });

    it("should return null on JSON parse error", async () => {
      mockRedis.get.mockResolvedValue("invalid-json");
      const result = await getCache("test-key");
      expect(result).toBeNull();
    });
  });

  describe("setCache", () => {
    it("should set cache with default TTL", async () => {
      const data = { foo: "bar" };
      await setCache("test-key", data);
      expect(mockRedis.setEx).toHaveBeenCalled();
    });

    it("should set cache with custom TTL", async () => {
      const data = { foo: "bar" };
      await setCache("test-key", data, { ttl: 60000 });
      expect(mockRedis.setEx).toHaveBeenCalled();
    });
  });

  describe("deleteCache", () => {
    it("should delete cache key", async () => {
      await deleteCache("test-key");
      expect(mockRedis.del).toHaveBeenCalled();
    });
  });

  describe("deleteCachePattern", () => {
    it("should invalidate keys matching pattern", async () => {
      mockRedis.keys.mockResolvedValue(["cache:pattern:1", "cache:pattern:2"]);
      await deleteCachePattern("pattern:*");
      expect(mockRedis.keys).toHaveBeenCalled();
      expect(mockRedis.del).toHaveBeenCalled();
    });
  });

  describe("clearAllCache", () => {
    it("should clear all cache", async () => {
      mockRedis.keys.mockResolvedValue(["cache:key1", "cache:key2"]);
      await clearAllCache();
      expect(mockRedis.keys).toHaveBeenCalled();
      expect(mockRedis.del).toHaveBeenCalled();
    });
  });
});
