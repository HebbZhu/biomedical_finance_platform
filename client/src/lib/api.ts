import axios from "axios";
import { EnterpriseInputSchema } from "@shared/schema";
import type {
  AnalyticsEvent,
  AnalyticsEventTrack,
  AnalyticsEventType,
  EnterpriseInput,
  Financials,
  Platform,
  IndicationParams,
  Indication,
  Pipeline,
  ReferenceParam,
  ReferenceParamCreate,
  ReferenceParamKey,
  ReferenceRegion,
  ReferenceScope,
  DocumentSnippet,
  DocumentSnippetCreate,
  DocumentSnippetAutoExtract,
  DocumentSnippetReview,
  ReferenceParamReviewLog,
  KnowledgeItem,
  KnowledgeItemCreate,
  KnowledgeChatSession,
  KnowledgeChatMessage,
  KnowledgeChatRequest,
  Article,
  ArticleCreate,
  Category,
  Tag,
  Company,
  CompanyCreate,
  CompanyAnalysis,
  CompanyAnalysisCreate,
  Agent,
  AgentCreate,
  AgentTask,
  AgentTaskCreate,
  PaginationQuery,
} from "@shared/schema";

const API_BASE_URL = "/api/v1";

const axiosInstance = axios.create({
  baseURL: API_BASE_URL,
  timeout: 60000,
  headers: {
    "Content-Type": "application/json",
  },
});

const ANALYTICS_SESSION_KEY = "analytics_session_id";
const ANALYTICS_CLIENT_KEY = "analytics_client_id";

const createStableClientId = () => {
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    return crypto.randomUUID();
  }
  return `cid_${Math.random().toString(36).slice(2, 10)}_${Date.now().toString(36)}`;
};

const ensureStorageValue = (key: string, builder: () => string) => {
  const existing = localStorage.getItem(key);
  if (existing) return existing;
  const created = builder();
  localStorage.setItem(key, created);
  return created;
};

const getStoredUserName = () =>
  localStorage.getItem("analytics_user_name") ||
  localStorage.getItem("reviewer_name") ||
  localStorage.getItem("user_name") ||
  undefined;

axiosInstance.interceptors.request.use((config) => {
  const apiKey =
    localStorage.getItem("api_key") || localStorage.getItem("token");
  const tenantId = localStorage.getItem("tenant_id");
  const sessionId = ensureStorageValue(ANALYTICS_SESSION_KEY, () =>
    createStableClientId(),
  );
  const clientId = ensureStorageValue(ANALYTICS_CLIENT_KEY, () =>
    createStableClientId(),
  );
  if (apiKey) {
    config.headers.Authorization = `Bearer ${apiKey}`;
  }
  if (tenantId) {
    config.headers["x-tenant-id"] = tenantId;
  }
  config.headers["x-session-id"] = sessionId;
  config.headers["x-client-id"] = clientId;
  return config;
});

export interface IndicationListItem {
  id: string;
  name: string;
}

export interface RecommendedParams {
  indication_id: string;
  indication_name: string;
  source: string;
  confidence_score: number;
  ai_analysis_summary: string;
  pos: {
    phase1_to_phase2: number;
    phase2_to_phase3: number;
    phase3_to_nda: number;
    nda_to_approval: number;
  };
  cost_usd_m: {
    phase1: number;
    phase2: number;
    phase3: number;
    nda: number;
  };
  duration_months: {
    phase1: number;
    phase2: number;
    phase3: number;
    nda: number;
  };
  discount_rate: number;
}

export type FinancialsSchema = Financials;
export type PlatformSchema = Platform;
export type IndicationParamsSchema = IndicationParams;
export type IndicationSchema = Indication;
export type PipelineSchema = Pipeline;
export type EnterpriseSchema = EnterpriseInput;

export interface AIAnalysisDetail {
  summary: string;
  confidence: number;
  source: string;
  source_title?: string;
  source_year?: string;
  source_url?: string;
  reasoning: string;
}

export interface IndicationAnalysis {
  name: string;
  phase: Indication["phase"];
  params: any;
  ai_analysis: AIAnalysisDetail;
}

export interface PipelineAnalysis {
  name: string;
  indications: IndicationAnalysis[];
}

export interface CompanyAnalysisResponse {
  company_name: string;
  pipelines: PipelineAnalysis[];
  financials?: FinancialsSchema;
  platform?: PlatformSchema;
  // Server may attach metadata (sources, gap plan, etc.). Keep loose to avoid UI breakage.
  metadata?: any;
}

export interface AnalysisPlan {
  company_name: string;
  region: "GLOBAL" | "US" | "CN";
  sources: Array<{
    provider: string;
    request_preview: string;
    enabled: boolean;
    reason?: string;
  }>;
  models: Array<{
    provider: string;
    model?: string;
    enabled: boolean;
    reason?: string;
  }>;
}

export interface AnalyticsSummary {
  days: number;
  totalEvents: number;
  pageViews: number;
  testActions: number;
  uniqueUsers: number;
  uniqueSessions: number;
  byEventType: Array<{ eventType: AnalyticsEventType; count: number }>;
  topUsers: Array<{ userName: string; count: number }>;
}

export interface AnalyticsEventsResponse {
  days: number;
  count: number;
  events: AnalyticsEvent[];
}

export interface AnalysisMaterialDocument {
  id: string;
  title: string;
  sourceType: string;
  sourceRef?: string;
  publishedYear?: number;
  notes?: string;
  provider?: string;
  createdAt: string;
  snippets: Array<{
    id: string;
    content: string;
    pageStart?: number;
    pageEnd?: number;
    extractionMethod: "ai" | "manual";
    createdBy?: string;
    createdAt: string;
  }>;
}

export interface AnalysisMaterialsResponse {
  task_id: string;
  status: string;
  document_count: number;
  documents: AnalysisMaterialDocument[];
}

