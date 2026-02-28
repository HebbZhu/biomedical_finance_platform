import express from "express";
import { z } from "zod";
import { sendError, sendSuccess } from "../utils/response";
import { getAuthContext, requireRole } from "../auth";
import {
  CORE_GOVERNANCE_PRINCIPLES,
  routeTask,
  runDomainGovernanceAgent,
  runQualityGate,
} from "../services/governance";
import {
  AccuracyMode,
  DomainId,
  QualityGateInput,
  RiskLevel,
} from "../services/governance/types";
import { queryIeShadowSummary } from "../services/ie-shadow-metrics";

const router = express.Router();

const DomainSchema = z.enum([
  "wechat_ingestion",
  "knowledge_graph",
  "valuation",
  "content_production",
]);

const ModeSchema = z.enum(["research", "disclosure"]);
const RiskSchema = z.enum(["low", "medium", "high"]).optional();

const RoutePreviewSchema = z.object({
  domain: DomainSchema,
  mode: ModeSchema.default("research"),
  complexity: z.number().int().min(1).max(5).optional(),
  risk: RiskSchema,
  expectedToolCalls: z.number().int().min(0).max(32).optional(),
  requiresDynamicPlanning: z.boolean().optional(),
  requiresDeterministicAudit: z.boolean().optional(),
});

const QualityGateSchema = z.object({
  mode: ModeSchema.default("research"),
  payload: z.record(z.string(), z.unknown()).optional(),
  provenance: z
    .object({
      sourceType: z.string().optional(),
      sourceRef: z.string().optional(),
      sourceUrl: z.string().optional(),
      capturedAt: z.string().optional(),
      publishedAt: z.string().optional(),
      extractorVersion: z.string().optional(),
      evidenceSpan: z.string().optional(),
      confidence: z.number().min(0).max(1).optional(),
    })
    .optional(),
});

const IeShadowSummaryQuerySchema = z.object({
  days: z.coerce.number().int().min(1).max(90).default(7),
  limit: z.coerce.number().int().min(1).max(5000).default(500),
  companyName: z.string().min(1).max(256).optional(),
});

router.get("/governance/principles", (_req, res) => {
  return sendSuccess(res, {
    priority_order: ["accuracy", "latency", "cost"],
    principles: CORE_GOVERNANCE_PRINCIPLES,
  });
});

router.post("/governance/route-preview", (req, res) => {
  const parsed = RoutePreviewSchema.safeParse(req.body);
  if (!parsed.success) {
    return sendError(
      res,
      400,
      "Invalid route preview payload",
      "VALIDATION_ERROR",
      parsed.error.flatten(),
    );
  }

  const decision = routeTask({
    domain: parsed.data.domain as DomainId,
    mode: parsed.data.mode as AccuracyMode,
    complexity: parsed.data.complexity,
    risk: parsed.data.risk as RiskLevel | undefined,
    expectedToolCalls: parsed.data.expectedToolCalls,
    requiresDynamicPlanning: parsed.data.requiresDynamicPlanning,
    requiresDeterministicAudit: parsed.data.requiresDeterministicAudit,
  });
  return sendSuccess(res, decision);
});

router.post("/governance/quality-gate/:domain", (req, res) => {
  const domain = DomainSchema.safeParse(req.params.domain);
  if (!domain.success) {
    return sendError(
      res,
      400,
      "Invalid domain",
      "VALIDATION_ERROR",
      domain.error.flatten(),
    );
  }
  const parsed = QualityGateSchema.safeParse(req.body);
  if (!parsed.success) {
    return sendError(
      res,
      400,
      "Invalid quality gate payload",
      "VALIDATION_ERROR",
      parsed.error.flatten(),
    );
  }

  const input: QualityGateInput = {
    domain: domain.data as DomainId,
    mode: parsed.data.mode as AccuracyMode,
    payload: parsed.data.payload as Record<string, unknown> | undefined,
    provenance: parsed.data.provenance,
  };

  return sendSuccess(res, runQualityGate(input));
});

router.post("/governance/agent-review/:domain", (req, res) => {
  const domain = DomainSchema.safeParse(req.params.domain);
  if (!domain.success) {
    return sendError(
      res,
      400,
      "Invalid domain",
      "VALIDATION_ERROR",
      domain.error.flatten(),
    );
  }
  const parsed = QualityGateSchema.safeParse(req.body);
  if (!parsed.success) {
    return sendError(
      res,
      400,
      "Invalid agent review payload",
      "VALIDATION_ERROR",
      parsed.error.flatten(),
    );
  }

  const input: QualityGateInput = {
    domain: domain.data as DomainId,
    mode: parsed.data.mode as AccuracyMode,
    payload: parsed.data.payload as Record<string, unknown> | undefined,
    provenance: parsed.data.provenance,
  };

  return sendSuccess(res, runDomainGovernanceAgent(input));
});

router.get(
  "/governance/ie-shadow/summary",
  requireRole("admin"),
  async (req, res) => {
    const auth = getAuthContext(req);
    const parsed = IeShadowSummaryQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      return sendError(
        res,
        400,
        "Invalid ie-shadow summary query",
        "VALIDATION_ERROR",
        parsed.error.flatten(),
      );
    }

    const summary = await queryIeShadowSummary({
      tenantId: auth.tenantId,
      days: parsed.data.days,
      companyName: parsed.data.companyName,
      limit: parsed.data.limit,
    });

    return sendSuccess(res, summary);
  },
);

export default router;
