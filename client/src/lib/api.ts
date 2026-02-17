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
  KnowledgeChatRequest
} from "@shared/schema";

const API_BASE_URL = "/api/v1";

const axiosInstance = axios.create({
  baseURL: API_BASE_URL,
  timeout: 60000,
  headers: {
    "Content-Type": "application/json"
  }
});

const ANALYTICS_SESSION_KEY = "analytics_session_id";
const ANALYTICS_CLIENT_KEY = "analytics_client_id";

const createStableClientId = () => {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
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
  const apiKey = localStorage.getItem("api_key") || localStorage.getItem("token");
  const tenantId = localStorage.getItem("tenant_id");
  const sessionId = ensureStorageValue(ANALYTICS_SESSION_KEY, () => createStableClientId());
  const clientId = ensureStorageValue(ANALYTICS_CLIENT_KEY, () => createStableClientId());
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
  sources: Array<{ provider: string; request_preview: string; enabled: boolean; reason?: string }>;
  models: Array<{ provider: string; model?: string; enabled: boolean; reason?: string }>;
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
  status: "awaiting_confirmation" | "queued" | "pending" | "processing" | "completed" | "failed";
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
      x_axis: { parameter: string; label: string; base_value: number; steps: number[] };
      y_axis: { parameter: string; label: string; base_value: number; steps: number[] };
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
    unresolved_params: Array<{ pipeline: string; indication: string; paramKey: string; reason: string }>;
    preset_count: number;
  };
  calculation_logic?: {
    formulas: string[];
    preset_rules: string[];
  };
}

export type DocumentSourceType = "paper" | "report" | "regulatory" | "manual" | "other";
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

type ApiSuccess<T> = { success: true; data: T };
type ApiFailure = { success: false; error: { message: string; code: string; details?: unknown } };
export type ApiResponse<T> = ApiSuccess<T> | ApiFailure;

const unwrap = <T>(response: ApiResponse<T>): T => {
  if (!response.success) {
    throw new Error(response.error.message);
  }
  return response.data;
};