export interface GapFillCreateRequest {
  analysis_task_id: string;
  selected: Array<{
    paramKey: ReferenceParamKeyType;
    scopeLevel: "baseline" | "domain";
    indicationKey?: string;
  }>;
}

export interface AnalysisTaskResponse {
  task_id: string;
  status:
    | "awaiting_confirmation"
    | "queued"
    | "pending"
    | "processing"
    | "completed"
    | "failed";
  progress: number;
  current_step: string;
  result?: CompanyAnalysisResponse;
  plan?: AnalysisPlan;
  error?: string;
}

export interface AnalysisLineageResponse {
  task_id: string;
  status: string;
  data_lineage: any | null;
}

export interface ValuationTaskResponse {
  task_id: string;
  status: string;
  rnpv?: number;
  pipeline_results?: any[];
  final_valuation?: number;
  scenario?: string;
  inputs?: any;
}

export interface ValuationResponse {
  task_id: string;
  status: string;
  scenario?: string;
  tier?: string;
  final_valuation: number | null;
  currency?: string;
  unit?: string;
  value_modules?: any[];
  execution_time_seconds?: number | null;
  created_at: string;
  completed_at?: string | null;
  error_message?: string | null;
  pipeline_results?: Array<{
    pipeline_name: string;
    indication_name: string;
    rnpv: number;
    peak_sales: number;
    launch_year: number;
    loa: number;
    cash_flows: any[];
    sensitivity_analysis?: any[];
    sensitivity_2d?: {
      x_axis: {
        parameter: string;
        label: string;
        base_value: number;
        steps: number[];
      };
      y_axis: {
        parameter: string;
        label: string;
        base_value: number;
        steps: number[];
      };
      matrix: Array<{
        x_factor: number;
        x_value: number;
        y_factor: number;
        y_value: number;
        rnpv: number;
      }>;
    };
    scenarios?: {
      optimistic: { rnpv: number; peak_sales: number; cash_flows: any[] };
      pessimistic: { rnpv: number; peak_sales: number; cash_flows: any[] };
    };
  }>;
  platform_value?: number;
  net_cash?: number;
  inputs?: any;
  param_resolution?: Array<{
    pipeline: string;
    indication: string;
    params: Array<{
      paramKey: string;
      value: number;
      source: {
        kind: "project_input" | "reference" | "preset" | "missing";
        scopeLevel?: string;
        region?: string;
        version?: string;
        sourceType?: string;
        sourceRef?: string | null;
        evidenceDocumentId?: string | null;
        effectiveDate?: string;
        presetRule?: string;
        note?: string;
      };
    }>;
  }>;
  global_assumptions?: Array<{
    paramKey: "discount_rate" | "tax_rate" | "opex_rate";
    value: number;
    source: "override" | "reference" | "preset";
    region?: string;
    version?: string;
    sourceRef?: string | null;
    note?: string;
  }>;
  data_quality?: {
    unresolved_count: number;
    unresolved_params: Array<{
      pipeline: string;
      indication: string;
      paramKey: string;
      reason: string;
    }>;
    preset_count: number;
  };
  calculation_logic?: {
    formulas: string[];
    preset_rules: string[];
  };
}

export type DocumentSourceType =
  | "paper"
  | "report"
  | "regulatory"
  | "manual"
  | "other";
export type ReferenceParamKeyType = ReferenceParamKey;
export type ReferenceRegionType = ReferenceRegion;
export type ReferenceScopeType = ReferenceScope;

export type DocumentListItem = {
  id: string;
  title: string;
  sourceType: DocumentSourceType;
  sourceRef?: string;
  publishedYear?: number;
  sizeBytes: number;
  createdAt: string;
};

export type DocumentSnippetType = DocumentSnippet;
export type DocumentSnippetCreateType = DocumentSnippetCreate;
export type DocumentSnippetAutoExtractType = DocumentSnippetAutoExtract;
export type DocumentSnippetReviewType = DocumentSnippetReview;
export type ReferenceParamReviewLogType = ReferenceParamReviewLog;
export type KnowledgeItemType = KnowledgeItem;
export type KnowledgeItemCreateType = KnowledgeItemCreate;
export type KnowledgeChatSessionType = KnowledgeChatSession;
export type KnowledgeChatMessageType = KnowledgeChatMessage;
export type KnowledgeChatRequestType = KnowledgeChatRequest;
export type {
  Article,
  Company,
  CompanyAnalysis,
  Agent,
  AgentTask,
} from "@shared/schema";

type ApiSuccess<T> = { success: true; data: T };
type ApiFailure = {
  success: false;
  error: { message: string; code: string; details?: unknown };
};
export type ApiResponse<T> = ApiSuccess<T> | ApiFailure;

const unwrap = <T>(response: ApiResponse<T>): T => {
  if (!response.success) {
    throw new Error(response.error.message);
  }
  return response.data;
};

