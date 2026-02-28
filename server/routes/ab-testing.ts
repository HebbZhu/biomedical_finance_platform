import { Router, Request, Response } from "express";
import { abTestingService } from "../services/ab-testing/ab-testing-service";
import { validateRequest } from "../middleware/validation";
import { log } from "../observability/logger";
import { z } from "zod";

const router = Router();

// Experiment management routes
const createExperimentSchema = z.object({
  name: z.string().min(1).max(255),
  description: z.string().optional(),
  type: z.enum(["FEATURE", "MODEL", "ALGORITHM", "UI"]),
  startDate: z.string().datetime().optional(),
  endDate: z.string().datetime().optional(),
  variants: z.array(
    z.object({
      name: z.string().min(1).max(100),
      description: z.string().optional(),
      weight: z.number().min(0).max(1),
      configuration: z.record(z.string(), z.any()).optional(),
    }),
  ),
  metrics: z.array(
    z.object({
      name: z.string().min(1).max(100),
      type: z.enum([
        "CONVERSION",
        "ENGAGEMENT",
        "RETENTION",
        "REVENUE",
        "PERFORMANCE",
      ]),
      description: z.string().optional(),
      targetValue: z.number().optional(),
      direction: z.enum(["HIGHER_IS_BETTER", "LOWER_IS_BETTER"]).optional(),
    }),
  ),
  trafficAllocation: z.number().min(0).max(1).optional(),
  segmentationRules: z.record(z.string(), z.any()).optional(),
  tags: z.array(z.string()).optional(),
});

router.post(
  "/experiments",
  validateRequest(createExperimentSchema),
  async (req: Request, res: Response) => {
    try {
      const experiment = await abTestingService.createExperiment(req.body);
      res.status(201).json(experiment);
    } catch (error) {
      log.error("Error creating experiment", { error });
      res.status(500).json({ success: false, error: "Internal server error" });
    }
  },
);

const experimentIdSchema = z.object({
  experimentId: z.string().uuid(),
});

router.get(
  "/experiments/:experimentId",
  validateRequest(experimentIdSchema, "params"),
  async (req: Request, res: Response) => {
    try {
      const experiment = await abTestingService.getExperiment(
        req.params.experimentId,
      );
      if (!experiment) {
        return res
          .status(404)
          .json({ success: false, error: "Experiment not found" });
      }
      res.json(experiment);
    } catch (error) {
      log.error("Error getting experiment", { error });
      res.status(500).json({ success: false, error: "Internal server error" });
    }
  },
);

const getExperimentsSchema = z.object({
  status: z
    .enum(["DRAFT", "RUNNING", "PAUSED", "COMPLETED", "ARCHIVED"])
    .optional(),
  type: z.enum(["FEATURE", "MODEL", "ALGORITHM", "UI"]).optional(),
  page: z.number().min(1).optional(),
  pageSize: z.number().min(1).max(100).optional(),
  sortBy: z.string().optional(),
  sortOrder: z.enum(["asc", "desc"]).optional(),
});

router.get(
  "/experiments",
  validateRequest(getExperimentsSchema, "query"),
  async (req: Request, res: Response) => {
    try {
      const experiments = await abTestingService.getExperiments(req.query);
      res.json(experiments);
    } catch (error) {
      log.error("Error getting experiments", { error });
      res.status(500).json({ success: false, error: "Internal server error" });
    }
  },
);

router.post(
  "/experiments/:experimentId/start",
  validateRequest(experimentIdSchema, "params"),
  async (req: Request, res: Response) => {
    try {
      const experiment = await abTestingService.startExperiment(
        req.params.experimentId,
      );
      res.json(experiment);
    } catch (error) {
      log.error("Error starting experiment", { error });
      res.status(500).json({ success: false, error: "Internal server error" });
    }
  },
);

