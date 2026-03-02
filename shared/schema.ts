import { z } from "zod";
import { DEFAULT_INDICATION_PARAMS } from "./defaults";

const NonNegativeNumber = z.number().finite().nonnegative();
const Probability = z.number().finite().min(0).max(1);
const Percentage = z.number().finite().min(0).max(100);

const PhaseInputSchema = z.enum([
  "Preclinical",
  "Phase 1",
  "Phase 2",
  "Phase 3",
  "NDA",
  "Marketed",
  "Market",
]);

export const PhaseSchema = z.preprocess(
  (value) => {
    if (value == null) {
      // Keep valuation flow resilient for incomplete model drafts.
      return "Phase 2";
    }
    if (typeof value === "string") {
      const trimmed = value.trim();
      if (!trimmed) return "Phase 2";
      const normalized = trimmed.replace(/\s+/g, " ").toLowerCase();

      // Common normalization across model outputs / user inputs.
      if (normalized === "market" || normalized === "marketed")
        return "Marketed";
      if (
        normalized === "approved" ||
        normalized === "commercial" ||
        normalized === "launched"
      )
        return "Marketed";
      if (
        normalized.includes("上市") ||
        normalized.includes("获批") ||
        normalized.includes("商业化") ||
        normalized.includes("已上市")
      ) {
        return "Marketed";
      }

      if (
        normalized === "preclinical" ||
        normalized === "pre-clinical" ||
        normalized === "pre clinical"
      )
        return "Preclinical";
      if (
        normalized.includes("preclinical") ||
        normalized.includes("临床前") ||
        normalized.includes("临床前期")
      ) {
        return "Preclinical";
      }

      if (
        normalized === "phase 1" ||
        normalized === "phase1" ||
        normalized === "phase-1" ||
        normalized === "phase i" ||
        normalized === "phase i/ii" ||
        normalized === "p1"
      )
        return "Phase 1";
      if (
        normalized.includes("一期") ||
        normalized.includes("i期") ||
        normalized.includes("phase i") ||
        normalized.includes("phase1")
      ) {
        return "Phase 1";
      }
      if (
        normalized === "phase 2" ||
        normalized === "phase2" ||
        normalized === "phase-2" ||
        normalized === "phase ii" ||
        normalized === "phase ii/iii" ||
        normalized === "p2"
      )
        return "Phase 2";
      if (
        normalized.includes("二期") ||
        normalized.includes("2期") ||
        normalized.includes("ii期") ||
        normalized.includes("phase ii") ||
        normalized.includes("phase2")
      ) {
        return "Phase 2";
      }
      if (
        normalized === "phase 3" ||
        normalized === "phase3" ||
        normalized === "phase-3" ||
        normalized === "phase iii" ||
        normalized === "p3"
      )
        return "Phase 3";
      if (
        normalized.includes("三期") ||
        normalized.includes("3期") ||
        normalized.includes("iii期") ||
        normalized.includes("phase iii") ||
        normalized.includes("phase3")
      ) {
        return "Phase 3";
      }

      if (normalized === "nda" || normalized === "filing") return "NDA";
      if (
        normalized.includes("nda") ||
        normalized.includes("bla") ||
        normalized.includes("申报") ||
        normalized.includes("申请上市")
      ) {
        return "NDA";
      }

      // Unknown textual phase labels are normalized to Phase 2 to keep submissions valid.
      return "Phase 2";
    }
    return "Phase 2";
  },
  z.enum(["Preclinical", "Phase 1", "Phase 2", "Phase 3", "NDA", "Marketed"]),
);

export type Phase = z.infer<typeof PhaseSchema>;

const IndicationParamsInputSchema = z
  .object({
    pos_p1: Probability.optional(),
    pos_p2: Probability.optional(),
    pos_p3: Probability.optional(),
    pos_nda: Probability.optional(),

    // Costs are stored in USD_m in our product conventions.
    cost_p1: NonNegativeNumber.optional(),
    cost_p2: NonNegativeNumber.optional(),
    cost_p3: NonNegativeNumber.optional(),
    cost_nda: NonNegativeNumber.optional(),

    // Durations are months.
    duration_p1: NonNegativeNumber.optional(),
    duration_p2: NonNegativeNumber.optional(),
    duration_p3: NonNegativeNumber.optional(),
    duration_nda: NonNegativeNumber.optional(),

    target_patients: NonNegativeNumber.optional(),
    price_per_patient: NonNegativeNumber.optional(),
    peak_market_share: Percentage.optional(),

    launch_year: z.number().int().optional(),
    peak_sales_year: z.number().int().optional(),
  })
  .partial();

