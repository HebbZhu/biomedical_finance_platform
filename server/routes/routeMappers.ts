const toIso = (d?: Date | null) => (d ? d.toISOString() : undefined);

export const mapValuationTaskSummary = (task: {
  id: string;
  status: string;
  progress: number;
  createdAt: Date;
  completedAt: Date | null;
  errorMessage: string | null;
  inputs: unknown;
  result: unknown;
}) => {
  const result =
    task.result && typeof task.result === "object"
      ? (task.result as { final_valuation?: number | null })
      : null;
  return {
    task_id: task.id,
    status: task.status,
    progress: task.progress,
    created_at: task.createdAt.toISOString(),
    completed_at: toIso(task.completedAt),
    error_message: task.errorMessage,
    inputs: task.inputs,
    final_valuation: result?.final_valuation ?? null,
    currency: "USD",
  };
};

export const mapReferenceParam = (p: {
  id: string;
  scopeLevel: string;
  region: string;
  paramKey: string;
  therapeuticArea: string | null;
  indicationKey: string | null;
  indicationName: string | null;
  modality: string | null;
  projectId: string | null;
  assetKey: string | null;
  relationType: string;
  pipelineName: string | null;
  valueNumber: number | null;
  unit: string;
  version: string;
  effectiveDate: Date;
  sourceType: string;
  sourceRef: string | null;
  logicType: string | null;
  logicSummary: string | null;
  formulaExpression: string | null;
  formulaInputs: unknown | null;
  confidence: number;
  notes: string | null;
  evidenceDocumentId: string | null;
  status: string;
  approvedBy: string | null;
  approvedAt: Date | null;
  rejectedReason: string | null;
  locked: boolean;
  createdAt: Date;
}) => ({
  id: p.id,
  scopeLevel: p.scopeLevel,
  region: p.region,
  paramKey: p.paramKey,
  therapeuticArea: p.therapeuticArea ?? undefined,
  indicationKey: p.indicationKey ?? undefined,
  indicationName: p.indicationName ?? undefined,
  modality: p.modality ?? undefined,
  projectId: p.projectId ?? undefined,
  assetKey: p.assetKey ?? undefined,
  relationType: p.relationType as "company" | "pipeline",
  pipelineName: p.pipelineName ?? undefined,
  valueNumber: p.valueNumber ?? undefined,
  unit: p.unit,
  version: p.version,
  effectiveDate: p.effectiveDate.toISOString(),
  sourceType: p.sourceType,
  sourceRef: p.sourceRef ?? undefined,
  logicType: p.logicType as
    | "manual_entry"
    | "api_ingest"
    | "model_estimate"
    | "model_arbitration"
    | "preset_rule"
    | "document_extract"
    | "other"
    | undefined,
  logicSummary: p.logicSummary ?? undefined,
  formulaExpression: p.formulaExpression ?? undefined,
  formulaInputs: p.formulaInputs ?? undefined,
  confidence: p.confidence,
  notes: p.notes ?? undefined,
  evidenceDocumentId: p.evidenceDocumentId ?? undefined,
  status: p.status as "pending" | "approved" | "rejected",
  approvedBy: p.approvedBy ?? undefined,
  approvedAt: p.approvedAt?.toISOString(),
  rejectedReason: p.rejectedReason ?? undefined,
  locked: p.locked,
  createdAt: p.createdAt.toISOString(),
});

export const inferRelationTypeFromPayload = (payload: {
  relationType?: "company" | "pipeline";
  indicationKey?: string;
  indicationName?: string;
  assetKey?: string;
  therapeuticArea?: string;
  modality?: string;
}): "company" | "pipeline" => {
  if (payload.relationType) return payload.relationType;
  if (
    payload.indicationKey ||
    payload.indicationName ||
    payload.assetKey ||
    payload.therapeuticArea ||
    payload.modality
  ) {
    return "pipeline";
  }
  return "company";
};