router.post(
  "/experiments/:experimentId/pause",
  validateRequest(experimentIdSchema, "params"),
  async (req: Request, res: Response) => {
    try {
      const experiment = await abTestingService.pauseExperiment(
        req.params.experimentId,
      );
      res.json(experiment);
    } catch (error) {
      log.error("Error pausing experiment", { error });
      res.status(500).json({ success: false, error: "Internal server error" });
    }
  },
);

router.post(
  "/experiments/:experimentId/complete",
  validateRequest(experimentIdSchema, "params"),
  async (req: Request, res: Response) => {
    try {
      const experiment = await abTestingService.completeExperiment(
        req.params.experimentId,
      );
      res.json(experiment);
    } catch (error) {
      log.error("Error completing experiment", { error });
      res.status(500).json({ success: false, error: "Internal server error" });
    }
  },
);

router.post(
  "/experiments/:experimentId/archive",
  validateRequest(experimentIdSchema, "params"),
  async (req: Request, res: Response) => {
    try {
      const experiment = await abTestingService.archiveExperiment(
        req.params.experimentId,
      );
      res.json(experiment);
    } catch (error) {
      log.error("Error archiving experiment", { error });
      res.status(500).json({ success: false, error: "Internal server error" });
    }
  },
);

// Event tracking routes
const trackEventSchema = z.object({
  experimentId: z.string().uuid(),
  userId: z.string().optional(),
  sessionId: z.string().optional(),
  variantName: z.string().min(1),
  eventType: z.string().min(1),
  eventValue: z.number().optional(),
  metadata: z.record(z.string(), z.any()).optional(),
  timestamp: z.string().datetime().optional(),
});

router.post(
  "/events",
  validateRequest(trackEventSchema),
  async (req: Request, res: Response) => {
    try {
      const event = await abTestingService.trackEvent(req.body);
      res.status(201).json(event);
    } catch (error) {
      log.error("Error tracking event", { error });
      res.status(500).json({ success: false, error: "Internal server error" });
    }
  },
);

// Analytics routes
router.get(
  "/experiments/:experimentId/stats",
  validateRequest(experimentIdSchema, "params"),
  async (req: Request, res: Response) => {
    try {
      const stats = await abTestingService.getExperimentStats(
        req.params.experimentId,
      );
      res.json(stats);
    } catch (error) {
      log.error("Error getting experiment stats", { error });
      res.status(500).json({ success: false, error: "Internal server error" });
    }
  },
);

router.get(
  "/experiments/:experimentId/analyze",
  validateRequest(experimentIdSchema, "params"),
  async (req: Request, res: Response) => {
    try {
      const analysis = await abTestingService.analyzeExperiment(
        req.params.experimentId,
      );
      res.json(analysis);
    } catch (error) {
      log.error("Error analyzing experiment", { error });
      res.status(500).json({ success: false, error: "Internal server error" });
    }
  },
);

// Automated evaluation routes
const createAutomatedEvaluationSchema = z.object({
  experimentId: z.string().uuid(),
  name: z.string().min(1).max(255),
  description: z.string().optional(),
  metrics: z.array(z.string()),
  evaluationInterval: z.number().min(1).optional(),
  automatedActions: z.record(z.string(), z.any()).optional(),
});

router.post(
  "/evaluations",
  validateRequest(createAutomatedEvaluationSchema),
  async (req: Request, res: Response) => {
    try {
      const evaluation = await abTestingService.createAutomatedEvaluation(
        req.body,
      );
      res.status(201).json(evaluation);
    } catch (error) {
      log.error("Error creating automated evaluation", { error });
      res.status(500).json({ success: false, error: "Internal server error" });
    }
  },
);

const evaluationIdSchema = z.object({
  evaluationId: z.string().uuid(),
});

router.post(
  "/evaluations/:evaluationId/run",
  validateRequest(evaluationIdSchema, "params"),
  async (req: Request, res: Response) => {
    try {
      const result = await abTestingService.runAutomatedEvaluation(
        req.params.evaluationId,
      );
      res.json(result);
    } catch (error) {
      log.error("Error running automated evaluation", { error });
      res.status(500).json({ success: false, error: "Internal server error" });
    }
  },
);

export default router;
