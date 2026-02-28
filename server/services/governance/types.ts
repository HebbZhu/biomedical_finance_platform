export type DomainId =
  | "wechat_ingestion"
  | "knowledge_graph"
  | "valuation"
  | "content_production";

export type AccuracyMode = "research" | "disclosure";
export type RiskLevel = "low" | "medium" | "high";
export type ExecutionTier = "single_llm" | "flow" | "agent";

export type FlowPattern =
  | "prompt_chaining"
  | "routing"
  | "sectioning"
  | "voting"
  | "orchestrator_workers"
  | "evaluator_optimizer";

export type GovernanceIssueSeverity = "info" | "warn" | "critical";

export type GovernanceIssue = {
  code: string;
  message: string;
  severity: GovernanceIssueSeverity;
  field?: string;
};

export type ProvenanceRecord = {
  sourceType?: string;
  sourceRef?: string;
  sourceUrl?: string;
  capturedAt?: string;
  publishedAt?: string;
  extractorVersion?: string;
  evidenceSpan?: string;
  confidence?: number;
};

export type TaskRoutingInput = {
  domain: DomainId;
  mode: AccuracyMode;
  complexity?: number;
  risk?: RiskLevel;
  expectedToolCalls?: number;
  requiresDynamicPlanning?: boolean;
  requiresDeterministicAudit?: boolean;
};

export type TaskRoutingDecision = {
  tier: ExecutionTier;
  patterns: FlowPattern[];
  modelProfile: "fast" | "balanced" | "strict";
  reason: string[];
  accuracyFirst: boolean;
};

export type QualityGateInput = {
  domain: DomainId;
  mode: AccuracyMode;
  payload?: Record<string, unknown>;
  provenance?: ProvenanceRecord;
};

export type QualityGateResult = {
  pass: boolean;
  score: number;
  threshold: number;
  issues: GovernanceIssue[];
  recommendations: string[];
  shouldEscalateToAgent: boolean;
  shouldRequireManualReview: boolean;
};

export type GovernanceAgentReview = {
  domain: DomainId;
  mode: AccuracyMode;
  loop: Array<{
    stage: "observe" | "think" | "decide" | "act" | "evaluate" | "learn";
    summary: string;
  }>;
  gate: QualityGateResult;
  route: TaskRoutingDecision;
  decision: "auto_pass" | "retry_with_more_evidence" | "manual_review";
  nextActions: string[];
};
