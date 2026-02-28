import { GovernanceIssue, QualityGateInput, QualityGateResult } from "./types";

const add = (
  issues: GovernanceIssue[],
  severity: GovernanceIssue["severity"],
  code: string,
  message: string,
  field?: string,
) => {
  issues.push({ severity, code, message, field });
};

const isNonEmpty = (value: unknown) => String(value ?? "").trim().length > 0;

const checkProvenance = (
  input: QualityGateInput,
  issues: GovernanceIssue[],
) => {
  const p = input.provenance ?? {};
  if (!isNonEmpty(p.sourceType)) {
    add(
      issues,
      "critical",
      "PROVENANCE_SOURCE_TYPE_MISSING",
      "Missing sourceType",
      "sourceType",
    );
  }
  if (!isNonEmpty(p.sourceRef)) {
    add(
      issues,
      "critical",
      "PROVENANCE_SOURCE_REF_MISSING",
      "Missing sourceRef",
      "sourceRef",
    );
  }
  if (!isNonEmpty(p.capturedAt)) {
    add(
      issues,
      "warn",
      "PROVENANCE_CAPTURED_AT_MISSING",
      "Missing capturedAt",
      "capturedAt",
    );
  }
  if (
    typeof p.confidence === "number" &&
    (p.confidence < 0 || p.confidence > 1)
  ) {
    add(
      issues,
      "warn",
      "PROVENANCE_CONFIDENCE_INVALID",
      "confidence must be within [0,1]",
      "confidence",
    );
  }

  if (input.mode === "disclosure") {
    if (!isNonEmpty(p.sourceUrl)) {
      add(
        issues,
        "critical",
        "DISCLOSURE_SOURCE_URL_MISSING",
        "Disclosure requires sourceUrl",
        "sourceUrl",
      );
    }
    if (!isNonEmpty(p.extractorVersion)) {
      add(
        issues,
        "warn",
        "DISCLOSURE_EXTRACTOR_VERSION_MISSING",
        "Disclosure should include extractorVersion",
        "extractorVersion",
      );
    }
    if (!isNonEmpty(p.evidenceSpan)) {
      add(
        issues,
        "critical",
        "DISCLOSURE_EVIDENCE_SPAN_MISSING",
        "Disclosure requires evidenceSpan",
        "evidenceSpan",
      );
    }
  }
};

const checkDomainPayload = (
  input: QualityGateInput,
  issues: GovernanceIssue[],
) => {
  const payload = input.payload ?? {};

  if (input.domain === "wechat_ingestion") {
    if (!isNonEmpty(payload.sourceId)) {
      add(
        issues,
        "critical",
        "WECHAT_SOURCE_ID_MISSING",
        "sourceId is required",
        "sourceId",
      );
    }
    if (!isNonEmpty(payload.apiUrl)) {
      add(
        issues,
        "critical",
        "WECHAT_API_URL_MISSING",
        "apiUrl is required",
        "apiUrl",
      );
    }
  }

  if (input.domain === "knowledge_graph") {
    const hasSingleName = isNonEmpty(payload.name);
    const hasBatchName =
      Array.isArray(payload.companies) ||
      Array.isArray(payload.drugs) ||
      Array.isArray(payload.entities);
    if (!hasSingleName && !hasBatchName) {
      add(
        issues,
        "critical",
        "KG_INPUT_MISSING",
        "knowledge_graph tasks require name or entity list",
        "name",
      );
    }
  }

  if (input.domain === "valuation") {
    const companyName = payload.company_name ?? payload.companyName;
    if (!isNonEmpty(companyName)) {
      add(
        issues,
        "critical",
        "VALUATION_COMPANY_MISSING",
        "company_name is required",
        "company_name",
      );
    }
    const hasPipelines =
      Array.isArray(payload.pipelines) && payload.pipelines.length > 0;
    if (!hasPipelines) {
      add(
        issues,
        "warn",
        "VALUATION_PIPELINE_WEAK",
        "pipelines are missing; valuation may rely on weak defaults",
        "pipelines",
      );
    }
  }

  if (input.domain === "content_production") {
    if (!isNonEmpty(payload.topic)) {
      add(
        issues,
        "critical",
        "CONTENT_TOPIC_MISSING",
        "topic is required",
        "topic",
      );
    }
    if (!isNonEmpty(payload.format)) {
      add(
        issues,
        "warn",
        "CONTENT_FORMAT_MISSING",
        "format is missing; default template may be used",
        "format",
      );
    }
  }
};

export const runQualityGate = (input: QualityGateInput): QualityGateResult => {
  const issues: GovernanceIssue[] = [];
  checkProvenance(input, issues);
  checkDomainPayload(input, issues);

  let score = 100;
  for (const issue of issues) {
    if (issue.severity === "critical") score -= 25;
    if (issue.severity === "warn") score -= 10;
    if (issue.severity === "info") score -= 3;
  }
  score = Math.max(0, score);

  const threshold = input.mode === "disclosure" ? 85 : 70;
  const hasCritical = issues.some((issue) => issue.severity === "critical");
  const pass = !hasCritical && score >= threshold;

  const recommendations: string[] = [];
  if (issues.some((i) => i.code.includes("PROVENANCE"))) {
    recommendations.push(
      "Backfill provenance fields before promoting data to trusted assets.",
    );
  }
  if (issues.some((i) => i.code.includes("VALUATION_PIPELINE_WEAK"))) {
    recommendations.push("补充管线与适应症信息，避免估值依赖弱默认参数。");
  }
  if (!pass) {
    recommendations.push(
      "Route task to governance agent retry path with tool-assisted evidence enrichment.",
    );
  }

  return {
    pass,
    score,
    threshold,
    issues,
    recommendations,
    shouldEscalateToAgent: !pass || score < Math.min(80, threshold + 5),
    shouldRequireManualReview:
      input.mode === "disclosure" && (!pass || hasCritical),
  };
};