export const IndicationParamsSchema = IndicationParamsInputSchema.transform(
  (input) => ({
    ...DEFAULT_INDICATION_PARAMS,
    ...input,
  }),
);

export type IndicationParams = z.infer<typeof IndicationParamsSchema>;

const AiAnalysisSchema = z.object({
  summary: z.string(),
  confidence: Probability,
  source: z.string(),
  source_title: z.string().optional(),
  source_year: z.string().optional(),
  source_url: z.string().optional(),
  reasoning: z.string(),
});

const OptionalAiAnalysisSchema = z.preprocess((value) => {
  if (!value || typeof value !== "object") return undefined;
  const raw = value as Record<string, unknown>;
  const summary = typeof raw.summary === "string" ? raw.summary : "";
  const source = typeof raw.source === "string" ? raw.source : "";
  const reasoning = typeof raw.reasoning === "string" ? raw.reasoning : "";
  const rawConfidence = Number(raw.confidence);
  const confidence =
    Number.isFinite(rawConfidence) && rawConfidence > 1 && rawConfidence <= 100
      ? rawConfidence / 100
      : rawConfidence;

  if (
    !summary.trim() ||
    !source.trim() ||
    !reasoning.trim() ||
    !Number.isFinite(confidence)
  ) {
    return undefined;
  }

  return {
    summary: summary.trim(),
    confidence,
    source: source.trim(),
    source_title:
      typeof raw.source_title === "string" ? raw.source_title : undefined,
    source_year:
      typeof raw.source_year === "string" ? raw.source_year : undefined,
    source_url: typeof raw.source_url === "string" ? raw.source_url : undefined,
    reasoning: reasoning.trim(),
  };
}, AiAnalysisSchema.optional());

export const IndicationSchema = z.object({
  name: z.string().min(1),
  phase: PhaseSchema,
  // Accept missing/null params and fill with product defaults to keep analysis/model drafts robust.
  params: z.preprocess(
    (value) => (value == null ? {} : value),
    IndicationParamsSchema,
  ),
  ai_analysis: OptionalAiAnalysisSchema,
  epidemiology: z
    .object({
      prevalence: z.string(),
      incidence: z.string(),
      patient_population: z.string(),
      growth_rate: z.string(),
      source: z.string().optional(),
    })
    .optional(),
  treatment: z
    .object({
      current_standard_of_care: z.string(),
      unmet_needs: z.array(z.string()),
      competitors: z.array(z.string()),
      differentiation: z.string(),
    })
    .optional(),
});

export type Indication = z.infer<typeof IndicationSchema>;

export const PipelineSchema = z.object({
  name: z.string().min(1),
  indications: z.array(IndicationSchema),
});

export type Pipeline = z.infer<typeof PipelineSchema>;

export const FinancialsSchema = z
  .object({
    cash_equivalents: NonNegativeNumber,
    total_debt: NonNegativeNumber,
    shares_outstanding: NonNegativeNumber,
  })
  .default({
    cash_equivalents: 0,
    total_debt: 0,
    shares_outstanding: 0,
  });

export type Financials = z.infer<typeof FinancialsSchema>;

export const PlatformSchema = z
  .object({
    value: NonNegativeNumber,
    description: z.string(),
    // Providers/UI may send null; normalize null -> undefined for optional string fields.
    valuation_method: z.preprocess(
      (v) => (v == null ? undefined : v),
      z.string().optional(),
    ),
    reference_range: z.preprocess(
      (v) => (v == null ? undefined : v),
      z.string().optional(),
    ),
  })
  .default({
    value: 0,
    description: "",
  });

export type Platform = z.infer<typeof PlatformSchema>;

export const ValuationOverridesSchema = z.object({
  // Global assumptions (decimal rates, e.g. 0.12 = 12%).
  discount_rate: z.number().min(0).max(1).optional(),
  tax_rate: z.number().min(0).max(1).optional(),
  opex_rate: z.number().min(0).max(1).optional(),
});

export type ValuationOverrides = z.infer<typeof ValuationOverridesSchema>;

