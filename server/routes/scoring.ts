import { Router, Request, Response } from "express";
import { z } from "zod";
import { getAuthContext, requireRole } from "../auth";
import { OpportunityScoreEngine } from "../services/opportunity-score";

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

const ScoreSingleSchema = z.object({
  companyId: z.string().uuid("Invalid company ID format"),
});

const ScoreBatchSchema = z.object({
  companyIds: z.array(z.string().uuid()).min(1).max(100),
});

const TopOpportunitiesSchema = z.object({
  limit: z.coerce.number().int().min(1).max(50).default(10),
  minScore: z.coerce.number().min(0).max(100).optional(),
});

router.get("/health", (_req, res) => {
  return sendSuccess(res, { status: "ok", service: "opportunity-score" });
});

router.get("/scores/company/:companyId", async (req: Request, res: Response) => {
  const auth = getAuthContext(req);
  const parsed = ScoreSingleSchema.safeParse(req.params);
  
  if (!parsed.success) {
    return sendError(
      res,
      400,
      "Invalid company ID",
      "VALIDATION_ERROR",
      parsed.error.flatten()
    );
  }

  try {
    const engine = new OpportunityScoreEngine(auth.tenantId);
    const score = await engine.calculateScore(parsed.data.companyId);
    return sendSuccess(res, score);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    if (message.includes("not found")) {
      return sendError(res, 404, "Company not found", "NOT_FOUND");
    }
    return sendError(res, 500, "Failed to calculate score", "INTERNAL_ERROR", message);
  }
});

router.post("/scores/batch", async (req: Request, res: Response) => {
  const auth = getAuthContext(req);
  const parsed = ScoreBatchSchema.safeParse(req.body);
  
  if (!parsed.success) {
    return sendError(
      res,
      400,
      "Invalid request body",
      "VALIDATION_ERROR",
      parsed.error.flatten()
    );
  }

  try {
    const engine = new OpportunityScoreEngine(auth.tenantId);
    const result = await engine.calculateBatchScores(parsed.data.companyIds);
    return sendSuccess(res, result);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return sendError(res, 500, "Failed to calculate batch scores", "INTERNAL_ERROR", message);
  }
});

router.get("/scores/top", async (req: Request, res: Response) => {
  const auth = getAuthContext(req);
  const parsed = TopOpportunitiesSchema.safeParse(req.query);
  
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
    const engine = new OpportunityScoreEngine(auth.tenantId);
    const topOpportunities = await engine.getTopOpportunities(
      parsed.data.limit,
      parsed.data.minScore
    );
    return sendSuccess(res, {
      opportunities: topOpportunities,
      count: topOpportunities.length,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return sendError(res, 500, "Failed to get top opportunities", "INTERNAL_ERROR", message);
  }
});

router.get("/scores/leaderboard", async (req: Request, res: Response) => {
  const auth = getAuthContext(req);
  const parsed = TopOpportunitiesSchema.safeParse(req.query);
  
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
    const engine = new OpportunityScoreEngine(auth.tenantId);
    const allScores = await engine.getTopOpportunities(
      parsed.data.limit,
      parsed.data.minScore
    );
    
    const leaderboard = allScores.map((score, index) => ({
      rank: index + 1,
      companyId: score.companyId,
      companyName: score.companyName,
      totalScore: score.totalScore,
      dimensions: score.dimensions.map(d => ({
        name: d.name,
        score: d.score,
      })),
    }));

    return sendSuccess(res, {
      leaderboard,
      total: allScores.length,
      generatedAt: new Date().toISOString(),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return sendError(res, 500, "Failed to get leaderboard", "INTERNAL_ERROR", message);
  }
});

export default router;
