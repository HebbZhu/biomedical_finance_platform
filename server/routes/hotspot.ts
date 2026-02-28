import { Router, Request, Response } from "express";
import { z } from "zod";
import { getAuthContext } from "../auth";
import { HotspotIdentifier } from "../services/hotspot-identifier";

const router = Router();

const sendSuccess = <T>(res: Response, data: T, status = 200) =>
  res.status(status).json({ success: true, data });

const sendError = (
  res: Response,
  status: number,
  message: string,
  code = "ERR_GENERIC",
  details?: unknown,
) =>
  res
    .status(status)
    .json({ success: false, error: { message, code, details } });

const HotspotQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(50).default(20),
  category: z.string().optional(),
});

const TrendingQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(20).default(10),
});

router.get("/health", (_req, res) => {
  return sendSuccess(res, { status: "ok", service: "hotspot-identifier" });
});

router.get("/hotspots", async (req: Request, res: Response) => {
  const auth = getAuthContext(req);
  const parsed = HotspotQuerySchema.safeParse(req.query);
  
  if (!parsed.success) {
    return sendError(
      res,
      400,
      "Invalid query parameters",
      "VALIDATION_ERROR",
      parsed.error.flatten()
    );
  }

  try {
    const identifier = new HotspotIdentifier(auth.tenantId);
    const hotspots = await identifier.identifyHotspots(parsed.data.limit);
    
    return sendSuccess(res, {
      hotspots,
      count: hotspots.length,
      generatedAt: new Date().toISOString(),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return sendError(res, 500, "Failed to identify hotspots", "INTERNAL_ERROR", message);
  }
});

router.get("/hotspots/trending", async (req: Request, res: Response) => {
  const auth = getAuthContext(req);
  const parsed = TrendingQuerySchema.safeParse(req.query);
  
  if (!parsed.success) {
    return sendError(
      res,
      400,
      "Invalid query parameters",
      "VALIDATION_ERROR",
      parsed.error.flatten()
    );
  }

  try {
    const identifier = new HotspotIdentifier(auth.tenantId);
    const trending = await identifier.identifyTrendingTopics(parsed.data.limit);
    
    return sendSuccess(res, {
      trending,
      count: trending.length,
      generatedAt: new Date().toISOString(),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return sendError(res, 500, "Failed to identify trending topics", "INTERNAL_ERROR", message);
  }
});

router.get("/hotspots/category/:category", async (req: Request, res: Response) => {
  const auth = getAuthContext(req);
  const { category } = req.params;
  const parsed = TrendingQuerySchema.safeParse(req.query);
  
  if (!parsed.success) {
    return sendError(
      res,
      400,
      "Invalid query parameters",
      "VALIDATION_ERROR",
      parsed.error.flatten()
    );
  }

  try {
    const identifier = new HotspotIdentifier(auth.tenantId);
    const hotspots = await identifier.getHotspotByCategory(category, parsed.data.limit);
    
    return sendSuccess(res, {
      category,
      hotspots,
      count: hotspots.length,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return sendError(res, 500, "Failed to get category hotspots", "INTERNAL_ERROR", message);
  }
});

router.get("/hotspots/categories", async (req: Request, res: Response) => {
  const auth = getAuthContext(req);

  try {
    const identifier = new HotspotIdentifier(auth.tenantId);
    const distribution = await identifier.getCategoryDistribution();
    
    return sendSuccess(res, {
      distribution,
      categories: Object.keys(distribution),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return sendError(res, 500, "Failed to get category distribution", "INTERNAL_ERROR", message);
  }
});

export default router;