export const EnterpriseInputSchema = z.object({
  company_name: z.string().min(1),
  financials: FinancialsSchema.optional().default({
    cash_equivalents: 0,
    total_debt: 0,
    shares_outstanding: 0,
  }),
  platform: PlatformSchema.optional().default({
    value: 0,
    description: "",
  }),
  pipelines: z.array(PipelineSchema).optional().default([]),
  description: z.string().optional(),
  valuation_overrides: ValuationOverridesSchema.optional(),
});

export type EnterpriseInput = z.infer<typeof EnterpriseInputSchema>;

export const AnalyzeCompanyRequestSchema = z.object({
  company_name: z.string().min(1),
  region: z.enum(["GLOBAL", "US", "CN"]).optional(),
});

export type AnalyzeCompanyRequest = z.infer<typeof AnalyzeCompanyRequestSchema>;

export const DocumentSourceTypeSchema = z.enum([
  "paper",
  "report",
  "regulatory",
  "manual",
  "other",
]);

export type DocumentSourceType = z.infer<typeof DocumentSourceTypeSchema>;

export const DocumentCreateSchema = z.object({
  title: z.string().min(1),
  sourceType: DocumentSourceTypeSchema.default("paper"),
  sourceRef: z.string().optional(),
  publishedYear: z.number().int().min(1900).max(3000).optional(),
  notes: z.string().optional(),
});

export type DocumentCreate = z.infer<typeof DocumentCreateSchema>;

export const DocumentSchema = z.object({
  id: z.string().uuid(),
  title: z.string().min(1),
  originalName: z.string().min(1),
  contentType: z.string().min(1),
  sizeBytes: z.number().int().nonnegative(),
  sha256: z.string().min(1),
  storagePath: z.string().min(1),
  sourceType: DocumentSourceTypeSchema,
  sourceRef: z.string().optional(),
  publishedYear: z.number().int().optional(),
  notes: z.string().optional(),
  createdAt: z.string(),
});

export type Document = z.infer<typeof DocumentSchema>;

export const DocumentSnippetCreateSchema = z.object({
  documentId: z.string().uuid(),
  content: z.string().min(1),
  pageStart: z.number().int().optional(),
  pageEnd: z.number().int().optional(),
  extractionMethod: z.enum(["ai", "manual"]),
  confidence: z.number().min(0).max(1).optional(),
  createdBy: z.string().optional(),
});

export type DocumentSnippetCreate = z.infer<typeof DocumentSnippetCreateSchema>;

export const DocumentSnippetSchema = DocumentSnippetCreateSchema.extend({
  id: z.string().uuid(),
  extractionModel: z.string().optional(),
  extractionConfidence: z.number().min(0).max(1).optional(),
  reviewStatus: z.enum(["pending", "approved", "rejected"]),
  reviewedBy: z.string().optional(),
  reviewedAt: z.string().optional(),
  reviewComment: z.string().optional(),
  createdAt: z.string(),
});

export type DocumentSnippet = z.infer<typeof DocumentSnippetSchema>;

export const DocumentSnippetAutoExtractSchema = z.object({
  maxSnippets: z.number().int().min(1).max(20).optional().default(8),
  force: z.boolean().optional().default(false),
});

export type DocumentSnippetAutoExtract = z.infer<
  typeof DocumentSnippetAutoExtractSchema
>;

export const DocumentSnippetReviewSchema = z.object({
  status: z.enum(["approved", "rejected"]),
  reviewedBy: z.string().min(1),
  comment: z.string().optional(),
});

export type DocumentSnippetReview = z.infer<typeof DocumentSnippetReviewSchema>;

export const ReferenceScopeSchema = z.enum(["baseline", "domain", "project"]);
export type ReferenceScope = z.infer<typeof ReferenceScopeSchema>;

export const ReferenceRegionSchema = z.enum(["GLOBAL", "US", "CN"]);
export type ReferenceRegion = z.infer<typeof ReferenceRegionSchema>;

export const ReferenceParamRelationTypeSchema = z.enum(["company", "pipeline"]);
export type ReferenceParamRelationType = z.infer<
  typeof ReferenceParamRelationTypeSchema
>;

export const ReferenceParamLogicTypeSchema = z.enum([
  "manual_entry",
  "api_ingest",
  "model_estimate",
  "model_arbitration",
  "preset_rule",
  "document_extract",
  "other",
]);
export type ReferenceParamLogicType = z.infer<
  typeof ReferenceParamLogicTypeSchema
>;

