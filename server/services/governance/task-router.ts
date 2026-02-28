import {
  AccuracyMode,
  DomainId,
  FlowPattern,
  TaskRoutingDecision,
  TaskRoutingInput,
} from "./types";

export const CORE_GOVERNANCE_PRINCIPLES = [
  "Accuracy and provenance are mandatory before optimization.",
  "Use the simplest viable tier first: single_llm -> flow -> agent.",
  "Escalate to agent only for dynamic/open-ended tasks or repeated failures.",
  "Disclosure mode enforces stricter evidence and reproducibility constraints.",
  "Do not duplicate valuation engines; use one engine with policy switches.",
] as const;

const DOMAIN_BASE_PATTERNS: Record<DomainId, FlowPattern[]> = {
  wechat_ingestion: ["routing", "sectioning", "evaluator_optimizer"],
  knowledge_graph: ["prompt_chaining", "routing", "voting"],
  valuation: ["prompt_chaining", "routing", "evaluator_optimizer"],
  content_production: ["routing", "sectioning", "evaluator_optimizer"],
};

const asRiskScore = (risk: TaskRoutingInput["risk"]) => {
  if (risk === "high") return 3;
  if (risk === "medium") return 2;
  return 1;
};

const isDisclosure = (mode: AccuracyMode) => mode === "disclosure";

export const routeTask = (input: TaskRoutingInput): TaskRoutingDecision => {
  const reasons: string[] = [];
  const complexity = Number.isFinite(Number(input.complexity))
    ? Math.max(1, Math.min(5, Number(input.complexity)))
    : 3;
  const riskScore = asRiskScore(input.risk);
  const toolCalls = Number.isFinite(Number(input.expectedToolCalls))
    ? Math.max(0, Number(input.expectedToolCalls))
    : 0;

  let tier: TaskRoutingDecision["tier"] = "single_llm";
  let modelProfile: TaskRoutingDecision["modelProfile"] = "fast";
  const patterns = new Set<FlowPattern>(DOMAIN_BASE_PATTERNS[input.domain]);

  if (complexity >= 3 || toolCalls >= 2 || riskScore >= 2) {
    tier = "flow";
    modelProfile = "balanced";
    reasons.push(
      "Task complexity/risk requires deterministic multi-step flow.",
    );
  }

  if (input.requiresDynamicPlanning || complexity >= 5 || toolCalls >= 6) {
    tier = "agent";
    patterns.add("orchestrator_workers");
    modelProfile = "strict";
    reasons.push("Dynamic planning required; agent loop is necessary.");
  }

  if (isDisclosure(input.mode)) {
    if (tier === "single_llm") {
      tier = "flow";
      reasons.push(
        "Disclosure mode blocks single-step execution for auditability.",
      );
    }
    patterns.add("voting");
    patterns.add("evaluator_optimizer");
    modelProfile = "strict";
    reasons.push("Disclosure mode enforces reliability-focused patterns.");
  }

  if (input.requiresDeterministicAudit) {
    if (tier === "agent") {
      patterns.add("evaluator_optimizer");
      reasons.push(
        "Deterministic audit required; attach evaluator/optimizer checkpoint.",
      );
    } else {
      tier = "flow";
      patterns.add("evaluator_optimizer");
      modelProfile = "strict";
      reasons.push(
        "Deterministic audit promotes task to flow with explicit checks.",
      );
    }
  }

  if (reasons.length === 0) {
    reasons.push(
      "Task stays in the simplest tier to control latency and cost.",
    );
  }

  return {
    tier,
    patterns: Array.from(patterns),
    modelProfile,
    reason: reasons,
    accuracyFirst: true,
  };
};