export const api = {
  trackAnalyticsEvent: async (payload: AnalyticsEventTrack): Promise<void> => {
    const { data } = await axiosInstance.post<ApiResponse<{ tracked: true }>>("/analytics/events", {
      ...payload,
      userName: payload.userName || getStoredUserName()
    });
    unwrap(data);
  },

  getAnalyticsSummary: async (params?: { days?: number }): Promise<AnalyticsSummary> => {
    const { data } = await axiosInstance.get<ApiResponse<AnalyticsSummary>>("/analytics/summary", { params });
    return unwrap(data);
  },

  getAnalyticsEvents: async (params?: {
    days?: number;
    limit?: number;
    eventType?: AnalyticsEventType;
    actorName?: string;
  }): Promise<AnalyticsEventsResponse> => {
    const { data } = await axiosInstance.get<ApiResponse<AnalyticsEventsResponse>>("/analytics/events", { params });
    return unwrap(data);
  },

  getIndications: async (): Promise<IndicationListItem[]> => {
    const { data } = await axiosInstance.get<ApiResponse<IndicationListItem[]>>(
      "/parameters/indications"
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
      params
    );
    return unwrap(data);
  },

  analyzeCompany: async (companyName: string, region?: "GLOBAL" | "US" | "CN"): Promise<AnalysisTaskResponse> => {
    const { data } = await axiosInstance.post<ApiResponse<AnalysisTaskResponse>>(
      "/parameters/analyze-company",
      { company_name: companyName, region }
    );
    return unwrap(data);
  },

  confirmAnalysis: async (taskId: string): Promise<AnalysisTaskResponse> => {
    const { data } = await axiosInstance.post<ApiResponse<AnalysisTaskResponse>>(
      `/parameters/analyze-company/confirm/${taskId}`,
      {}
    );
    return unwrap(data);
  },

  getAnalysisMaterials: async (taskId: string): Promise<AnalysisMaterialsResponse> => {
    const { data } = await axiosInstance.get<ApiResponse<AnalysisMaterialsResponse>>(
      `/parameters/analyze-company/materials/${taskId}`
    );
    return unwrap(data);
  },

  createGapFillTask: async (payload: GapFillCreateRequest): Promise<AnalysisTaskResponse> => {
    const { data } = await axiosInstance.post<ApiResponse<AnalysisTaskResponse>>(
      "/parameters/gap-fill",
      payload
    );
    return unwrap(data);
  },

  confirmGapFillTask: async (taskId: string): Promise<AnalysisTaskResponse> => {
    const { data } = await axiosInstance.post<ApiResponse<AnalysisTaskResponse>>(
      `/parameters/gap-fill/confirm/${taskId}`,
      {}
    );
    return unwrap(data);
  },

  getGapFillStatus: async (taskId: string): Promise<AnalysisTaskResponse> => {
    const { data } = await axiosInstance.get<ApiResponse<AnalysisTaskResponse>>(
      `/parameters/gap-fill/status/${taskId}`
    );
    return unwrap(data);
  },

  getGapFillMaterials: async (taskId: string): Promise<AnalysisMaterialsResponse> => {
    const { data } = await axiosInstance.get<ApiResponse<AnalysisMaterialsResponse>>(
      `/parameters/gap-fill/materials/${taskId}`
    );
    return unwrap(data);
  },

  getAnalysisStatus: async (taskId: string): Promise<AnalysisTaskResponse> => {
    const { data } = await axiosInstance.get<ApiResponse<AnalysisTaskResponse>>(
      `/parameters/analyze-company/status/${taskId}`
    );
    return unwrap(data);
  },

  getAnalysisLineage: async (taskId: string): Promise<AnalysisLineageResponse> => {
    const { data } = await axiosInstance.get<ApiResponse<AnalysisLineageResponse>>(
      `/parameters/analyze-company/lineage/${taskId}`
    );
    return unwrap(data);
  },

  createValuationTask: async (payload: any): Promise<ValuationTaskResponse> => {
    const parsed = EnterpriseInputSchema.safeParse(payload);
    if (!parsed.success) {
      const issues = parsed.error.issues.slice(0, 8).map((issue) => ({
        path: issue.path.join("."),
        message: issue.message,
        code: issue.code
      }));
      const msg = issues.map((i) => (i.path ? `${i.path}: ${i.message}` : i.message)).join("; ");
      const err: any = new Error(msg ? `Invalid valuation payload: ${msg}` : "Invalid valuation payload");
      err.code = "CLIENT_VALIDATION_ERROR";
      err.details = { issues };
      throw err;
    }
    const { data } = await axiosInstance.post<ApiResponse<ValuationTaskResponse>>(
      "/valuation/submit",
      parsed.data
    );
    return unwrap(data);
  },

  recalculateValuation: async (payload: any): Promise<ValuationTaskResponse> => {
    const { data } = await axiosInstance.post<ApiResponse<ValuationTaskResponse>>(
      "/valuation/recalculate",
      payload
    );
    return unwrap(data);
  },

  submitValuation: async (payload: EnterpriseSchema): Promise<ValuationTaskResponse> => {
    // Validate on the client to surface actionable errors before spending time on a round-trip.
    // This does NOT relax server validation; the server still enforces the same schema.
    const parsed = EnterpriseInputSchema.safeParse(payload);
    if (!parsed.success) {
      const issues = parsed.error.issues.slice(0, 8).map((issue) => ({
        path: issue.path.join("."),
        message: issue.message,
        code: issue.code
      }));
      const msg = issues.map((i) => (i.path ? `${i.path}: ${i.message}` : i.message)).join("; ");
      const err: any = new Error(msg ? `Invalid valuation payload: ${msg}` : "Invalid valuation payload");
      err.code = "CLIENT_VALIDATION_ERROR";
      err.details = { issues };
      throw err;
    }

    const { data } = await axiosInstance.post<ApiResponse<ValuationTaskResponse>>(
      "/valuation/submit",
      parsed.data
    );
    return unwrap(data);
  },

  getValuationResult: async (taskId: string): Promise<ValuationResponse> => {
    const { data } = await axiosInstance.get<ApiResponse<ValuationResponse>>(
      `/valuation/results/${taskId}`
    );
    return unwrap(data);
  },

  getTasks: async (): Promise<Array<{ task_id: string; status: string; created_at: string; inputs: any; final_valuation: number | null; currency: string }>> => {
    const { data } = await axiosInstance.get<ApiResponse<Array<{ task_id: string; status: string; created_at: string; inputs: any; final_valuation: number | null; currency: string }>>>(
      "/valuation/tasks"
    );
    return unwrap(data);
  },

  deleteValuationTask: async (taskId: string): Promise<void> => {
    await axiosInstance.delete<ApiResponse<{ success: true }>>(`/valuation/tasks/${taskId}`);
  },

  exportValuationReport: async (taskId: string, companyName: string): Promise<void> => {
    const response = await axiosInstance.get(`/valuation/export/${taskId}`, {
      responseType: "blob"
    });

    const url = window.URL.createObjectURL(new Blob([response.data]));
    const disposition = response.headers["content-disposition"] as string | undefined;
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
    const { data } = await axiosInstance.get<ApiResponse<DocumentListItem[]>>("/documents");
    return unwrap(data);
  },

  uploadDocument: async (params: {
    file: File;
    title?: string;
    sourceType: DocumentSourceType;
    sourceRef?: string;
    publishedYear?: number;
    notes?: string;
  }): Promise<{ id: string; title: string; sourceType: DocumentSourceType; publishedYear?: number; createdAt: string }> => {
    const form = new FormData();
    form.append("file", params.file);
    if (params.title) form.append("title", params.title);
    form.append("sourceType", params.sourceType);
    if (params.sourceRef) form.append("sourceRef", params.sourceRef);
    if (params.publishedYear != null) form.append("publishedYear", String(params.publishedYear));
    if (params.notes) form.append("notes", params.notes);

    const { data } = await axiosInstance.post<ApiResponse<any>>("/documents/upload", form, {
      // Let the browser set proper boundary; axios will handle it.
      headers: { "Content-Type": "multipart/form-data" }
    });
    return unwrap(data);
  },

  documentDownloadUrl: (id: string) => `${API_BASE_URL}/documents/${id}/download`,
  listDocumentSnippets: async (documentId: string): Promise<DocumentSnippetType[]> => {
    const { data } = await axiosInstance.get<ApiResponse<DocumentSnippetType[]>>(
      `/documents/${documentId}/snippets`
    );
    return unwrap(data);
  },
  createDocumentSnippet: async (payload: DocumentSnippetCreateType): Promise<DocumentSnippetType> => {
    const { data } = await axiosInstance.post<ApiResponse<DocumentSnippetType>>(
      `/documents/${payload.documentId}/snippets`,
      payload
    );
    return unwrap(data);
  },
  autoExtractDocumentSnippets: async (
    documentId: string,
    payload: DocumentSnippetAutoExtractType = { maxSnippets: 8, force: false }
  ): Promise<DocumentSnippetType[]> => {
    const { data } = await axiosInstance.post<ApiResponse<DocumentSnippetType[]>>(
      `/documents/${documentId}/snippets/auto-extract`,
      payload
    );
    return unwrap(data);
  },
  reviewDocumentSnippet: async (
    documentId: string,
    snippetId: string,
    payload: DocumentSnippetReviewType
  ): Promise<DocumentSnippetType> => {
    const { data } = await axiosInstance.post<ApiResponse<DocumentSnippetType>>(
      `/documents/${documentId}/snippets/${snippetId}/review`,
      payload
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
    const { data } = await axiosInstance.get<ApiResponse<ReferenceParam[]>>("/reference-params", {
      params: filters
    });
    return unwrap(data);
  },

  getAnalysisSnapshots: async (taskId: string): Promise<{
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
      `/parameters/analyze-company/snapshots/${taskId}`
    );
    return unwrap(data);
  },

  analysisSnapshotDownloadUrl: (taskId: string, snapshotId: string) =>
    `${API_BASE_URL}/parameters/analyze-company/snapshots/${taskId}/${snapshotId}/download`,

  createReferenceParam: async (payload: ReferenceParamCreate): Promise<ReferenceParam> => {
    const { data } = await axiosInstance.post<ApiResponse<ReferenceParam>>("/reference-params", payload);
    return unwrap(data);
  },
  approveReferenceParam: async (id: string, params: { approvedBy: string; lock?: boolean }): Promise<ReferenceParam> => {
    const { data } = await axiosInstance.post<ApiResponse<ReferenceParam>>(`/reference-params/${id}/approve`, params);
    return unwrap(data);
  },
  rejectReferenceParam: async (id: string, params: { rejectedReason: string; reviewedBy: string }): Promise<ReferenceParam> => {
    const { data } = await axiosInstance.post<ApiResponse<ReferenceParam>>(`/reference-params/${id}/reject`, params);
    return unwrap(data);
  },
  lockReferenceParam: async (
    id: string,
    params: { locked: boolean; lockedBy: string; comment?: string; unlockReason?: string }
  ): Promise<ReferenceParam> => {
    const { data } = await axiosInstance.post<ApiResponse<ReferenceParam>>(`/reference-params/${id}/lock`, params);
    return unwrap(data);
  },
  listReferenceParamReviewLogs: async (id: string): Promise<ReferenceParamReviewLogType[]> => {
    const { data } = await axiosInstance.get<ApiResponse<ReferenceParamReviewLogType[]>>(
      `/reference-params/${id}/review-logs`
    );
    return unwrap(data);
  },

  listKnowledgeItems: async (filters?: {
    status?: "candidate" | "confirmed" | "published";
    projectId?: string;
    q?: string;
  }): Promise<KnowledgeItemType[]> => {
    const { data } = await axiosInstance.get<ApiResponse<KnowledgeItemType[]>>("/knowledge/items", {
      params: filters
    });
    return unwrap(data);
  },

  createKnowledgeItem: async (payload: KnowledgeItemCreateType): Promise<KnowledgeItemType> => {
    const { data } = await axiosInstance.post<ApiResponse<KnowledgeItemType>>("/knowledge/items", payload);
    return unwrap(data);
  },

  confirmKnowledgeItem: async (id: string, actor: string): Promise<KnowledgeItemType> => {
    const { data } = await axiosInstance.post<ApiResponse<KnowledgeItemType>>(
      `/knowledge/items/${id}/confirm`,
      { actor }
    );
    return unwrap(data);
  },

  publishKnowledgeItem: async (id: string, actor: string): Promise<KnowledgeItemType> => {
    const { data } = await axiosInstance.post<ApiResponse<KnowledgeItemType>>(
      `/knowledge/items/${id}/publish`,
      { actor }
    );
    return unwrap(data);
  },

  listKnowledgeChatSessions: async (): Promise<KnowledgeChatSessionType[]> => {
    const { data } = await axiosInstance.get<ApiResponse<KnowledgeChatSessionType[]>>(
      "/knowledge/chat/sessions"
    );
    return unwrap(data);
  },

  listKnowledgeChatMessages: async (sessionId: string): Promise<KnowledgeChatMessageType[]> => {
    const { data } = await axiosInstance.get<ApiResponse<KnowledgeChatMessageType[]>>(
      `/knowledge/chat/sessions/${sessionId}/messages`
    );
    return unwrap(data);
  },

  sendKnowledgeChatMessage: async (payload: KnowledgeChatRequestType): Promise<{
    session: KnowledgeChatSessionType;
    message: KnowledgeChatMessageType;
  }> => {
    const { data } = await axiosInstance.post<
      ApiResponse<{ session: KnowledgeChatSessionType; message: KnowledgeChatMessageType }>
    >("/knowledge/chat", payload);
    return unwrap(data);
  }
};