export const ReferenceParamKeySchema = z.enum([
  "pos_p1",
  "pos_p2",
  "pos_p3",
  "pos_nda",
  "duration_p1",
  "duration_p2",
  "duration_p3",
  "duration_nda",
  "cost_p1",
  "cost_p2",
  "cost_p3",
  "cost_nda",
  "target_patients",
  "price_per_patient",
  "peak_market_share",
  "discount_rate",
  "tax_rate",
  "opex_rate",
]);
export type ReferenceParamKey = z.infer<typeof ReferenceParamKeySchema>;

export const ReferenceParamCreateSchema = z.object({
  scopeLevel: ReferenceScopeSchema,
  region: ReferenceRegionSchema,
  paramKey: ReferenceParamKeySchema,

  therapeuticArea: z.string().optional(),
  indicationKey: z.string().optional(),
  indicationName: z.string().optional(),
  modality: z.string().optional(),
  projectId: z.string().optional(),
  assetKey: z.string().optional(),
  relationType: ReferenceParamRelationTypeSchema.optional(),
  pipelineName: z.string().optional(),

  valueNumber: z.number().finite(),
  unit: z.string().min(1),

  version: z.string().min(1),
  effectiveDate: z.string().min(1),

  sourceType: z.string().min(1),
  sourceRef: z.string().optional(),
  logicType: ReferenceParamLogicTypeSchema.optional(),
  logicSummary: z.string().max(500).optional(),
  formulaExpression: z.string().max(1000).optional(),
  formulaInputs: z.record(z.string(), z.unknown()).optional(),
  confidence: z.number().min(0).max(1),
  notes: z.string().optional(),

  evidenceDocumentId: z.string().uuid().optional(),
  createdBy: z.string().optional(),
});

export type ReferenceParamCreate = z.infer<typeof ReferenceParamCreateSchema>;

export const ReferenceParamSchema = ReferenceParamCreateSchema.extend({
  id: z.string().uuid(),
  status: z.enum(["pending", "approved", "rejected"]),
  approvedBy: z.string().optional(),
  approvedAt: z.string().optional(),
  rejectedReason: z.string().optional(),
  locked: z.boolean(),
  createdAt: z.string(),
});

export type ReferenceParam = z.infer<typeof ReferenceParamSchema>;

export const ReferenceParamReviewLogSchema = z.object({
  id: z.string().uuid(),
  referenceParamId: z.string().uuid(),
  action: z.string(),
  actor: z.string(),
  comment: z.string().optional(),
  meta: z.unknown().optional(),
  createdAt: z.string(),
});

export type ReferenceParamReviewLog = z.infer<
  typeof ReferenceParamReviewLogSchema
>;

export const KnowledgeStatusSchema = z.enum([
  "candidate",
  "confirmed",
  "published",
]);
export type KnowledgeStatus = z.infer<typeof KnowledgeStatusSchema>;

export const KnowledgeSourceTypeSchema = z.enum([
  "chat",
  "document_snippet",
  "manual",
  "external_search",
]);
export type KnowledgeSourceType = z.infer<typeof KnowledgeSourceTypeSchema>;

export const KnowledgeItemCreateSchema = z.object({
  title: z.string().min(1),
  content: z.string().min(1),
  summary: z.string().optional(),
  projectId: z.string().optional(),
  sourceType: KnowledgeSourceTypeSchema,
  sourceRef: z.string().optional(),
  tags: z.array(z.string().min(1)).optional(),
  documentId: z.string().uuid().optional(),
  documentSnippetId: z.string().uuid().optional(),
  contributorName: z.string().min(1),
  createdBy: z.string().optional(),
});

export type KnowledgeItemCreate = z.infer<typeof KnowledgeItemCreateSchema>;

