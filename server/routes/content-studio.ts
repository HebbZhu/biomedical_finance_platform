import express from "express";
import { z } from "zod";
import { sendError, sendSuccess } from "../utils/response";
import {
  buildContentOutline,
  listContentTemplates,
  reviewContentClaims,
} from "../services/content-style-templates";
import { runContentProductionWorkflow } from "../services/content-workflow";

const router = express.Router();

const OutlineSchema = z.object({
  topic: z.string().min(2),
  format: z.enum([
    "long_article",
    "short_graphic_post",
    "podcast_single_host",
    "podcast_dual_host",
  ]),
  audience: z.string().optional(),
  objective: z.string().optional(),
});

const ClaimCheckSchema = z.object({
  claims: z
    .array(
      z.object({
        text: z.string().min(1),
        evidences: z
          .array(
            z.object({
              excerpt: z.string().min(1),
              sourceRef: z.string().optional(),
            }),
          )
          .optional(),
      }),
    )
    .min(1)
    .max(200),
});

const WorkflowRunSchema = z.object({
  topic: z.string().min(2),
  format: z.enum([
    "long_article",
    "short_graphic_post",
    "podcast_single_host",
    "podcast_dual_host",
  ]),
  mode: z.enum(["research", "disclosure"]).default("research"),
  audience: z.string().optional(),
  objective: z.string().optional(),
  sourceMaterials: z
    .array(
      z.object({
        title: z.string().min(1),
        excerpt: z.string().min(1),
        sourceRef: z.string().optional(),
      }),
    )
    .optional(),
});

router.get("/content-studio/templates", (_req, res) => {
  return sendSuccess(res, listContentTemplates());
});

router.post("/content-studio/outline", (req, res) => {
  const parsed = OutlineSchema.safeParse(req.body);
  if (!parsed.success) {
    return sendError(
      res,
      400,
      "Invalid outline request",
      "VALIDATION_ERROR",
      parsed.error.flatten(),
    );
  }

  const outline = buildContentOutline(parsed.data);
  if (!outline) {
    return sendError(res, 404, "Template not found", "NOT_FOUND");
  }

  return sendSuccess(res, outline);
});

router.post("/content-studio/claim-check", (req, res) => {
  const parsed = ClaimCheckSchema.safeParse(req.body);
  if (!parsed.success) {
    return sendError(
      res,
      400,
      "Invalid claim check payload",
      "VALIDATION_ERROR",
      parsed.error.flatten(),
    );
  }
  return sendSuccess(res, reviewContentClaims(parsed.data.claims));
});

router.post("/content-studio/workflow/run", (req, res) => {
  const parsed = WorkflowRunSchema.safeParse(req.body);
  if (!parsed.success) {
    return sendError(
      res,
      400,
      "Invalid workflow payload",
      "VALIDATION_ERROR",
      parsed.error.flatten(),
    );
  }
  const result = runContentProductionWorkflow(parsed.data);
  if (!result.success) {
    return sendError(
      res,
      500,
      result.error ?? "Workflow failed",
      "WORKFLOW_ERROR",
    );
  }
  return sendSuccess(res, result);
});

export default router;