export const api = {
  trackAnalyticsEvent: async (payload: AnalyticsEventTrack): Promise<void> => {
    const { data } = await axiosInstance.post<ApiResponse<{ tracked: true }>>(
      "/analytics/events",
      {
        ...payload,
        userName: payload.userName || getStoredUserName(),
      },
    );
    unwrap(data);
  },

  getAnalyticsSummary: async (params?: {
    days?: number;
  }): Promise<AnalyticsSummary> => {
    const { data } = await axiosInstance.get<ApiResponse<AnalyticsSummary>>(
      "/analytics/summary",
      { params },
    );
    return unwrap(data);
  },

  getAnalyticsEvents: async (params?: {
    days?: number;
    limit?: number;
    eventType?: AnalyticsEventType;
    actorName?: string;
  }): Promise<AnalyticsEventsResponse> => {
    const { data } = await axiosInstance.get<
      ApiResponse<AnalyticsEventsResponse>
    >("/analytics/events", { params });
    return unwrap(data);
  },

  getIndications: async (): Promise<IndicationListItem[]> => {
    const { data } = await axiosInstance.get<ApiResponse<IndicationListItem[]>>(
      "/parameters/indications",
    );
    return unwrap(data);
  },

  getRecommendedParams: async (params: {
    indication_id: string;
    phase: string;
    custom_indication_name?: string;
  }): Promise<RecommendedParams> => {
    const { data } = await axiosInstance.post<ApiResponse<RecommendedParams>>(
      "/parameters/recommend",
      params,
    );
    return unwrap(data);
  },

  analyzeCompany: async (
    companyName: string,
    region?: "GLOBAL" | "US" | "CN",
  ): Promise<AnalysisTaskResponse> => {
    const { data } = await axiosInstance.post<
      ApiResponse<AnalysisTaskResponse>
    >("/parameters/analyze-company", { company_name: companyName, region });
    return unwrap(data);
  },

  confirmAnalysis: async (taskId: string): Promise<AnalysisTaskResponse> => {
    const { data } = await axiosInstance.post<
      ApiResponse<AnalysisTaskResponse>
    >(`/parameters/analyze-company/confirm/${taskId}`, {});
    return unwrap(data);
  },

  getAnalysisMaterials: async (
    taskId: string,
  ): Promise<AnalysisMaterialsResponse> => {
    const { data } = await axiosInstance.get<
      ApiResponse<AnalysisMaterialsResponse>
    >(`/parameters/analyze-company/materials/${taskId}`);
    return unwrap(data);
  },

  createGapFillTask: async (
    payload: GapFillCreateRequest,
  ): Promise<AnalysisTaskResponse> => {
    const { data } = await axiosInstance.post<
      ApiResponse<AnalysisTaskResponse>
    >("/parameters/gap-fill", payload);
    return unwrap(data);
  },

  confirmGapFillTask: async (taskId: string): Promise<AnalysisTaskResponse> => {
    const { data } = await axiosInstance.post<
      ApiResponse<AnalysisTaskResponse>
    >(`/parameters/gap-fill/confirm/${taskId}`, {});
    return unwrap(data);
  },

  getGapFillStatus: async (taskId: string): Promise<AnalysisTaskResponse> => {
    const { data } = await axiosInstance.get<ApiResponse<AnalysisTaskResponse>>(
      `/parameters/gap-fill/status/${taskId}`,
    );
    return unwrap(data);
  },

  getGapFillMaterials: async (
    taskId: string,
  ): Promise<AnalysisMaterialsResponse> => {
    const { data } = await axiosInstance.get<
      ApiResponse<AnalysisMaterialsResponse>
    >(`/parameters/gap-fill/materials/${taskId}`);
    return unwrap(data);
  },

  getAnalysisStatus: async (taskId: string): Promise<AnalysisTaskResponse> => {
    const { data } = await axiosInstance.get<ApiResponse<AnalysisTaskResponse>>(
      `/parameters/analyze-company/status/${taskId}`,
    );
    return unwrap(data);
  },

  getAnalysisLineage: async (
    taskId: string,
  ): Promise<AnalysisLineageResponse> => {
    const { data } = await axiosInstance.get<
      ApiResponse<AnalysisLineageResponse>
    >(`/parameters/analyze-company/lineage/${taskId}`);
    return unwrap(data);
  },

  createValuationTask: async (payload: any): Promise<ValuationTaskResponse> => {
    const parsed = EnterpriseInputSchema.safeParse(payload);
    if (!parsed.success) {
      const issues = parsed.error.issues.slice(0, 8).map((issue) => ({
        path: issue.path.join("."),
        message: issue.message,
        code: issue.code,
      }));
      const msg = issues
        .map((i) => (i.path ? `${i.path}: ${i.message}` : i.message))
        .join("; ");
      const err: any = new Error(
        msg ? `Invalid valuation payload: ${msg}` : "Invalid valuation payload",
      );
      err.code = "CLIENT_VALIDATION_ERROR";
      err.details = { issues };
      throw err;
    }
    const { data } = await axiosInstance.post<
      ApiResponse<ValuationTaskResponse>
    >("/valuation/submit", parsed.data);
    return unwrap(data);
  },

  recalculateValuation: async (
    payload: any,
  ): Promise<ValuationTaskResponse> => {
    const { data } = await axiosInstance.post<
      ApiResponse<ValuationTaskResponse>
    >("/valuation/recalculate", payload);
    return unwrap(data);
  },

  submitValuation: async (
    payload: EnterpriseSchema,
  ): Promise<ValuationTaskResponse> => {
    // Validate on the client to surface actionable errors before spending time on a round-trip.
    // This does NOT relax server validation; the server still enforces the same schema.
    const parsed = EnterpriseInputSchema.safeParse(payload);
    if (!parsed.success) {
      const issues = parsed.error.issues.slice(0, 8).map((issue) => ({
        path: issue.path.join("."),
        message: issue.message,
        code: issue.code,
      }));
      const msg = issues
        .map((i) => (i.path ? `${i.path}: ${i.message}` : i.message))
        .join("; ");
      const err: any = new Error(
        msg ? `Invalid valuation payload: ${msg}` : "Invalid valuation payload",
      );
      err.code = "CLIENT_VALIDATION_ERROR";
      err.details = { issues };
      throw err;
    }

    const { data } = await axiosInstance.post<
      ApiResponse<ValuationTaskResponse>
    >("/valuation/submit", parsed.data);
    return unwrap(data);
  },

  getValuationResult: async (taskId: string): Promise<ValuationResponse> => {
    const { data } = await axiosInstance.get<ApiResponse<ValuationResponse>>(
      `/valuation/results/${taskId}`,
    );
    return unwrap(data);
  },

  getTasks: async (): Promise<
    Array<{
      task_id: string;
      status: string;
      created_at: string;
      inputs: any;
      final_valuation: number | null;
      currency: string;
    }>
  > => {
    const { data } = await axiosInstance.get<
      ApiResponse<
        Array<{
          task_id: string;
          status: string;
          created_at: string;
          inputs: any;
          final_valuation: number | null;
          currency: string;
        }>
      >
    >("/valuation/tasks");
    return unwrap(data);
  },

  deleteValuationTask: async (taskId: string): Promise<void> => {
    await axiosInstance.delete<ApiResponse<{ success: true }>>(
      `/valuation/tasks/${taskId}`,
    );
  },

  exportValuationReport: async (
    taskId: string,
    companyName: string,
  ): Promise<void> => {
    const response = await axiosInstance.get(`/valuation/export/${taskId}`, {
      responseType: "blob",
    });

    const url = window.URL.createObjectURL(new Blob([response.data]));
    const disposition = response.headers["content-disposition"] as
      | string
      | undefined;
    const fallbackName = `Valuation_Report_${companyName}_${taskId.substring(0, 8)}.csv`;
    const matched = disposition?.match(/filename=\"?([^\";]+)\"?/i);
    const fileName = matched?.[1] || fallbackName;
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", fileName);
    document.body.appendChild(link);
    link.click();
    link.remove();
  },

  listDocuments: async (): Promise<DocumentListItem[]> => {
    const { data } =
      await axiosInstance.get<ApiResponse<DocumentListItem[]>>("/documents");
    return unwrap(data);
  },

  uploadDocument: async (params: {
    file: File;
    title?: string;
    sourceType: DocumentSourceType;
    sourceRef?: string;
    publishedYear?: number;
    notes?: string;
  }): Promise<{
    id: string;
    title: string;
    sourceType: DocumentSourceType;
    publishedYear?: number;
    createdAt: string;
  }> => {
    const form = new FormData();
    form.append("file", params.file);
    if (params.title) form.append("title", params.title);
    form.append("sourceType", params.sourceType);
    if (params.sourceRef) form.append("sourceRef", params.sourceRef);
    if (params.publishedYear != null)
      form.append("publishedYear", String(params.publishedYear));
    if (params.notes) form.append("notes", params.notes);

    const { data } = await axiosInstance.post<ApiResponse<any>>(
      "/documents/upload",
      form,
      {
        // Let the browser set proper boundary; axios will handle it.
        headers: { "Content-Type": "multipart/form-data" },
      },
    );
    return unwrap(data);
  },

  documentDownloadUrl: (id: string) =>
    `${API_BASE_URL}/documents/${id}/download`,
  listDocumentSnippets: async (
    documentId: string,
  ): Promise<DocumentSnippetType[]> => {
    const { data } = await axiosInstance.get<
      ApiResponse<DocumentSnippetType[]>
    >(`/documents/${documentId}/snippets`);
    return unwrap(data);
  },
  createDocumentSnippet: async (
    payload: DocumentSnippetCreateType,
  ): Promise<DocumentSnippetType> => {
    const { data } = await axiosInstance.post<ApiResponse<DocumentSnippetType>>(
      `/documents/${payload.documentId}/snippets`,
      payload,
    );
    return unwrap(data);
  },
  autoExtractDocumentSnippets: async (
    documentId: string,
    payload: DocumentSnippetAutoExtractType = { maxSnippets: 8, force: false },
  ): Promise<DocumentSnippetType[]> => {
    const { data } = await axiosInstance.post<
      ApiResponse<DocumentSnippetType[]>
    >(`/documents/${documentId}/snippets/auto-extract`, payload);
    return unwrap(data);
  },
  reviewDocumentSnippet: async (
    documentId: string,
    snippetId: string,
    payload: DocumentSnippetReviewType,
  ): Promise<DocumentSnippetType> => {
    const { data } = await axiosInstance.post<ApiResponse<DocumentSnippetType>>(
      `/documents/${documentId}/snippets/${snippetId}/review`,
      payload,
    );
    return unwrap(data);
  },

  listReferenceParams: async (filters?: {
    scopeLevel?: ReferenceScopeType;
    region?: ReferenceRegionType;
    paramKey?: ReferenceParamKeyType;
    indicationKey?: string;
    projectId?: string;
    relationType?: "company" | "pipeline";
    logicType?:
      | "manual_entry"
      | "api_ingest"
      | "model_estimate"
      | "model_arbitration"
      | "preset_rule"
      | "document_extract"
      | "other";
    status?: "pending" | "approved" | "rejected";
  }): Promise<ReferenceParam[]> => {
    const { data } = await axiosInstance.get<ApiResponse<ReferenceParam[]>>(
      "/reference-params",
      {
        params: filters,
      },
    );
    return unwrap(data);
  },

  getAnalysisSnapshots: async (
    taskId: string,
  ): Promise<{
    task_id: string;
    status: string;
    count: number;
    manifest: Array<{
      snapshot_id: string;
      kind: "source" | "model";
      provider?: string;
      query_id?: string;
      pipeline?: string;
      indication?: string;
      created_at: string;
    }>;
  }> => {
    const { data } = await axiosInstance.get<ApiResponse<any>>(
      `/parameters/analyze-company/snapshots/${taskId}`,
    );
    return unwrap(data);
  },

  analysisSnapshotDownloadUrl: (taskId: string, snapshotId: string) =>
    `${API_BASE_URL}/parameters/analyze-company/snapshots/${taskId}/${snapshotId}/download`,

  createReferenceParam: async (
    payload: ReferenceParamCreate,
  ): Promise<ReferenceParam> => {
    const { data } = await axiosInstance.post<ApiResponse<ReferenceParam>>(
      "/reference-params",
      payload,
    );
    return unwrap(data);
  },
  approveReferenceParam: async (
    id: string,
    params: { approvedBy: string; lock?: boolean },
  ): Promise<ReferenceParam> => {
    const { data } = await axiosInstance.post<ApiResponse<ReferenceParam>>(
      `/reference-params/${id}/approve`,
      params,
    );
    return unwrap(data);
  },
  rejectReferenceParam: async (
    id: string,
    params: { rejectedReason: string; reviewedBy: string },
  ): Promise<ReferenceParam> => {
    const { data } = await axiosInstance.post<ApiResponse<ReferenceParam>>(
      `/reference-params/${id}/reject`,
      params,
    );
    return unwrap(data);
  },
  lockReferenceParam: async (
    id: string,
    params: {
      locked: boolean;
      lockedBy: string;
      comment?: string;
      unlockReason?: string;
    },
  ): Promise<ReferenceParam> => {
    const { data } = await axiosInstance.post<ApiResponse<ReferenceParam>>(
      `/reference-params/${id}/lock`,
      params,
    );
    return unwrap(data);
  },
  listReferenceParamReviewLogs: async (
    id: string,
  ): Promise<ReferenceParamReviewLogType[]> => {
    const { data } = await axiosInstance.get<
      ApiResponse<ReferenceParamReviewLogType[]>
    >(`/reference-params/${id}/review-logs`);
    return unwrap(data);
  },

  listKnowledgeItems: async (filters?: {
    status?: "candidate" | "confirmed" | "published";
    projectId?: string;
    q?: string;
  }): Promise<KnowledgeItemType[]> => {
    const { data } = await axiosInstance.get<ApiResponse<KnowledgeItemType[]>>(
      "/knowledge/items",
      {
        params: filters,
      },
    );
    return unwrap(data);
  },

  createKnowledgeItem: async (
    payload: KnowledgeItemCreateType,
  ): Promise<KnowledgeItemType> => {
    const { data } = await axiosInstance.post<ApiResponse<KnowledgeItemType>>(
      "/knowledge/items",
      payload,
    );
    return unwrap(data);
  },

  confirmKnowledgeItem: async (
    id: string,
    actor: string,
  ): Promise<KnowledgeItemType> => {
    const { data } = await axiosInstance.post<ApiResponse<KnowledgeItemType>>(
      `/knowledge/items/${id}/confirm`,
      { actor },
    );
    return unwrap(data);
  },

  publishKnowledgeItem: async (
    id: string,
    actor: string,
  ): Promise<KnowledgeItemType> => {
    const { data } = await axiosInstance.post<ApiResponse<KnowledgeItemType>>(
      `/knowledge/items/${id}/publish`,
      { actor },
    );
    return unwrap(data);
  },

  listKnowledgeChatSessions: async (): Promise<KnowledgeChatSessionType[]> => {
    const { data } = await axiosInstance.get<
      ApiResponse<KnowledgeChatSessionType[]>
    >("/knowledge/chat/sessions");
    return unwrap(data);
  },

  listKnowledgeChatMessages: async (
    sessionId: string,
  ): Promise<KnowledgeChatMessageType[]> => {
    const { data } = await axiosInstance.get<
      ApiResponse<KnowledgeChatMessageType[]>
    >(`/knowledge/chat/sessions/${sessionId}/messages`);
    return unwrap(data);
  },

  sendKnowledgeChatMessage: async (
    payload: KnowledgeChatRequestType,
  ): Promise<{
    session: KnowledgeChatSessionType;
    message: KnowledgeChatMessageType;
  }> => {
    const { data } = await axiosInstance.post<
      ApiResponse<{
        session: KnowledgeChatSessionType;
        message: KnowledgeChatMessageType;
      }>
    >("/knowledge/chat", payload);
    return unwrap(data);
  },

  listArticles: async (params?: {
    page?: number;
    limit?: number;
    categoryId?: string;
    status?: string;
    search?: string;
  }): Promise<{
    articles: Article[];
    pagination: {
      page: number;
      limit: number;
      total: number;
      totalPages: number;
    };
  }> => {
    const { data } = await axiosInstance.get<
      ApiResponse<{
        articles: Article[];
        pagination: {
          page: number;
          limit: number;
          total: number;
          totalPages: number;
        };
      }>
    >("/content/articles", { params });
    return unwrap(data);
  },

  getArticle: async (id: string): Promise<Article> => {
    const { data } = await axiosInstance.get<ApiResponse<Article>>(
      `/content/articles/${id}`,
    );
    return unwrap(data);
  },

  createArticle: async (payload: ArticleCreate): Promise<Article> => {
    const { data } = await axiosInstance.post<ApiResponse<Article>>(
      "/content/articles",
      payload,
    );
    return unwrap(data);
  },

  updateArticle: async (
    id: string,
    payload: Partial<ArticleCreate>,
  ): Promise<Article> => {
    const { data } = await axiosInstance.put<ApiResponse<Article>>(
      `/content/articles/${id}`,
      payload,
    );
    return unwrap(data);
  },

  deleteArticle: async (id: string): Promise<void> => {
    await axiosInstance.delete<ApiResponse<void>>(`/content/articles/${id}`);
  },

  listCategories: async (): Promise<Category[]> => {
    const { data } = await axiosInstance.get<ApiResponse<Category[]>>(
      "/content/categories",
    );
    return unwrap(data);
  },

  createCategory: async (payload: {
    name: string;
    description?: string;
  }): Promise<Category> => {
    const { data } = await axiosInstance.post<ApiResponse<Category>>(
      "/content/categories",
      payload,
    );
    return unwrap(data);
  },

  listTags: async (): Promise<Tag[]> => {
    const { data } =
      await axiosInstance.get<ApiResponse<Tag[]>>("/content/tags");
    return unwrap(data);
  },

  createTag: async (payload: {
    name: string;
    description?: string;
  }): Promise<Tag> => {
    const { data } = await axiosInstance.post<ApiResponse<Tag>>(
      "/content/tags",
      payload,
    );
    return unwrap(data);
  },

  listCompanies: async (params?: {
    page?: number;
    limit?: number;
    industry?: string;
    search?: string;
  }): Promise<{
    companies: Company[];
    pagination: {
      page: number;
      limit: number;
      total: number;
      totalPages: number;
    };
  }> => {
    const { data } = await axiosInstance.get<
      ApiResponse<{
        companies: Company[];
        pagination: {
          page: number;
          limit: number;
          total: number;
          totalPages: number;
        };
      }>
    >("/research/companies", { params });
    return unwrap(data);
  },

  getCompany: async (
    id: string,
  ): Promise<Company & { companyAnalyses: CompanyAnalysis[] }> => {
    const { data } = await axiosInstance.get<
      ApiResponse<Company & { companyAnalyses: CompanyAnalysis[] }>
    >(`/research/companies/${id}`);
    return unwrap(data);
  },

  createCompany: async (payload: CompanyCreate): Promise<Company> => {
    const { data } = await axiosInstance.post<ApiResponse<Company>>(
      "/research/companies",
      payload,
    );
    return unwrap(data);
  },

  updateCompany: async (
    id: string,
    payload: Partial<CompanyCreate>,
  ): Promise<Company> => {
    const { data } = await axiosInstance.put<ApiResponse<Company>>(
      `/research/companies/${id}`,
      payload,
    );
    return unwrap(data);
  },

  deleteCompany: async (id: string): Promise<void> => {
    await axiosInstance.delete<ApiResponse<void>>(`/research/companies/${id}`);
  },

  listCompanyAnalyses: async (
    companyId: string,
    params?: { page?: number; limit?: number; status?: string },
  ): Promise<{
    analyses: CompanyAnalysis[];
    pagination: {
      page: number;
      limit: number;
      total: number;
      totalPages: number;
    };
  }> => {
    const { data } = await axiosInstance.get<
      ApiResponse<{
        analyses: CompanyAnalysis[];
        pagination: {
          page: number;
          limit: number;
          total: number;
          totalPages: number;
        };
      }>
    >(`/research/companies/${companyId}/analyses`, { params });
    return unwrap(data);
  },

  createCompanyAnalysis: async (
    companyId: string,
    payload: Omit<CompanyAnalysisCreate, "companyId">,
  ): Promise<CompanyAnalysis> => {
    const { data } = await axiosInstance.post<ApiResponse<CompanyAnalysis>>(
      `/research/companies/${companyId}/analyses`,
      payload,
    );
    return unwrap(data);
  },

  getCompanyAnalysis: async (
    id: string,
  ): Promise<CompanyAnalysis & { company: Company }> => {
    const { data } = await axiosInstance.get<
      ApiResponse<CompanyAnalysis & { company: Company }>
    >(`/research/company-analyses/${id}`);
    return unwrap(data);
  },

  listAgents: async (params?: {
    type?: string;
    status?: string;
  }): Promise<Agent[]> => {
    const { data } = await axiosInstance.get<ApiResponse<Agent[]>>(
      "/agents/agents",
      { params },
    );
    return unwrap(data);
  },

  getAgent: async (
    id: string,
  ): Promise<Agent & { agentTasks: AgentTask[] }> => {
    const { data } = await axiosInstance.get<
      ApiResponse<Agent & { agentTasks: AgentTask[] }>
    >(`/agents/agents/${id}`);
    return unwrap(data);
  },

  createAgent: async (payload: AgentCreate): Promise<Agent> => {
    const { data } = await axiosInstance.post<ApiResponse<Agent>>(
      "/agents/agents",
      payload,
    );
    return unwrap(data);
  },

  updateAgent: async (
    id: string,
    payload: Partial<AgentCreate>,
  ): Promise<Agent> => {
    const { data } = await axiosInstance.put<ApiResponse<Agent>>(
      `/agents/agents/${id}`,
      payload,
    );
    return unwrap(data);
  },

  deleteAgent: async (id: string): Promise<void> => {
    await axiosInstance.delete<ApiResponse<void>>(`/agents/agents/${id}`);
  },

  listAgentTasks: async (params?: {
    page?: number;
    limit?: number;
    agentId?: string;
    status?: string;
    priority?: string;
  }): Promise<{
    tasks: (AgentTask & { agent: Agent })[];
    pagination: {
      page: number;
      limit: number;
      total: number;
      totalPages: number;
    };
  }> => {
    const { data } = await axiosInstance.get<
      ApiResponse<{
        tasks: (AgentTask & { agent: Agent })[];
        pagination: {
          page: number;
          limit: number;
          total: number;
          totalPages: number;
        };
      }>
    >("/agents/agent-tasks", { params });
    return unwrap(data);
  },

  getAgentTask: async (
    id: string,
  ): Promise<AgentTask & { agent: Agent; childTasks: AgentTask[] }> => {
    const { data } = await axiosInstance.get<
      ApiResponse<AgentTask & { agent: Agent; childTasks: AgentTask[] }>
    >(`/agents/agent-tasks/${id}`);
    return unwrap(data);
  },

  createAgentTask: async (payload: AgentTaskCreate): Promise<AgentTask> => {
    const { data } = await axiosInstance.post<ApiResponse<AgentTask>>(
      "/agents/agent-tasks",
      payload,
    );
    return unwrap(data);
  },

  updateAgentTask: async (
    id: string,
    payload: Partial<{
      status?: string;
      resultData?: any;
      errorMessage?: string;
      progress?: number;
      metadata?: any;
    }>,
  ): Promise<AgentTask> => {
    const { data } = await axiosInstance.put<ApiResponse<AgentTask>>(
      `/agents/agent-tasks/${id}`,
      payload,
    );
    return unwrap(data);
  },

  deleteAgentTask: async (id: string): Promise<void> => {
    await axiosInstance.delete<ApiResponse<void>>(`/agents/agent-tasks/${id}`);
  },

  getKnowledgeGraphOverview: async (): Promise<{
    overview: {
      companies: number;
      drugs: number;
      clinicalTrials: number;
      transactions: number;
      totalEntities: number;
    };
  }> => {
    const { data } = await axiosInstance.get<ApiResponse<any>>(
      "/knowledge-graph/overview",
    );
    return unwrap(data);
  },

  getKnowledgeGraphNetwork: async (params?: {
    limit?: number;
  }): Promise<{
    nodes: Array<{ id: string; label: string; type: string; data?: any }>;
    links: Array<{
      source: string;
      target: string;
      type: string;
      label?: string;
    }>;
  }> => {
    const { data } = await axiosInstance.get<ApiResponse<any>>(
      "/knowledge-graph/network",
      { params },
    );
    return unwrap(data);
  },

  getEntityRelations: async (
    entityId: string,
  ): Promise<{
    entity: { type: string; data: any };
    relations: Array<{
      type: string;
      target: { id: string; label: string; type: string };
    }>;
  }> => {
    const { data } = await axiosInstance.get<ApiResponse<any>>(
      `/knowledge-graph/entity/${entityId}/relations`,
    );
    return unwrap(data);
  },

  listDrugs: async (params?: {
    page?: number;
    limit?: number;
    companyId?: string;
    drugType?: string;
    search?: string;
  }): Promise<{
    drugs: any[];
    pagination: {
      page: number;
      limit: number;
      total: number;
      totalPages: number;
    };
  }> => {
    const { data } = await axiosInstance.get<ApiResponse<any>>("/drugs", {
      params,
    });
    return unwrap(data);
  },

  getDrug: async (id: string): Promise<any> => {
    const { data } = await axiosInstance.get<ApiResponse<any>>(`/drugs/${id}`);
    return unwrap(data);
  },

  createDrug: async (payload: any): Promise<any> => {
    const { data } = await axiosInstance.post<ApiResponse<any>>(
      "/drugs",
      payload,
    );
    return unwrap(data);
  },

  updateDrug: async (id: string, payload: any): Promise<any> => {
    const { data } = await axiosInstance.put<ApiResponse<any>>(
      `/drugs/${id}`,
      payload,
    );
    return unwrap(data);
  },

  deleteDrug: async (id: string): Promise<void> => {
    await axiosInstance.delete<ApiResponse<void>>(`/drugs/${id}`);
  },

  listClinicalTrials: async (params?: {
    page?: number;
    limit?: number;
    drugId?: string;
    sponsorId?: string;
    phase?: string;
    status?: string;
    search?: string;
  }): Promise<{
    clinicalTrials: any[];
    pagination: {
      page: number;
      limit: number;
      total: number;
      totalPages: number;
    };
  }> => {
    const { data } = await axiosInstance.get<ApiResponse<any>>(
      "/clinical-trials",
      { params },
    );
    return unwrap(data);
  },

  getClinicalTrial: async (id: string): Promise<any> => {
    const { data } = await axiosInstance.get<ApiResponse<any>>(
      `/clinical-trials/${id}`,
    );
    return unwrap(data);
  },

  createClinicalTrial: async (payload: any): Promise<any> => {
    const { data } = await axiosInstance.post<ApiResponse<any>>(
      "/clinical-trials",
      payload,
    );
    return unwrap(data);
  },

  updateClinicalTrial: async (id: string, payload: any): Promise<any> => {
    const { data } = await axiosInstance.put<ApiResponse<any>>(
      `/clinical-trials/${id}`,
      payload,
    );
    return unwrap(data);
  },

  deleteClinicalTrial: async (id: string): Promise<void> => {
    await axiosInstance.delete<ApiResponse<void>>(`/clinical-trials/${id}`);
  },

  listTransactions: async (params?: {
    page?: number;
    limit?: number;
    buyerId?: string;
    sellerId?: string;
    drugId?: string;
    transactionType?: string;
    search?: string;
  }): Promise<{
    transactions: any[];
    pagination: {
      page: number;
      limit: number;
      total: number;
      totalPages: number;
    };
  }> => {
    const { data } = await axiosInstance.get<ApiResponse<any>>(
      "/transactions",
      { params },
    );
    return unwrap(data);
  },

  getTransaction: async (id: string): Promise<any> => {
    const { data } = await axiosInstance.get<ApiResponse<any>>(
      `/transactions/${id}`,
    );
    return unwrap(data);
  },

  createTransaction: async (payload: any): Promise<any> => {
    const { data } = await axiosInstance.post<ApiResponse<any>>(
      "/transactions",
      payload,
    );
    return unwrap(data);
  },

  updateTransaction: async (id: string, payload: any): Promise<any> => {
    const { data } = await axiosInstance.put<ApiResponse<any>>(
      `/transactions/${id}`,
      payload,
    );
    return unwrap(data);
  },

  deleteTransaction: async (id: string): Promise<void> => {
    await axiosInstance.delete<ApiResponse<void>>(`/transactions/${id}`);
  },

  findKnowledgeGraphPaths: async (params: {
    fromId: string;
    toId: string;
    maxDepth?: number;
  }): Promise<{
    paths: Array<{
      steps: Array<{ id: string; type?: string; relation?: string }>;
      length: number;
    }>;
    totalFound: number;
    maxDepth: number;
  }> => {
    const { data } = await axiosInstance.get<ApiResponse<any>>(
      "/knowledge-graph/paths",
      { params },
    );
    return unwrap(data);
  },

  getKnowledgeGraphSubgraph: async (params: {
    entityId: string;
    depth?: number;
  }): Promise<{
    centerEntity: { id: string; type: string };
    nodes: Array<{ id: string; label: string; type: string; data?: any }>;
    links: Array<{
      source: string;
      target: string;
      type: string;
      label?: string;
    }>;
    depth: number;
  }> => {
    const { data } = await axiosInstance.get<ApiResponse<any>>(
      "/knowledge-graph/subgraph",
      { params },
    );
    return unwrap(data);
  },

  searchKnowledgeGraph: async (params: {
    q: string;
    type?: string;
    limit?: number;
  }): Promise<{
    results: Array<{ id: string; type: string; label: string; data?: any }>;
    total: number;
    query: string;
  }> => {
    const { data } = await axiosInstance.get<ApiResponse<any>>(
      "/knowledge-graph/search",
      { params },
    );
    return unwrap(data);
  },

  listWeChatSchedules: async (): Promise<
    Array<{
      scheduleTaskId: string;
      status: string;
      errorMessage?: string;
      updatedAt: string;
      dataSource: {
        id: string;
        name: string;
        status: string;
        type: string;
        ghid?: string;
        apiUrl?: string;
        apiKeyMasked?: string;
        lastSyncAt?: string;
        lastSyncStatus?: string;
      };
      schedule: {
        frequency: "daily";
        hourUTC: number;
        minuteUTC: number;
        enabled: boolean;
        lastRunDate?: string;
        groupIds?: string[];
      };
      groupIds?: string[];
    }>
  > => {
    const { data } = await axiosInstance.get<ApiResponse<any>>(
      "/wechat-source/schedules",
    );
    return unwrap(data);
  },

  configureWeChatSchedule: async (payload: {
    name: string;
    sourceId?: string;
    ghid: string;
    apiUrl: string;
    apiKey: string;
    hourUTC: number;
    minuteUTC: number;
    enabled: boolean;
    groupIds?: string[];
  }): Promise<any> => {
    const { data } = await axiosInstance.post<ApiResponse<any>>(
      "/wechat-source/schedules",
      payload,
    );
    return unwrap(data);
  },

  runWeChatScheduleNow: async (scheduleTaskId: string): Promise<any> => {
    const { data } = await axiosInstance.post<ApiResponse<any>>(
      `/wechat-source/schedules/${scheduleTaskId}/run-now`,
      {},
    );
    return unwrap(data);
  },

  listWeChatScheduleRuns: async (
    limit = 50,
  ): Promise<
    Array<{
      runTaskId: string;
      dataSourceId: string;
      dataSourceName: string;
      status: string;
      progress: number;
      totalItems: number;
      processedItems: number;
      failedItems: number;
      errorMessage?: string;
      resultSummary?: any;
      startedAt?: string;
      completedAt?: string;
      createdAt: string;
    }>
  > => {
    const { data } = await axiosInstance.get<ApiResponse<any>>(
      "/wechat-source/schedules/runs",
      {
        params: { limit },
      },
    );
    return unwrap(data);
  },

  listWeChatGroups: async (): Promise<any> => {
    const { data } = await axiosInstance.get<ApiResponse<any>>("/wechat-groups");
    return unwrap(data);
  },

  createWeChatGroup: async (payload: {
    name: string;
    description?: string;
    ghids: string[];
    sortOrder?: number;
    enabled?: boolean;
  }): Promise<any> => {
    const { data } = await axiosInstance.post<ApiResponse<any>>(
      "/wechat-groups",
      payload
    );
    return unwrap(data);
  },

  updateWeChatGroup: async (groupId: string, payload: {
    name?: string;
    description?: string;
    ghids?: string[];
    sortOrder?: number;
    enabled?: boolean;
  }): Promise<any> => {
    const { data } = await axiosInstance.put<ApiResponse<any>>(
      `/wechat-groups/${groupId}`,
      payload
    );
    return unwrap(data);
  },

  deleteWeChatGroup: async (groupId: string): Promise<any> => {
    const { data } = await axiosInstance.delete<ApiResponse<any>>(
      `/wechat-groups/${groupId}`
    );
    return unwrap(data);
  },

  crawlWeChatGroup: async (groupId: string): Promise<any> => {
    const { data } = await axiosInstance.post<ApiResponse<any>>(
      `/wechat-groups/${groupId}/crawl`
    );
    return unwrap(data);
  },

  listWeChatArticles: async (params?: {
    groupId?: string;
    ghid?: string;
    limit?: number;
    offset?: number;
  }): Promise<any> => {
    const { data } = await axiosInstance.get<ApiResponse<any>>("/wechat-articles", { params });
    return unwrap(data);
  },

  resolveCompanyGoverned: async (payload: {
    name: string;
    aliases?: string[];
    anchors?: {
      unifiedCode?: string;
      stockCode?: string;
      stockExchange?: string;
      officialWebsiteDomain?: string;
      region?: string;
    };
  }): Promise<any> => {
    const { data } = await axiosInstance.post<ApiResponse<any>>(
      "/entity-resolution/company/governed",
      payload,
    );
    return unwrap(data);
  },

  runContentWorkflow: async (payload: {
    topic: string;
    format:
      | "long_article"
      | "short_graphic_post"
      | "podcast_single_host"
      | "podcast_dual_host";
    mode?: "research" | "disclosure";
    audience?: string;
    objective?: string;
    sourceMaterials?: Array<{
      title: string;
      excerpt: string;
      sourceRef?: string;
    }>;
  }): Promise<any> => {
    const { data } = await axiosInstance.post<ApiResponse<any>>(
      "/content-studio/workflow/run",
      payload,
    );
    return unwrap(data);
  },

  listContentTemplates: async (): Promise<any[]> => {
    const { data } = await axiosInstance.get<ApiResponse<any[]>>(
      "/content-studio/templates",
    );
    return unwrap(data);
  },

  contentClaimCheck: async (payload: {
    claims: Array<{
      text: string;
      evidences?: Array<{ excerpt: string; sourceRef?: string }>;
    }>;
  }): Promise<any> => {
    const { data } = await axiosInstance.post<ApiResponse<any>>(
      "/content-studio/claim-check",
      payload,
    );
    return unwrap(data);
  },
};
