import { Router, Request, Response } from "express";
import { feedbackService } from "../services/user-feedback";
import { FeedbackStatus } from "../services/user-feedback/types";
import { validateRequest } from "../middleware/validation";
import { log } from "../observability/logger";

const router = Router();

router.post(
  "/feedback",
  validateRequest,
  async (req: Request, res: Response) => {
    try {
      const tenantId = req.tenantId || "default";
      const result = await feedbackService.createFeedback(req.body, tenantId);
      return res.status(result.success ? 201 : 400).json(result);
    } catch (error) {
      log.error("Error submitting feedback", { error });
      return res
        .status(500)
        .json({ success: false, error: "Internal server error" });
    }
  },
);

router.get("/feedback/:id", async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId || "default";
    const result = await feedbackService.getFeedback(req.params.id, tenantId);
    return res.status(result.success ? 200 : 404).json(result);
  } catch (error) {
    log.error("Error getting feedback", { error });
    return res
      .status(500)
      .json({ success: false, error: "Internal server error" });
  }
});

router.get("/feedback", async (req: Request, res: Response) => {
  try {
    const options = {
      type: req.query.type as any,
      status: req.query.status as FeedbackStatus,
      score: req.query.score as any,
      userId: req.query.userId as string,
      sessionId: req.query.sessionId as string,
      startDate: req.query.startDate
        ? new Date(req.query.startDate as string)
        : undefined,
      endDate: req.query.endDate
        ? new Date(req.query.endDate as string)
        : undefined,
      limit: req.query.limit
        ? parseInt(req.query.limit as string, 10)
        : undefined,
      offset: req.query.offset
        ? parseInt(req.query.offset as string, 10)
        : undefined,
    };

    const tenantId = req.tenantId || "default";
    const result = await feedbackService.getFeedbacks(options, tenantId);
    return res.status(result.success ? 200 : 400).json(result);
  } catch (error) {
    log.error("Error getting feedbacks", { error });
    return res
      .status(500)
      .json({ success: false, error: "Internal server error" });
  }
});

router.put(
  "/feedback/:id/status",
  validateRequest,
  async (req: Request, res: Response) => {
    try {
      const tenantId = req.tenantId || "default";
      const status = req.body?.status as FeedbackStatus;
      const result = await feedbackService.updateFeedbackStatus(
        req.params.id,
        status,
        tenantId,
      );
      return res.status(result.success ? 200 : 400).json(result);
    } catch (error) {
      log.error("Error updating feedback status", { error });
      return res
        .status(500)
        .json({ success: false, error: "Internal server error" });
    }
  },
);

router.post("/feedback/:id/analyze", async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId || "default";
    const result = await feedbackService.analyzeFeedback(
      req.params.id,
      tenantId,
    );
    return res.status(result.success ? 200 : 400).json(result);
  } catch (error) {
    log.error("Error analyzing feedback", { error });
    return res
      .status(500)
      .json({ success: false, error: "Internal server error" });
  }
});

router.get("/feedback/stats", async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId || "default";
    const result = await feedbackService.getFeedbackStats(tenantId);
    return res.status(result.success ? 200 : 400).json(result);
  } catch (error) {
    log.error("Error getting feedback stats", { error });
    return res
      .status(500)
      .json({ success: false, error: "Internal server error" });
  }
});

router.get("/optimization-suggestions", async (req: Request, res: Response) => {
  try {
    const tenantId = req.tenantId || "default";
    const options = {
      implemented: req.query.implemented === "true",
      priority: req.query.priority as string,
    };
    const result = await feedbackService.getModelOptimizationSuggestions(
      tenantId,
      options,
    );
    return res.status(result.success ? 200 : 400).json(result);
  } catch (error) {
    log.error("Error getting optimization suggestions", { error });
    return res
      .status(500)
      .json({ success: false, error: "Internal server error" });
  }
});

router.put(
  "/optimization-suggestions/:id/implement",
  async (req: Request, res: Response) => {
    try {
      const tenantId = req.tenantId || "default";
      const result = await feedbackService.markSuggestionAsImplemented(
        req.params.id,
        tenantId,
      );
      return res.status(result.success ? 200 : 400).json(result);
    } catch (error) {
      log.error("Error marking suggestion as implemented", { error });
      return res
        .status(500)
        .json({ success: false, error: "Internal server error" });
    }
  },
);

export default router;
