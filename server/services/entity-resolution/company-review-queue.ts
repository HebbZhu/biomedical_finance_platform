import { createHash } from "node:crypto";
import prisma from "../../db/prisma";

const REVIEW_AGENT_TYPE = "entity_resolution_reviewer";
const REVIEW_TASK_TYPE = "entity_resolution_manual_review";

const hashFingerprint = (input: string) =>
  createHash("sha256").update(input).digest("hex").slice(0, 24);

const ensureReviewAgent = async (tenantId: string) => {
  const existing = await prisma.agent.findFirst({
    where: { tenantId, type: REVIEW_AGENT_TYPE },
    orderBy: { createdAt: "asc" },
  });
  if (existing) return existing;

  return prisma.agent.create({
    data: {
      tenantId,
      name: "Entity Resolution Reviewer",
      type: REVIEW_AGENT_TYPE,
      description:
        "Manual review queue agent for low-confidence entity resolution.",
      config: {
        domain: "knowledge_graph",
        workflow: "human_in_the_loop",
      } as any,
      status: "active",
      version: "1.0.0",
      createdBy: "system",
    },
  });
};

export const enqueueEntityResolutionManualReview = async (args: {
  tenantId: string;
  inputName: string;
  canonicalName: string;
  confidence: number;
  stage: string;
  reasons: string[];
  result: any;
  review: any;
  anchors?: any;
  threshold: number;
}) => {
  const agent = await ensureReviewAgent(args.tenantId);
  const fingerprintSeed = JSON.stringify({
    inputName: args.inputName,
    canonicalName: args.canonicalName,
    stage: args.stage,
    primaryEntityId: args.result?.primaryEntityId ?? null,
    topCandidateEntityId: args.result?.candidates?.[0]?.entityId ?? null,
  });
  const fingerprint = hashFingerprint(fingerprintSeed);

  const existingPending = await prisma.agentTask.findFirst({
    where: {
      tenantId: args.tenantId,
      type: REVIEW_TASK_TYPE,
      status: { in: ["pending", "running"] },
      metadata: {
        path: ["fingerprint"],
        equals: fingerprint,
      },
    },
    orderBy: { createdAt: "desc" },
  });

  if (existingPending) {
    return {
      enqueued: false,
      deduplicated: true,
      taskId: existingPending.id,
      fingerprint,
      reason: "existing_pending_task",
    };
  }

  const task = await prisma.agentTask.create({
    data: {
      tenantId: args.tenantId,
      agentId: agent.id,
      name: `Entity review: ${args.canonicalName}`,
      type: REVIEW_TASK_TYPE,
      inputData: {
        inputName: args.inputName,
        canonicalName: args.canonicalName,
        confidence: args.confidence,
        threshold: args.threshold,
        stage: args.stage,
        reasons: args.reasons,
        anchors: args.anchors ?? null,
        result: args.result,
        review: args.review,
      } as any,
      status: "pending",
      priority: "high",
      metadata: {
        fingerprint,
        domain: "knowledge_graph",
        source: "entity_resolution/company/governed",
      } as any,
      createdBy: "system_entity_resolution",
    },
  });

  return {
    enqueued: true,
    deduplicated: false,
    taskId: task.id,
    fingerprint,
  };
};