export const inferLogicTypeFromSource = (
  sourceType: string,
  fallback?:
    | "manual_entry"
    | "api_ingest"
    | "model_estimate"
    | "model_arbitration"
    | "preset_rule"
    | "document_extract"
    | "other",
):
  | "manual_entry"
  | "api_ingest"
  | "model_estimate"
  | "model_arbitration"
  | "preset_rule"
  | "document_extract"
  | "other" => {
  if (fallback) return fallback;
  const normalized = sourceType.trim().toLowerCase();
  if (!normalized) return "other";
  if (normalized.includes("api") || normalized.includes("crawler"))
    return "api_ingest";
  if (
    normalized.includes("llm") ||
    normalized.includes("model") ||
    normalized.includes("gpt") ||
    normalized.includes("openai") ||
    normalized.includes("qwen") ||
    normalized.includes("claude") ||
    normalized === "ai"
  ) {
    return "model_estimate";
  }
  if (
    normalized.includes("preset") ||
    normalized.includes("rule") ||
    normalized.includes("default")
  ) {
    return "preset_rule";
  }
  if (
    normalized.includes("paper") ||
    normalized.includes("pdf") ||
    normalized.includes("document") ||
    normalized.includes("snippet")
  ) {
    return "document_extract";
  }
  if (
    normalized.includes("manual") ||
    normalized.includes("user") ||
    normalized.includes("human")
  ) {
    return "manual_entry";
  }
  return "other";
};

export const mapDocumentSnippet = (snippet: {
  id: string;
  documentId: string;
  content: string;
  pageStart: number | null;
  pageEnd: number | null;
  extractionMethod: string;
  extractionModel: string | null;
  extractionConfidence: number | null;
  reviewStatus: string;
  reviewedBy: string | null;
  reviewedAt: Date | null;
  reviewComment: string | null;
  createdBy: string | null;
  createdAt: Date;
}) => ({
  id: snippet.id,
  documentId: snippet.documentId,
  content: snippet.content,
  pageStart: snippet.pageStart ?? undefined,
  pageEnd: snippet.pageEnd ?? undefined,
  extractionMethod: snippet.extractionMethod as "ai" | "manual",
  extractionModel: snippet.extractionModel ?? undefined,
  extractionConfidence: snippet.extractionConfidence ?? undefined,
  reviewStatus: snippet.reviewStatus as "pending" | "approved" | "rejected",
  reviewedBy: snippet.reviewedBy ?? undefined,
  reviewedAt: snippet.reviewedAt?.toISOString(),
  reviewComment: snippet.reviewComment ?? undefined,
  createdBy: snippet.createdBy ?? undefined,
  createdAt: snippet.createdAt.toISOString(),
});

export const mapKnowledgeItem = (item: {
  id: string;
  title: string;
  content: string;
  summary: string | null;
  status: string;
  projectId: string | null;
  sourceType: string;
  sourceRef: string | null;
  tags: unknown;
  documentId: string | null;
  documentSnippetId: string | null;
  contributorName: string;
  createdBy: string | null;
  confirmedBy: string | null;
  confirmedAt: Date | null;
  publishedBy: string | null;
  publishedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}) => ({
  id: item.id,
  title: item.title,
  content: item.content,
  summary: item.summary ?? undefined,
  status: item.status as "candidate" | "confirmed" | "published",
  projectId: item.projectId ?? undefined,
  sourceType: item.sourceType,
  sourceRef: item.sourceRef ?? undefined,
  tags: Array.isArray(item.tags) ? (item.tags as string[]) : undefined,
  documentId: item.documentId ?? undefined,
  documentSnippetId: item.documentSnippetId ?? undefined,
  contributorName: item.contributorName,
  createdBy: item.createdBy ?? undefined,
  confirmedBy: item.confirmedBy ?? undefined,
  confirmedAt: item.confirmedAt?.toISOString(),
  publishedBy: item.publishedBy ?? undefined,
  publishedAt: item.publishedAt?.toISOString(),
  createdAt: item.createdAt.toISOString(),
  updatedAt: item.updatedAt.toISOString(),
});

export const mapKnowledgeSession = (session: {
  id: string;
  title: string;
  createdBy: string | null;
  createdAt: Date;
  updatedAt: Date;
}) => ({
  id: session.id,
  title: session.title,
  createdBy: session.createdBy ?? undefined,
  createdAt: session.createdAt.toISOString(),
  updatedAt: session.updatedAt.toISOString(),
});
