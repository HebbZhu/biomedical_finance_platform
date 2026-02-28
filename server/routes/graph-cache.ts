import { Router, Request, Response } from "express";
import { cacheService } from "../services/graph-cache";
import { validateRequest } from "../middleware/validation";
import { log } from "../observability/logger";

const router = Router();

// 获取缓存统计
router.get("/cache/stats", async (req: Request, res: Response) => {
  try {
    const stats = await cacheService.getStats();
    res.json({ success: true, data: stats });
  } catch (error) {
    log.error("Error getting cache stats", { error });
    res.status(500).json({ success: false, error: "Internal server error" });
  }
});

// 清除缓存
router.post(
  "/cache/clear",
  validateRequest,
  async (req: Request, res: Response) => {
    try {
      const { pattern } = req.body;
      const clearedCount = await cacheService.clear(pattern || "*");
      res.json({ success: true, data: { clearedCount } });
    } catch (error) {
      log.error("Error clearing cache", { error });
      res.status(500).json({ success: false, error: "Internal server error" });
    }
  },
);

// 清除图查询缓存
router.post(
  "/cache/graph/clear",
  validateRequest,
  async (req: Request, res: Response) => {
    try {
      const { pattern } = req.body;
      const clearedCount = await cacheService.clearGraphQueryCache(pattern);
      res.json({ success: true, data: { clearedCount } });
    } catch (error) {
      log.error("Error clearing graph cache", { error });
      res.status(500).json({ success: false, error: "Internal server error" });
    }
  },
);

// 缓存预热
router.post(
  "/cache/warmup",
  validateRequest,
  async (req: Request, res: Response) => {
    try {
      const { items } = req.body;
      const warmedUpCount = await cacheService.warmupCache(items);
      res.json({ success: true, data: { warmedUpCount } });
    } catch (error) {
      log.error("Error warming up cache", { error });
      res.status(500).json({ success: false, error: "Internal server error" });
    }
  },
);

// 缓存清理
router.post(
  "/cache/cleanup",
  validateRequest,
  async (req: Request, res: Response) => {
    try {
      const { pattern, maxAge } = req.body;
      const cleanedCount = await cacheService.cleanupCache(
        pattern || "*",
        maxAge || 3600,
      );
      res.json({ success: true, data: { cleanedCount } });
    } catch (error) {
      log.error("Error cleaning up cache", { error });
      res.status(500).json({ success: false, error: "Internal server error" });
    }
  },
);

// 检查缓存键是否存在
router.get("/cache/exists/:key", async (req: Request, res: Response) => {
  try {
    const { key } = req.params;
    const exists = await cacheService.exists(key);
    res.json({ success: true, data: { exists, key } });
  } catch (error) {
    log.error("Error checking cache existence", { error });
    res.status(500).json({ success: false, error: "Internal server error" });
  }
});

// 获取缓存TTL
router.get("/cache/ttl/:key", async (req: Request, res: Response) => {
  try {
    const { key } = req.params;
    const ttl = await cacheService.getTTL(key);
    res.json({ success: true, data: { ttl, key } });
  } catch (error) {
    log.error("Error getting cache TTL", { error });
    res.status(500).json({ success: false, error: "Internal server error" });
  }
});

// 删除缓存键
router.delete("/cache/:key", async (req: Request, res: Response) => {
  try {
    const { key } = req.params;
    const deleted = await cacheService.delete(key);
    res.json({ success: true, data: { deleted, key } });
  } catch (error) {
    log.error("Error deleting cache key", { error });
    res.status(500).json({ success: false, error: "Internal server error" });
  }
});

// 批量操作缓存
router.post(
  "/cache/batch",
  validateRequest,
  async (req: Request, res: Response) => {
    try {
      const { operation, items } = req.body;

      let result;
      if (operation === "get") {
        const keys = items.map((item: any) => item.key);
        result = await cacheService.getBatch(keys);
      } else if (operation === "set") {
        result = await cacheService.setBatch(items);
      } else {
        return res
          .status(400)
          .json({ success: false, error: "Invalid operation" });
      }

      res.json({ success: true, data: result });
    } catch (error) {
      log.error("Error performing batch cache operation", { error });
      res.status(500).json({ success: false, error: "Internal server error" });
    }
  },
);

// 缓存健康检查
router.get("/cache/health", async (req: Request, res: Response) => {
  try {
    const stats = await cacheService.getStats();
    const healthStatus = {
      status: "healthy",
      timestamp: new Date().toISOString(),
      metrics: {
        hitRate: stats.hitRate,
        totalItems: stats.totalItems,
        memoryUsage: stats.memoryUsage,
      },
    };
    res.json({ success: true, data: healthStatus });
  } catch (error) {
    log.error("Error checking cache health", { error });
    res.status(500).json({ success: false, error: "Internal server error" });
  }
});

export default router;