export const KnowledgeItemSchema = KnowledgeItemCreateSchema.extend({
  id: z.string().uuid(),
  status: KnowledgeStatusSchema,
  confirmedBy: z.string().optional(),
  confirmedAt: z.string().optional(),
  publishedBy: z.string().optional(),
  publishedAt: z.string().optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export type KnowledgeItem = z.infer<typeof KnowledgeItemSchema>;

export const KnowledgeItemConfirmSchema = z.object({
  actor: z.string().min(1),
});

export type KnowledgeItemConfirm = z.infer<typeof KnowledgeItemConfirmSchema>;

export const KnowledgeItemPublishSchema = z.object({
  actor: z.string().min(1),
});

export type KnowledgeItemPublish = z.infer<typeof KnowledgeItemPublishSchema>;

export const KnowledgeChatMessageSchema = z.object({
  id: z.string().uuid(),
  role: z.enum(["user", "assistant"]),
  content: z.string(),
  citations: z
    .array(
      z.object({
        type: z.enum(["knowledge", "snippet"]),
        id: z.string(),
        title: z.string().optional(),
        excerpt: z.string().optional(),
        sourceRef: z.string().optional(),
      }),
    )
    .default([]),
  createdAt: z.string(),
});

export type KnowledgeChatMessage = z.infer<typeof KnowledgeChatMessageSchema>;

export const KnowledgeChatSessionSchema = z.object({
  id: z.string().uuid(),
  title: z.string(),
  createdBy: z.string().optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export type KnowledgeChatSession = z.infer<typeof KnowledgeChatSessionSchema>;

export const KnowledgeChatRequestSchema = z.object({
  sessionId: z.string().uuid().optional(),
  message: z.string().min(1),
  userName: z.string().min(1),
  projectId: z.string().optional(),
});

export type KnowledgeChatRequest = z.infer<typeof KnowledgeChatRequestSchema>;

export const AnalyticsEventTypeSchema = z.enum([
  "page_view",
  "analysis_start",
  "analysis_confirm",
  "gap_fill_start",
  "gap_fill_confirm",
  "valuation_submit",
  "valuation_recalculate",
  "document_upload",
  "knowledge_chat",
  "custom",
]);

export type AnalyticsEventType = z.infer<typeof AnalyticsEventTypeSchema>;

export const AnalyticsEventTrackSchema = z.object({
  eventType: AnalyticsEventTypeSchema,
  pagePath: z.string().min(1).max(512).optional(),
  userName: z.string().min(1).max(128).optional(),
  metadata: z.record(z.string(), z.unknown()).optional(),
});

export type AnalyticsEventTrack = z.infer<typeof AnalyticsEventTrackSchema>;

export const AnalyticsEventSchema = z.object({
  id: z.string().uuid(),
  eventType: AnalyticsEventTypeSchema,
  actorName: z.string().optional(),
  sessionId: z.string().optional(),
  clientId: z.string().optional(),
  requestPath: z.string().optional(),
  requestMethod: z.string().optional(),
  pagePath: z.string().optional(),
  ipAddress: z.string().optional(),
  userAgent: z.string().optional(),
  referrer: z.string().optional(),
  metadata: z.record(z.string(), z.unknown()).optional(),
  createdAt: z.string(),
});

export type AnalyticsEvent = z.infer<typeof AnalyticsEventSchema>;

export const ArticleStatusSchema = z.enum([
  "pending",
  "draft",
  "published",
  "archived",
]);
export type ArticleStatus = z.infer<typeof ArticleStatusSchema>;

export const ArticleSourceSchema = z.enum(["wechat", "manual", "rss", "other"]);
export type ArticleSource = z.infer<typeof ArticleSourceSchema>;

export const ArticleCreateSchema = z.object({
  title: z.string().min(1),
  content: z.string().optional(),
  summary: z.string().optional(),
  url: z.string().min(1),
  mpId: z.string().optional(),
  mpName: z.string().optional(),
  articleId: z.string().optional(),
  sourceType: ArticleSourceSchema.default("manual"),
  sourceRef: z.string().optional(),
  status: ArticleStatusSchema.optional(),
  author: z.string().optional(),
  publishDate: z.string().optional(),
  tagIds: z.array(z.string().uuid()).optional(),
  categoryId: z.string().uuid().optional(),
  tenantId: z.string().uuid().optional(),
});

export type ArticleCreate = z.infer<typeof ArticleCreateSchema>;

export const ArticleSchema = ArticleCreateSchema.extend({
  id: z.string().uuid(),
  tenantId: z.string().uuid(),
  rawContent: z.string().optional(),
  contentLength: z.number().int().nonnegative().default(0),
  wordCount: z.number().int().nonnegative().default(0),
  readCount: z.number().int().nonnegative().default(0),
  likeCount: z.number().int().nonnegative().default(0),
  imageCount: z.number().int().nonnegative().default(0),
  status: ArticleStatusSchema,
  contentHash: z.string().optional(),
  category: z.lazy(() => CategorySchema).optional(),
  tags: z.array(z.lazy(() => TagSchema)).optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export type Article = z.infer<typeof ArticleSchema>;

export const CategorySchema = z.object({
  id: z.string().uuid(),
  tenantId: z.string().uuid(),
  name: z.string().min(1),
  description: z.string().optional(),
  parentId: z.string().uuid().optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export type Category = z.infer<typeof CategorySchema>;

export const TagSchema = z.object({
  id: z.string().uuid(),
  tenantId: z.string().uuid(),
  name: z.string().min(1),
  description: z.string().optional(),
  usageCount: z.number().int().nonnegative().default(0),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export type Tag = z.infer<typeof TagSchema>;

export const CompanyStatusSchema = z.enum([
  "private",
  "public",
  "acquired",
  "ipo",
  "pending",
  "active",
  "inactive",
]);
export type CompanyStatus = z.infer<typeof CompanyStatusSchema>;

export const CompanyCreateSchema = z.object({
  name: z.string().min(1),
  normalizedName: z.string().optional(),
  standardName: z.string().optional(),
  aliases: z.array(z.string()).optional(),
  stockCode: z.string().optional(),
  stockExchange: z.string().optional(),
  unifiedCode: z.string().optional(),
  businessScope: z.string().optional(),
  registeredCapital: z.string().optional(),
  establishmentDate: z.string().optional(),
  legalRepresentative: z.string().optional(),
  region: z.string().optional(),
  industry: z.string().optional(),
  parentCompanyName: z.string().optional(),
  topShareholderName: z.string().optional(),
  companyStatus: CompanyStatusSchema.optional(),
  businessInfoRaw: z.record(z.string(), z.unknown()).optional(),
  externalIds: z.record(z.string(), z.unknown()).optional(),
  tenantId: z.string().uuid().optional(),
});

export type CompanyCreate = z.infer<typeof CompanyCreateSchema>;

const CompanyDataQualitySchema = z.object({
  missing_fields: z.array(z.string()).default([]),
  source: z.string().optional(),
  updated_at: z.string().optional(),
  quality_score: z.number().min(0).max(1).optional(),
  quality_level: z.enum(["high", "medium", "low"]).optional(),
  warnings: z.array(z.string()).optional(),
});

export const CompanySchema = CompanyCreateSchema.extend({
  id: z.string().uuid(),
  tenantId: z.string().uuid(),
  createdBy: z.string().optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
  data_quality: CompanyDataQualitySchema.optional(),
});

export type Company = z.infer<typeof CompanySchema>;

export const CompanyAnalysisStatusSchema = z.enum([
  "pending",
  "running",
  "completed",
  "failed",
]);
export type CompanyAnalysisStatus = z.infer<typeof CompanyAnalysisStatusSchema>;

export const CompanyAnalysisCreateSchema = z.object({
  companyId: z.string().uuid(),
  oneLineSummary: z.string().optional(),
  matchedTechPath: z.string().optional(),
  newTagCandidates: z.string().optional(),
  status: CompanyAnalysisStatusSchema.optional(),
  sourceRow: z.number().int().optional(),
  businessInfo: z.record(z.string(), z.any()).optional(),
  techInfo: z.record(z.string(), z.any()).optional(),
  marketInfo: z.record(z.string(), z.any()).optional(),
  riskInfo: z.record(z.string(), z.any()).optional(),
  sources: z.record(z.string(), z.any()).or(z.array(z.any())).optional(),
  maxRerankScore: z.number().optional(),
  usedDocCount: z.number().int().optional(),
  weakEvidence: z.boolean().optional(),
  processingTimeMs: z.number().int().optional(),
  llmTokensUsed: z.number().int().optional(),
  errorMessage: z.string().optional(),
  tenantId: z.string().uuid().optional(),
});

export type CompanyAnalysisCreate = z.infer<typeof CompanyAnalysisCreateSchema>;

export const CompanyAnalysisSchema = CompanyAnalysisCreateSchema.extend({
  id: z.string().uuid(),
  tenantId: z.string().uuid(),
  status: CompanyAnalysisStatusSchema,
  company: CompanySchema.optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
  createdBy: z.string().optional(),
});

export type CompanyAnalysis = z.infer<typeof CompanyAnalysisSchema>;

export const AgentStatusSchema = z.enum(["active", "inactive", "error"]);
export type AgentStatus = z.infer<typeof AgentStatusSchema>;

export const AgentTypeSchema = z.enum([
  "research",
  "analysis",
  "writing",
  "monitoring",
  "custom",
]);
export type AgentType = z.infer<typeof AgentTypeSchema>;

export const AgentCreateSchema = z.object({
  name: z.string().min(1),
  description: z.string().optional(),
  type: AgentTypeSchema.default("research"),
  config: z.record(z.string(), z.any()).optional(),
  systemPrompt: z.string().optional(),
  tenantId: z.string().uuid().optional(),
});

export type AgentCreate = z.infer<typeof AgentCreateSchema>;

export const AgentSchema = AgentCreateSchema.extend({
  id: z.string().uuid(),
  status: AgentStatusSchema,
  avatarUrl: z.string().optional(),
  version: z.string().default("1.0.0"),
  createdAt: z.string(),
  updatedAt: z.string(),
  createdBy: z.string().uuid().optional(),
});

export type Agent = z.infer<typeof AgentSchema>;

export const AgentTaskStatusSchema = z.enum([
  "pending",
  "queued",
  "running",
  "completed",
  "failed",
  "cancelled",
]);
export type AgentTaskStatus = z.infer<typeof AgentTaskStatusSchema>;

export const AgentTaskPrioritySchema = z.enum([
  "low",
  "medium",
  "high",
  "urgent",
]);
export type AgentTaskPriority = z.infer<typeof AgentTaskPrioritySchema>;

export const AgentTaskCreateSchema = z.object({
  agentId: z.string().uuid(),
  title: z.string().min(1),
  description: z.string().optional(),
  input: z.record(z.string(), z.any()).optional(),
  priority: AgentTaskPrioritySchema.default("medium"),
  config: z.record(z.string(), z.any()).optional(),
  tenantId: z.string().uuid().optional(),
});

export type AgentTaskCreate = z.infer<typeof AgentTaskCreateSchema>;

export const AgentTaskSchema = AgentTaskCreateSchema.extend({
  id: z.string().uuid(),
  status: AgentTaskStatusSchema,
  output: z.record(z.string(), z.any()).optional(),
  progress: z.number().min(0).max(100).default(0),
  errorMessage: z.string().optional(),
  queuedAt: z.string().optional(),
  startedAt: z.string().optional(),
  completedAt: z.string().optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
  createdBy: z.string().uuid().optional(),
});

export type AgentTask = z.infer<typeof AgentTaskSchema>;

export const DocumentStatusSchema = z.enum([
  "uploading",
  "processing",
  "ready",
  "error",
]);
export type DocumentStatus = z.infer<typeof DocumentStatusSchema>;

export const DocumentExtendedSchema = DocumentSchema.extend({
  status: DocumentStatusSchema.default("ready"),
  tenantId: z.string().uuid().optional(),
  updatedAt: z.string(),
});

export type DocumentExtended = z.infer<typeof DocumentExtendedSchema>;

export const HotspotTypeSchema = z.enum([
  "trend",
  "event",
  "news",
  "research",
  "other",
]);
export type HotspotType = z.infer<typeof HotspotTypeSchema>;

export const HotspotCreateSchema = z.object({
  title: z.string().min(1),
  description: z.string().optional(),
  type: HotspotTypeSchema.default("news"),
  sourceUrl: z.string().optional(),
  publishedAt: z.string().optional(),
  tags: z.array(z.string()).optional(),
  score: z.number().min(0).max(100).optional(),
  tenantId: z.string().uuid().optional(),
});

export type HotspotCreate = z.infer<typeof HotspotCreateSchema>;

export const HotspotSchema = HotspotCreateSchema.extend({
  id: z.string().uuid(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export type Hotspot = z.infer<typeof HotspotSchema>;

export const PaginationQuerySchema = z.object({
  page: z.number().int().min(1).optional().default(1),
  limit: z.number().int().min(1).max(100).optional().default(20),
  sortBy: z.string().optional(),
  sortOrder: z.enum(["asc", "desc"]).optional().default("desc"),
});

export type PaginationQuery = z.infer<typeof PaginationQuerySchema>;

export const PaginatedResponseSchema = <T extends z.ZodTypeAny>(
  itemSchema: T,
) =>
  z.object({
    items: z.array(itemSchema),
    total: z.number().int().nonnegative(),
    page: z.number().int().min(1),
    limit: z.number().int().min(1),
    totalPages: z.number().int().min(0),
  });

export type PaginatedResponse<T> = {
  items: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
};
