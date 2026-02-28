import { routeTask } from "./task-router";
import { runQualityGate } from "./quality-gate";
import {
  GovernanceAgentReview,
  QualityGateInput,
  TaskRoutingInput,
} from "./types";

const inferRoutingInput = (input: QualityGateInput): TaskRoutingInput => {
  const payload = input.payload ?? {};
  const complexity = Number(payload.complexity);
  const risk = String(payload.risk ?? "")
    .trim()
    .toLowerCase();
  const expectedToolCalls = Number(payload.expectedToolCalls);

  return {
    domain: input.domain,
    mode: input.mode,
    complexity: Number.isFinite(complexity) ? complexity : undefined,
    expectedToolCalls: Number.isFinite(expectedToolCalls)
      ? expectedToolCalls
      : undefined,
    risk:
      risk === "high" || risk === "medium" || risk === "low"
        ? (risk as "high" | "medium" | "low")
        : "medium",
    requiresDynamicPlanning: Boolean(payload.requiresDynamicPlanning),
    requiresDeterministicAudit: input.mode === "disclosure",
  };
};

export const runDomainGovernanceAgent = (
  input: QualityGateInput,
): GovernanceAgentReview => {
  const gate = runQualityGate(input);
  const route = routeTask(inferRoutingInput(input));

  const loop: GovernanceAgentReview["loop"] = [
    {
      stage: "observe",
      summary: `Collected payload/provenance signals for domain=${input.domain}, mode=${input.mode}.`,
    },
    {
      stage: "think",
      summary: `Assessed quality gate score=${gate.score}, threshold=${gate.threshold}.`,
    },
    {
      stage: "decide",
      summary: `Execution tier=${route.tier}; agent escalation=${gate.shouldEscalateToAgent}.`,
    },
    {
      stage: "act",
      summary: gate.pass
        ? "Proceed with current workflow and keep provenance snapshot."
        : "Trigger evidence enrichment and conflict resolution before promotion.",
    },
    {
      stage: "evaluate",
      summary: gate.pass
        ? "Gate passed; output can enter the trusted layer."
        : "Gate failed; output blocked from trusted layer.",
    },
    {
      stage: "learn",
      summary:
        "Persist failure patterns and remediation actions into governance logs for future routing and prompts.",
    },
  ];

  let decision: GovernanceAgentReview["decision"] = "auto_pass";
  const nextActions: string[] = [];

  if (!gate.pass) {
    decision = "retry_with_more_evidence";
    nextActions.push("补齐来源字段、证据片段与关键参数缺口后重试。");
  }
  if (gate.shouldRequireManualReview) {
    decision = "manual_review";
    nextActions.push("Disclosure 模式下未达门槛，转人工复核。");
  }
  if (route.tier === "agent") {
    nextActions.push(
      "使用 orchestrator-workers 动态派发子任务并执行并行工具调用。",
    );
  }
  if (nextActions.length === 0) {
    nextActions.push("继续执行当前路径并记录本次通过证据。");
  }

  return {
    domain: input.domain,
    mode: input.mode,
    loop,
    gate,
    route,
    decision,
    nextActions,
  };
};
