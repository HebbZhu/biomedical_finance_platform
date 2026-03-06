import axios from "axios";
import { EnterpriseInputSchema } from "@shared/schema";
import { buildPlatformOpsApi } from "./api-platform-ops";
import type { AuthCapability } from "./auth";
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
type ApiScope = "user" | "platform";

const USER_ACCESS_TOKEN_KEYS = ["accessToken", "api_key", "token"] as const;
const USER_TENANT_ID_KEY = "tenant_id";
const PLATFORM_ACCESS_TOKEN_KEY = "platform_access_token";
const PLATFORM_TENANT_ID_KEY = "platform_tenant_id";
const USER_SESSION_ID_KEY = "analytics_session_id";
const USER_CLIENT_ID_KEY = "analytics_client_id";
const PLATFORM_SESSION_ID_KEY = "platform_session_id";
const PLATFORM_CLIENT_ID_KEY = "platform_client_id";

const axiosInstance = axios.create({
  baseURL: API_BASE_URL,
  timeout: 60000,
  headers: {
    "Content-Type": "application/json",
  },
});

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

const resolveScopeByUrl = (url?: string | null): ApiScope =>
  url?.startsWith("/platform/") ? "platform" : "user";

const getScopedAccessToken = (scope: ApiScope): string | null => {
  if (scope === "platform") {
    return localStorage.getItem(PLATFORM_ACCESS_TOKEN_KEY);
  }
  for (const key of USER_ACCESS_TOKEN_KEYS) {
    const value = localStorage.getItem(key);
    if (value) return value;
  }
  return null;
};

const getScopedTenantId = (scope: ApiScope): string | null => {
  if (scope === "platform") {
    return (
      localStorage.getItem(PLATFORM_TENANT_ID_KEY) ||
      localStorage.getItem(USER_TENANT_ID_KEY)
    );
  }
  return localStorage.getItem(USER_TENANT_ID_KEY);
};

const getScopedSessionId = (scope: ApiScope) =>
  ensureStorageValue(
    scope === "platform" ? PLATFORM_SESSION_ID_KEY : USER_SESSION_ID_KEY,
    () => createStableClientId(),
  );

const getScopedClientId = (scope: ApiScope) =>
  ensureStorageValue(
    scope === "platform" ? PLATFORM_CLIENT_ID_KEY : USER_CLIENT_ID_KEY,
    () => createStableClientId(),
  );

const buildScopedHeaders = (scope: ApiScope) => {
  const headers: Record<string, string> = {
    "x-session-id": getScopedSessionId(scope),
    "x-client-id": getScopedClientId(scope),
  };
  const token = getScopedAccessToken(scope);
  const tenantId = getScopedTenantId(scope);
  if (token) headers.Authorization = `Bearer ${token}`;
  if (tenantId) headers["x-tenant-id"] = tenantId;
  return headers;
};

axiosInstance.interceptors.request.use((config) => {
  const scope = resolveScopeByUrl(config.url);
  const headers = buildScopedHeaders(scope);
  if (headers.Authorization) config.headers.Authorization = headers.Authorization;
  if (headers["x-tenant-id"]) config.headers["x-tenant-id"] = headers["x-tenant-id"];
  config.headers["x-session-id"] = headers["x-session-id"];
  config.headers["x-client-id"] = headers["x-client-id"];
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

export interface PlatformCapabilityMeta {
  key: AuthCapability;
  label: string;
  description: string;
}

export interface PlatformRoleCapabilityItem {
  id?: string;
  name: "admin" | "analyst";
  description?: string;
  capabilities: AuthCapability[];
  updatedAt?: string;
}

export interface SuperAdminOverview {
  totals: {
    tenantTotal: number;
    activeTenantTotal: number;
    userTotal: number;
    apiKeyTotal: number;
    activeApiKeyTotal: number;
    documentTotal: number;
    knowledgeSessionTotal: number;
    valuationTaskTotal: number;
    analysisTaskTotal: number;
  };
  latestTenants: Array<{
    id: string;
    name: string;
    status: string;
    createdAt: string;
    counts: {
      users: number;
      apiKeys: number;
      documents: number;
      knowledgeChatSessions: number;
    };
  }>;
}

export interface SuperAdminTenantRow {
  id: string;
  name: string;
  status: string;
  createdAt: string;
  updatedAt: string;
  counts: {
    users: number;
    apiKeys: number;
    documents: number;
    knowledgeChatSessions: number;
  };
}

export interface SuperAdminUserRow {
  id: string;
  name: string;
  email: string;
  status: string;
  createdAt: string;
  tenant: { id: string; name: string; status: string };
  role?: { id: string; name: string };
  isFounder: boolean;
}

export interface SuperAdminApiKeyRow {
  id: string;
  name: string;
  role: string;
  keyHashPrefix: string;
  lastUsedAt?: string;
  revokedAt?: string;
  createdAt: string;
  tenant: { id: string; name: string };
}

export interface SuperAdminSearchResults {
  query: string;
  tenantId: string | null;
  results: {
    companies: Array<{ id: string; tenantId: string; label: string }>;
    drugs: Array<{
      id: string;
      tenantId: string;
      label: string;
      aliases?: string[];
    }>;
    clinicalTrials: Array<{
      id: string;
      tenantId: string;
      label: string;
      phase?: string;
    }>;
    transactions: Array<{ id: string; tenantId: string; label: string }>;
  };
}

export interface SuperAdminConfigPayload {
  runtime: {
    nodeEnv: string;
    authRequired: boolean;
    defaultTenantName: string;
    founderEmails: string[];
  };
  modelProviders: {
    providers: string[];
    openai: { baseUrl: string; model: string };
    qwen: { baseUrl: string; model: string };
    bocha: { baseUrl: string };
  };
  infra: {
    databaseUrlMasked?: string;
    rabbitMqUrlSet: boolean;
    uploadDir: string;
    port: string;
    clinicaltrialsIngestionBaseUrl?: string;
    clinicaltrialsIngestionTimeoutMs?: string;
    storageServiceBaseUrl?: string;
    storageServiceTimeoutMs?: string;
    openfdaIngestionBaseUrl?: string;
    pubmedIngestionBaseUrl?: string;
    opentargetsIngestionBaseUrl?: string;
    chemblIngestionBaseUrl?: string;
    epidbIngestionBaseUrl?: string;
    tier1IngestionTimeoutMs?: string;
  };
  overrides?: Record<string, string | number | boolean | string[]>;
  supportedKeys?: string[];
}

export interface SuperAdminAuditLogRow {
  id: string;
  tenantId: string;
  actorName?: string;
  action: string;
  metadata: Record<string, unknown>;
  createdAt: string;
}

export interface ClinicalTrialsIngestionHealth {
  connected: boolean;
  baseUrl: string;
  upstream: Record<string, unknown>;
}

export interface Tier1ServiceHealth {
  key: string;
  connected: boolean;
  statusCode: number;
  body: Record<string, unknown>;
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

export interface PlatformOperationSummary {
  days: number;
  total: number;
  uniqueActors: number;
  methodBreakdown: Array<{ method: string; count: number }>;
  surfaceBreakdown: Array<{ surface: string; count: number }>;
  topPaths: Array<{ path: string; count: number }>;
  topActors: Array<{ actor: string; count: number }>;
  generatedAt: string;
}

export interface PlatformOperationLogsResponse {
  days: number;
  limit: number;
  total: number;
  count: number;
  events: AnalyticsEvent[];
}

export interface IndustryStatusOverviewResponse {
  trendIndex: number;
  hotspotsSummary: Array<{
    id: string;
    title: string;
    score: number;
    trend: string;
  }>;
  capitalFlowTotal: number;
  activeTrackCount: number;
  hotspotCount: number;
  generatedAt: string;
}

export interface IndustryHotspotRow {
  id: string;
  title: string;
  type: string;
  score: number;
  trend: string;
  eventDate: string;
}

export interface IndustryHotspotListResponse {
  items: IndustryHotspotRow[];
  total: number;
  generatedAt: string;
}

export interface CompanyScoreDimension {
  name: string;
  score: number;
  weight: number;
  description?: string;
}

export interface IndustryCompanyScoreResponse {
  companyId: string;
  companyName: string;
  totalScore: number;
  dimensions: CompanyScoreDimension[];
  generatedAt: string;
}

export interface IndustryTechTrackRow {
  id: string;
  name: string;
  popularity: number;
  stage: string;
  description?: string | null;
  metadata?: Record<string, unknown> | null;
  updatedAt?: string;
}

export interface IndustryTechTrackListResponse {
  items: IndustryTechTrackRow[];
  total: number;
  stageDistribution: Array<{
    stage: string;
    count: number;
    avgPopularity: number;
  }>;
  generatedAt: string;
}

export interface IndustryTechTrackDetailResponse {
  track: IndustryTechTrackRow;
  benchmark: {
    stageAveragePopularity: number;
    popularityRank: number;
  };
  relatedCompanies: Array<{
    id: string;
    name: string;
    industry?: string | null;
    region?: string | null;
    latestScore?: { totalScore: number; generatedAt: string };
  }>;
  recentCapitalEvents: Array<{
    id: string;
    eventName: string;
    investor?: string | null;
    amount: number;
    currency: string;
    round?: string | null;
    eventDate: string;
    company: {
      id: string;
      name: string;
      industry?: string | null;
      region?: string | null;
    };
  }>;
  generatedAt: string;
}

export interface CapitalFlowEventRow {
  id: string;
  eventName: string;
  investor?: string | null;
  amount: number;
  currency: string;
  round?: string | null;
  eventDate: string;
  company: {
    id: string;
    name: string;
    industry?: string | null;
    region?: string | null;
  };
}

export interface IndustryCapitalFlowResponse {
  items: CapitalFlowEventRow[];
  total: number;
  totalAmount: number;
  averageAmount: number;
  trendByMonth: Array<{ month: string; amount: number; count: number }>;
  distributionByRound: Array<{ round: string; count: number; amount: number }>;
  generatedAt: string;
}

export interface IndustryGraphDataResponse {
  nodes: Array<{
    id: string;
    type: string;
    name: string;
    properties: Record<string, unknown>;
  }>;
  edges: Array<{
    id: string;
    sourceId: string;
    targetId: string;
    type: string;
    properties: Record<string, unknown>;
  }>;
}

export interface IndustryPathAnalysisResponse {
  source: {
    id: string;
    name: string;
    type: string;
    properties: Record<string, unknown>;
  };
  target: {
    id: string;
    name: string;
    type: string;
    properties: Record<string, unknown>;
  };
  shortestPath: {
    nodeIds: string[];
    edgeIds: string[];
    distance: number;
  } | null;
  paths: Array<{
    nodeIds: string[];
    edgeIds: string[];
    distance: number;
  }>;
  summary: {
    searchedEdgeCount: number;
    foundPathCount: number;
    shortestDistance: number | null;
    maxDepth: number;
    direction: "undirected" | "directed";
  };
  graph: {
    nodes: Array<{
      id: string;
      name: string;
      type: string;
      properties: Record<string, unknown>;
    }>;
    edges: Array<{
      id: string;
      sourceId: string;
      targetId: string;
      type: string;
      properties: Record<string, unknown>;
    }>;
  };
  generatedAt: string;
}

export interface MonitoringOverviewResponse {
  monitoredCompanies: number;
  activeAlerts: number;
  riskDistribution: Array<{ severity: string; count: number }>;
  generatedAt: string;
}

export interface MonitoredCompanyRow {
  id: string;
  companyId: string;
  status: "active" | "paused" | "archived" | string;
  config?: Record<string, unknown>;
  company: {
    id: string;
    name: string;
    industry?: string | null;
    region?: string | null;
  };
  _count?: {
    alerts: number;
    events: number;
    reports: number;
  };
  updatedAt?: string;
}

export interface MonitoredCompanyListResponse {
  items: MonitoredCompanyRow[];
  total: number;
}

export interface MonitoringAlertRule {
  id: string;
  name: string;
  severity: "low" | "medium" | "high" | string;
  isActive: boolean;
  conditions: Record<string, unknown>;
  updatedAt?: string;
}

export interface MonitoringAlertRuleListResponse {
  items: MonitoringAlertRule[];
  total: number;
}

export interface MonitoringRiskEvent {
  id: string;
  companyId: string;
  title: string;
  type: string;
  severity: "low" | "medium" | "high" | string;
  description?: string | null;
  occurredAt: string;
  company?: {
    id: string;
    name: string;
    industry?: string | null;
    region?: string | null;
  };
}

export interface MonitoringRiskEventListResponse {
  items: MonitoringRiskEvent[];
  total: number;
  days: number;
}

export interface MonitoringReportRow {
  id: string;
  monitoredCompanyId: string;
  reportType: string;
  status: string;
  content?: Record<string, unknown> | null;
  fileUrl?: string | null;
  generatedAt?: string | null;
  createdBy?: string | null;
  createdAt: string;
  updatedAt: string;
  monitoredCompany: {
    id: string;
    companyId: string;
    status: string;
    company: {
      id: string;
      name: string;
      industry?: string | null;
      region?: string | null;
    };
  };
}

export interface MonitoringReportListResponse {
  items: MonitoringReportRow[];
  total: number;
  generatedAt: string;
}

export interface InvestmentProfileRow {
  id: string;
  name: string;
  criteria: Record<string, unknown>;
  weights?: Record<string, number>;
  _count?: { projects: number };
  updatedAt?: string;
}

export interface InvestmentProfileListResponse {
  items: InvestmentProfileRow[];
  total: number;
}

export interface InvestmentScreeningItem {
  companyId: string;
  companyName: string;
  industry?: string | null;
  region?: string | null;
  score: number;
  reasons: string[];
}

export interface InvestmentScreeningResponse {
  profile: {
    id: string;
    name: string;
    criteria: Record<string, unknown>;
  };
  items: InvestmentScreeningItem[];
  total: number;
}

export interface InvestmentProjectRow {
  id: string;
  name: string;
  status: "potential" | "contacting" | "negotiating" | "won" | "lost" | string;
  managerId: string;
  companyId: string;
  profileId: string;
  notes?: Record<string, unknown>;
  company: {
    id: string;
    name: string;
  };
  profile: {
    id: string;
    name: string;
  };
  updatedAt?: string;
}

export interface InvestmentProjectListResponse {
  items: InvestmentProjectRow[];
  total: number;
}

export interface InvestmentAttractionOverviewResponse {
  profileCount: number;
  projectCount: number;
  statusDistribution: Array<{ status: string; count: number }>;
  generatedAt: string;
}

export interface InvestmentCompanyPanoramaResponse {
  company: Record<string, unknown>;
}

export interface DevelopingSubsystemStatusResponse {
  status: "developing" | string;
  message: string;
  plannedCapabilities: string[];
  updatedAt: string;
}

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
  trackAnalyticsEvent: async (
    payload: AnalyticsEventTrack,
    options?: { scope?: ApiScope },
  ): Promise<void> => {
    const scope = options?.scope ?? "user";
    const analyticsPath =
      scope === "platform" ? "/platform/analytics/events" : "/analytics/events";
    const { data } = await axiosInstance.post<ApiResponse<{ tracked: true }>>(
      analyticsPath,
      {
        ...payload,
        userName: payload.userName || getStoredUserName(),
      },
      {
        headers: buildScopedHeaders(scope),
      },
    );
    unwrap(data);
  },

  getAnalyticsSummary: async (params?: {
    days?: number;
  }): Promise<AnalyticsSummary> => {
    const { data } = await axiosInstance.get<ApiResponse<AnalyticsSummary>>(
      "/platform/analytics/summary",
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
    >("/platform/analytics/events", { params });
    return unwrap(data);
  },

  getPlatformOperationLogs: async (params?: {
    days?: number;
    limit?: number;
    surface?: "all" | "user" | "platform";
    requestMethod?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
    actorName?: string;
    pathContains?: string;
  }): Promise<PlatformOperationLogsResponse> => {
    const { data } = await axiosInstance.get<
      ApiResponse<PlatformOperationLogsResponse>
    >("/platform/analytics/operations", { params });
    return unwrap(data);
  },

  getPlatformOperationSummary: async (params?: {
    days?: number;
  }): Promise<PlatformOperationSummary> => {
    const { data } = await axiosInstance.get<
      ApiResponse<PlatformOperationSummary>
    >("/platform/analytics/operation-summary", { params });
    return unwrap(data);
  },

  getIndustryStatusOverview: async (): Promise<IndustryStatusOverviewResponse> => {
    const { data } = await axiosInstance.get<
      ApiResponse<IndustryStatusOverviewResponse>
    >("/industry-status/overview");
    return unwrap(data);
  },

  getIndustryHotspots: async (params?: {
    q?: string;
    type?: string;
    trend?: string;
    limit?: number;
  }): Promise<IndustryHotspotListResponse> => {
    const { data } = await axiosInstance.get<
      ApiResponse<IndustryHotspotListResponse>
    >("/industry-status/hotspots", { params });
    return unwrap(data);
  },

  getIndustryCompanyScore: async (
    companyId: string,
  ): Promise<IndustryCompanyScoreResponse> => {
    const { data } = await axiosInstance.get<
      ApiResponse<IndustryCompanyScoreResponse>
    >(`/industry-status/scoring/${companyId}`);
    return unwrap(data);
  },

  getIndustryTechTracks: async (params?: {
    q?: string;
    stage?: string;
    limit?: number;
  }): Promise<IndustryTechTrackListResponse> => {
    const { data } = await axiosInstance.get<
      ApiResponse<IndustryTechTrackListResponse>
    >("/industry-status/tech-tracks", { params });
    return unwrap(data);
  },

  getIndustryTechTrackDetail: async (
    id: string,
  ): Promise<IndustryTechTrackDetailResponse> => {
    const { data } = await axiosInstance.get<
      ApiResponse<IndustryTechTrackDetailResponse>
    >(`/industry-status/tech-tracks/${id}`);
    return unwrap(data);
  },

  getIndustryCapitalFlow: async (params?: {
    companyId?: string;
    round?: string;
    currency?: string;
    startDate?: string;
    endDate?: string;
    limit?: number;
  }): Promise<IndustryCapitalFlowResponse> => {
    const { data } = await axiosInstance.get<
      ApiResponse<IndustryCapitalFlowResponse>
    >("/industry-status/capital-flow", { params });
    return unwrap(data);
  },

  fetchGraphData: async (
    query?: string,
    limit = 120,
  ): Promise<IndustryGraphDataResponse> => {
    const { data } = await axiosInstance.get<
      ApiResponse<IndustryGraphDataResponse>
    >("/industry-map/graph/data", {
      params: {
        query: query?.trim() || undefined,
        limit,
      },
    });
    return unwrap(data);
  },

  analyzeIndustryGraphPath: async (payload: {
    sourceId: string;
    targetId: string;
    maxDepth?: number;
    limitPaths?: number;
    direction?: "undirected" | "directed";
  }): Promise<IndustryPathAnalysisResponse> => {
    const { data } = await axiosInstance.post<
      ApiResponse<IndustryPathAnalysisResponse>
    >("/industry-map/path-analysis", payload);
    return unwrap(data);
  },

  getOperationMonitoringOverview: async (): Promise<MonitoringOverviewResponse> => {
    const { data } = await axiosInstance.get<
      ApiResponse<MonitoringOverviewResponse>
    >("/operation-monitoring/overview");
    return unwrap(data);
  },

  listMonitoredCompanies: async (params?: {
    search?: string;
    status?: "active" | "paused" | "archived";
  }): Promise<MonitoredCompanyListResponse> => {
    const { data } = await axiosInstance.get<
      ApiResponse<MonitoredCompanyListResponse>
    >("/operation-monitoring/companies", { params });
    return unwrap(data);
  },

  createMonitoredCompany: async (payload: {
    companyId: string;
    status?: "active" | "paused" | "archived";
    config?: Record<string, unknown>;
  }): Promise<MonitoredCompanyRow> => {
    const { data } = await axiosInstance.post<ApiResponse<MonitoredCompanyRow>>(
      "/operation-monitoring/companies",
      payload,
    );
    return unwrap(data);
  },

  removeMonitoredCompany: async (id: string): Promise<{ removed: boolean }> => {
    const { data } = await axiosInstance.delete<
      ApiResponse<{ removed: boolean }>
    >(`/operation-monitoring/companies/${id}`);
    return unwrap(data);
  },

  listMonitoringAlertRules: async (): Promise<MonitoringAlertRuleListResponse> => {
    const { data } = await axiosInstance.get<
      ApiResponse<MonitoringAlertRuleListResponse>
    >("/operation-monitoring/alerts");
    return unwrap(data);
  },

  createMonitoringAlertRule: async (payload: {
    name: string;
    severity?: "low" | "medium" | "high";
    conditions?: Record<string, unknown>;
  }): Promise<MonitoringAlertRule> => {
    const { data } = await axiosInstance.post<
      ApiResponse<MonitoringAlertRule>
    >("/operation-monitoring/alerts", payload);
    return unwrap(data);
  },

  updateMonitoringAlertRule: async (
    id: string,
    payload: {
      name?: string;
      severity?: "low" | "medium" | "high";
      conditions?: Record<string, unknown>;
      isActive?: boolean;
    },
  ): Promise<MonitoringAlertRule> => {
    const { data } = await axiosInstance.patch<
      ApiResponse<MonitoringAlertRule>
    >(`/operation-monitoring/alerts/${id}`, payload);
    return unwrap(data);
  },

  deleteMonitoringAlertRule: async (id: string): Promise<{ removed: boolean }> => {
    const { data } = await axiosInstance.delete<
      ApiResponse<{ removed: boolean }>
    >(`/operation-monitoring/alerts/${id}`);
    return unwrap(data);
  },

  listRiskEvents: async (params?: {
    severity?: "low" | "medium" | "high";
    companyId?: string;
    days?: number;
  }): Promise<MonitoringRiskEventListResponse> => {
    const { data } = await axiosInstance.get<
      ApiResponse<MonitoringRiskEventListResponse>
    >("/operation-monitoring/events", { params });
    return unwrap(data);
  },

  listMonitoringReports: async (params?: {
    monitoredCompanyId?: string;
    companyId?: string;
    status?: string;
    limit?: number;
  }): Promise<MonitoringReportListResponse> => {
    const { data } = await axiosInstance.get<
      ApiResponse<MonitoringReportListResponse>
    >("/operation-monitoring/reports", { params });
    return unwrap(data);
  },

  createMonitoringReport: async (payload: {
    monitoredCompanyId: string;
    reportType?: string;
  }): Promise<MonitoringReportRow> => {
    const { data } = await axiosInstance.post<ApiResponse<MonitoringReportRow>>(
      "/operation-monitoring/reports",
      payload,
    );
    return unwrap(data);
  },

  getInvestmentAttractionOverview:
    async (): Promise<InvestmentAttractionOverviewResponse> => {
      const { data } = await axiosInstance.get<
        ApiResponse<InvestmentAttractionOverviewResponse>
      >("/investment-attraction/overview");
      return unwrap(data);
    },

  listInvestmentProfiles: async (): Promise<InvestmentProfileListResponse> => {
    const { data } = await axiosInstance.get<
      ApiResponse<InvestmentProfileListResponse>
    >("/investment-attraction/profiles");
    return unwrap(data);
  },

  createInvestmentProfile: async (payload: {
    name: string;
    criteria?: Record<string, unknown>;
    weights?: Record<string, number>;
  }): Promise<InvestmentProfileRow> => {
    const { data } = await axiosInstance.post<ApiResponse<InvestmentProfileRow>>(
      "/investment-attraction/profiles",
      payload,
    );
    return unwrap(data);
  },

  runTargetScreening: async (payload: {
    profileId: string;
    limit?: number;
  }): Promise<InvestmentScreeningResponse> => {
    const { data } = await axiosInstance.post<
      ApiResponse<InvestmentScreeningResponse>
    >("/investment-attraction/screening", payload);
    return unwrap(data);
  },

  getInvestmentCompanyPanorama: async (
    companyId: string,
  ): Promise<InvestmentCompanyPanoramaResponse> => {
    const { data } = await axiosInstance.get<
      ApiResponse<InvestmentCompanyPanoramaResponse>
    >(`/investment-attraction/companies/${companyId}/panorama`);
    return unwrap(data);
  },

  listInvestmentProjects: async (params?: {
    status?: "potential" | "contacting" | "negotiating" | "won" | "lost";
  }): Promise<InvestmentProjectListResponse> => {
    const { data } = await axiosInstance.get<
      ApiResponse<InvestmentProjectListResponse>
    >("/investment-attraction/projects", { params });
    return unwrap(data);
  },

  createInvestmentProject: async (payload: {
    name: string;
    companyId: string;
    profileId: string;
    managerId: string;
    status?: "potential" | "contacting" | "negotiating" | "won" | "lost";
    notes?: Record<string, unknown>;
  }): Promise<InvestmentProjectRow> => {
    const { data } = await axiosInstance.post<ApiResponse<InvestmentProjectRow>>(
      "/investment-attraction/projects",
      payload,
    );
    return unwrap(data);
  },

  updateInvestmentProjectStatus: async (
    id: string,
    status: "potential" | "contacting" | "negotiating" | "won" | "lost",
  ): Promise<InvestmentProjectRow> => {
    const { data } = await axiosInstance.patch<ApiResponse<InvestmentProjectRow>>(
      `/investment-attraction/projects/${id}/status`,
      { status },
    );
    return unwrap(data);
  },

  appendInvestmentProjectNote: async (
    id: string,
    message: string,
  ): Promise<InvestmentProjectRow> => {
    const { data } = await axiosInstance.patch<ApiResponse<InvestmentProjectRow>>(
      `/investment-attraction/projects/${id}/notes`,
      { message },
    );
    return unwrap(data);
  },

  getPolicyServiceStatus: async (): Promise<DevelopingSubsystemStatusResponse> => {
    const { data } = await axiosInstance.get<
      ApiResponse<DevelopingSubsystemStatusResponse>
    >("/policy/status");
    return unwrap(data);
  },

  getEnterpriseServiceStatus:
    async (): Promise<DevelopingSubsystemStatusResponse> => {
      const { data } = await axiosInstance.get<
        ApiResponse<DevelopingSubsystemStatusResponse>
      >("/enterprise/status");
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

  deleteKnowledgeChatSession: async (
    sessionId: string,
  ): Promise<{ success: true; sessionId: string }> => {
    const { data } = await axiosInstance.delete<
      ApiResponse<{ success: true; sessionId: string }>
    >(`/knowledge/chat/sessions/${sessionId}`);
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

  listExternalClinicalTrials: async (params?: {
    limit?: number;
  }): Promise<{
    source: string;
    items: Array<{
      nct_id: string;
      brief_title?: string;
      overall_status?: string;
      phase?: string;
      study_type?: string;
      enrollment_count?: number;
      lead_sponsor?: string;
      conditions?: string[];
      interventions?: Array<{ name?: string; type?: string; aliases?: string[] }>;
      has_results?: boolean;
      last_update_post_date?: string;
      updated_at?: string;
    }>;
  }> => {
    const { data } = await axiosInstance.get<ApiResponse<any>>(
      "/clinical-trials/external/recent",
      { params },
    );
    return unwrap(data);
  },

  getTrialPublications: async (
    nctId: string,
    params?: { limit?: number },
  ): Promise<{
    nctId: string;
    items: Array<{
      pmid: string;
      title?: string;
      journal?: string;
      pub_date?: string;
      abstract?: string;
      authors?: string[];
      updated_at?: string;
    }>;
  }> => {
    const { data } = await axiosInstance.get<ApiResponse<any>>(
      `/trials/${encodeURIComponent(nctId)}/publications`,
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

  getDrugAdverseEvents: async (
    drugId: string,
    params?: { limit?: number },
  ): Promise<{
    drugId: string;
    drugName: string;
    items: Array<{
      report_id: string;
      drug_name?: string;
      generic_name?: string;
      seriousness?: string;
      receipt_date?: string;
      reactions?: string[];
      updated_at?: string;
    }>;
  }> => {
    const { data } = await axiosInstance.get<ApiResponse<any>>(
      `/drugs/${drugId}/adverse-events`,
      { params },
    );
    return unwrap(data);
  },

  getDrugActivities: async (
    drugId: string,
    params?: { limit?: number },
  ): Promise<{
    drugId: string;
    drugName: string;
    items: Array<{
      activity_id: string;
      drug_name?: string;
      chembl_id?: string;
      target_symbol?: string;
      target_name?: string;
      standard_type?: string;
      standard_value?: string;
      standard_units?: string;
      updated_at?: string;
    }>;
  }> => {
    const { data } = await axiosInstance.get<ApiResponse<any>>(
      `/drugs/${drugId}/activities`,
      { params },
    );
    return unwrap(data);
  },

  getTargetAssociations: async (
    targetSymbol: string,
    params?: { limit?: number },
  ): Promise<{
    targetSymbol: string;
    items: Array<{
      target_symbol: string;
      disease_id: string;
      disease_name?: string;
      score?: number;
      updated_at?: string;
    }>;
  }> => {
    const { data } = await axiosInstance.get<ApiResponse<any>>(
      `/targets/${encodeURIComponent(targetSymbol)}/associations`,
      { params },
    );
    return unwrap(data);
  },

  getDiseaseEpidemiology: async (
    diseaseName: string,
    params?: { limit?: number },
  ): Promise<{
    diseaseName: string;
    items: Array<{
      disease_name: string;
      indicator_code: string;
      indicator_name?: string;
      year?: number;
      value?: number;
      unit?: string;
      country?: string;
      updated_at?: string;
    }>;
  }> => {
    const { data } = await axiosInstance.get<ApiResponse<any>>(
      `/diseases/${encodeURIComponent(diseaseName)}/epidemiology`,
      { params },
    );
    return unwrap(data);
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

  getTransactionAssetOverview: async (): Promise<{
    totalAssets: number;
    pendingAssets: number;
    resolvedAssets: number;
    blockedAssets: number;
    ignoredAssets: number;
    pendingAliasReviews: number;
    byKind: Array<{ kind: string; count: number }>;
  }> => {
    const { data } = await axiosInstance.get<ApiResponse<any>>(
      "/platform/transactions/assets/overview",
    );
    return unwrap(data);
  },

  listTransactionAssets: async (params?: {
    page?: number;
    limit?: number;
    search?: string;
    resolutionStatus?: "PENDING" | "RESOLVED" | "BLOCKED" | "IGNORED";
    assetKind?: "DRUG" | "PLATFORM" | "TECHNOLOGY" | "PACKAGE" | "OTHER";
  }): Promise<{
    items: Array<{
      id: string;
      transactionId?: string;
      sourceRow: string;
      sourceFile?: string;
      dealName?: string;
      assetRawName: string;
      normalizedAssetName: string;
      assetKind: "DRUG" | "PLATFORM" | "TECHNOLOGY" | "PACKAGE" | "OTHER";
      resolutionStatus: "PENDING" | "RESOLVED" | "BLOCKED" | "IGNORED";
      resolvedDrug?: { id: string; standardName: string };
      matchedBy?: string;
      confidence?: number;
      suggestions?: Array<{ drugId: string; standardName: string; score: number }>;
      quality?: {
        missingFields: string[];
        source?: string;
        updatedAt?: string;
        qualityScore: number;
        qualityLevel: "high" | "medium" | "low";
      };
      updatedAt?: string;
      transaction?: {
        id: string;
        announcedDate?: string;
        description?: string;
      };
    }>;
    pagination: {
      page: number;
      limit: number;
      total: number;
      totalPages: number;
    };
  }> => {
    const { data } = await axiosInstance.get<ApiResponse<any>>(
      "/platform/transactions/assets",
      { params },
    );
    return unwrap(data);
  },

  updateTransactionAsset: async (
    id: string,
    payload: {
      resolutionStatus?: "PENDING" | "RESOLVED" | "BLOCKED" | "IGNORED";
      resolvedDrugId?: string;
      note?: string;
    },
  ): Promise<{
    id: string;
    resolutionStatus: string;
    resolvedDrug?: { id: string; standardName: string };
    quality?: any;
    updatedAt?: string;
  }> => {
    const { data } = await axiosInstance.patch<ApiResponse<any>>(
      `/platform/transactions/assets/${id}`,
      payload,
    );
    return unwrap(data);
  },

  listTransactionAssetAliasReviews: async (params?: {
    page?: number;
    limit?: number;
    search?: string;
    status?: "PENDING" | "APPROVED" | "BLOCKED";
  }): Promise<{
    items: Array<{
      id: string;
      aliasRaw: string;
      normalizedAlias: string;
      assetKind?: string;
      status: "PENDING" | "APPROVED" | "BLOCKED";
      canonicalDrugId?: string;
      canonicalDrugName?: string;
      canonicalDrug?: { id: string; standardName: string };
      source?: string;
      confidence?: number;
      usage: number;
      notes?: string;
      lastSeenAt?: string;
      reviewedBy?: string;
      reviewedAt?: string;
      createdAt?: string;
      updatedAt?: string;
    }>;
    pagination: {
      page: number;
      limit: number;
      total: number;
      totalPages: number;
    };
  }> => {
    const { data } = await axiosInstance.get<ApiResponse<any>>(
      "/platform/transactions/assets/alias-reviews",
      { params },
    );
    return unwrap(data);
  },

  getPlatformRoleCapabilities: async (): Promise<{
    roles: PlatformRoleCapabilityItem[];
    capabilities: PlatformCapabilityMeta[];
  }> => {
    const { data } = await axiosInstance.get<ApiResponse<any>>(
      "/platform/access/roles",
    );
    return unwrap(data);
  },

  updatePlatformRoleCapabilities: async (
    roleName: "admin" | "analyst",
    payload: {
      capabilities: AuthCapability[];
      description?: string;
    },
  ): Promise<{
    role: PlatformRoleCapabilityItem;
  }> => {
    const { data } = await axiosInstance.patch<ApiResponse<any>>(
      `/platform/access/roles/${roleName}`,
      payload,
    );
    return unwrap(data);
  },

  getSuperAdminOverview: async (): Promise<SuperAdminOverview> => {
    const { data } = await axiosInstance.get<ApiResponse<SuperAdminOverview>>(
      "/platform/super-admin/overview",
    );
    return unwrap(data);
  },

  switchSuperAdminTenant: async (payload: {
    tenantId: string;
  }): Promise<{
    status: string;
    tenant: {
      id: string;
      name: string;
      status: string;
      counts: {
        users: number;
        apiKeys: number;
        documents: number;
        knowledgeChatSessions: number;
      };
    };
    contextHeader: { key: string; value: string };
    message: string;
  }> => {
    const { data } = await axiosInstance.post<ApiResponse<any>>(
      "/platform/super-admin/switch-tenant",
      payload,
    );
    return unwrap(data);
  },

  listSuperAdminTenants: async (params?: {
    page?: number;
    limit?: number;
    q?: string;
  }): Promise<{
    tenants: SuperAdminTenantRow[];
    pagination: { page: number; limit: number; total: number; totalPages: number };
  }> => {
    const { data } = await axiosInstance.get<ApiResponse<any>>(
      "/platform/super-admin/tenants",
      { params },
    );
    return unwrap(data);
  },

  listSuperAdminUsers: async (params?: {
    page?: number;
    limit?: number;
    q?: string;
    tenantId?: string;
  }): Promise<{
    users: SuperAdminUserRow[];
    pagination: { page: number; limit: number; total: number; totalPages: number };
  }> => {
    const { data } = await axiosInstance.get<ApiResponse<any>>(
      "/platform/super-admin/users",
      { params },
    );
    return unwrap(data);
  },

  searchSuperAdminData: async (params: {
    q: string;
    tenantId?: string;
    limit?: number;
  }): Promise<SuperAdminSearchResults> => {
    const { data } = await axiosInstance.get<ApiResponse<SuperAdminSearchResults>>(
      "/platform/super-admin/search",
      { params },
    );
    return unwrap(data);
  },

  listSuperAdminApiKeys: async (params?: {
    page?: number;
    limit?: number;
    q?: string;
    tenantId?: string;
    role?: "admin" | "analyst";
    revoked?: "all" | "active" | "revoked";
  }): Promise<{
    apiKeys: SuperAdminApiKeyRow[];
    pagination: { page: number; limit: number; total: number; totalPages: number };
  }> => {
    const { data } = await axiosInstance.get<ApiResponse<any>>(
      "/platform/super-admin/api-keys",
      { params },
    );
    return unwrap(data);
  },

  revokeSuperAdminApiKey: async (
    id: string,
  ): Promise<{ apiKey: SuperAdminApiKeyRow }> => {
    const { data } = await axiosInstance.post<ApiResponse<any>>(
      `/platform/super-admin/api-keys/${id}/revoke`,
      {},
    );
    return unwrap(data);
  },

  reissueSuperAdminApiKey: async (
    id: string,
    payload?: { name?: string; revokeOld?: boolean },
  ): Promise<{
    apiKey: SuperAdminApiKeyRow;
    rawKey: string;
    oldKeyId: string;
    oldKeyRevoked: boolean;
  }> => {
    const { data } = await axiosInstance.post<ApiResponse<any>>(
      `/platform/super-admin/api-keys/${id}/reissue`,
      payload ?? {},
    );
    return unwrap(data);
  },

  getSuperAdminConfig: async (): Promise<SuperAdminConfigPayload> => {
    const { data } = await axiosInstance.get<ApiResponse<any>>(
      "/platform/super-admin/config",
    );
    return unwrap(data);
  },

  updateSuperAdminConfig: async (payload: {
    updates: Record<string, string | number | boolean | string[]>;
    note?: string;
  }): Promise<{
    applied: Record<string, string | number | boolean | string[]>;
    overrides: Record<string, string | number | boolean | string[]>;
    snapshot: SuperAdminConfigPayload;
  }> => {
    const { data } = await axiosInstance.patch<ApiResponse<any>>(
      "/platform/super-admin/config",
      payload,
    );
    return unwrap(data);
  },

  listSuperAdminAuditLogs: async (params?: {
    page?: number;
    limit?: number;
    tenantId?: string;
    action?: string;
  }): Promise<{
    logs: SuperAdminAuditLogRow[];
    pagination: { page: number; limit: number; total: number; totalPages: number };
  }> => {
    const { data } = await axiosInstance.get<ApiResponse<any>>(
      "/platform/super-admin/audit-logs",
      { params },
    );
    return unwrap(data);
  },

  getClinicalTrialsIngestionHealth: async (): Promise<ClinicalTrialsIngestionHealth> => {
    const { data } = await axiosInstance.get<ApiResponse<ClinicalTrialsIngestionHealth>>(
      "/platform/clinicaltrials/ingestion/health",
    );
    return unwrap(data);
  },

  submitClinicalTrialsDrugBackfill: async (payload: {
    drugNames: string[];
  }): Promise<{
    status: string;
    message: string;
    requestedDrugNames: string[];
  }> => {
    const { data } = await axiosInstance.post<ApiResponse<any>>(
      "/platform/clinicaltrials/backfill/drug",
      payload,
    );
    return unwrap(data);
  },

  getTier1IngestionHealth: async (): Promise<{
    services: Tier1ServiceHealth[];
    allConnected: boolean;
  }> => {
    const { data } = await axiosInstance.get<ApiResponse<any>>(
      "/platform/tier1/health",
    );
    return unwrap(data);
  },

  triggerOpenfdaFaersBackfill: async (payload?: {
    limit?: number;
  }): Promise<{ status: string; message: string }> => {
    const { data } = await axiosInstance.post<ApiResponse<any>>(
      "/platform/tier1/openfda/backfill/faers",
      payload ?? {},
    );
    return unwrap(data);
  },

  triggerOpenfdaRecallBackfill: async (payload?: {
    limit?: number;
  }): Promise<{ status: string; message: string }> => {
    const { data } = await axiosInstance.post<ApiResponse<any>>(
      "/platform/tier1/openfda/backfill/recalls",
      payload ?? {},
    );
    return unwrap(data);
  },

  triggerPubmedBackfill: async (payload: {
    nctIds: string[];
  }): Promise<{ status: string; message: string }> => {
    const { data } = await axiosInstance.post<ApiResponse<any>>(
      "/platform/tier1/pubmed/backfill",
      payload,
    );
    return unwrap(data);
  },

  triggerOpentargetsBackfill: async (payload: {
    targetSymbols: string[];
    limit?: number;
  }): Promise<{ status: string; message: string }> => {
    const { data } = await axiosInstance.post<ApiResponse<any>>(
      "/platform/tier1/opentargets/backfill",
      payload,
    );
    return unwrap(data);
  },

  triggerChemblBackfill: async (payload: {
    drugNames: string[];
    limit?: number;
  }): Promise<{ status: string; message: string }> => {
    const { data } = await axiosInstance.post<ApiResponse<any>>(
      "/platform/tier1/chembl/backfill",
      payload,
    );
    return unwrap(data);
  },

  triggerEpidbBackfill: async (payload: {
    indicatorCodes: string[];
    limit?: number;
  }): Promise<{ status: string; message: string }> => {
    const { data } = await axiosInstance.post<ApiResponse<any>>(
      "/platform/tier1/epidb/backfill",
      payload,
    );
    return unwrap(data);
  },

  reviewTransactionAssetAlias: async (
    id: string,
    payload: {
      status: "PENDING" | "APPROVED" | "BLOCKED";
      canonicalDrugId?: string;
      canonicalDrugName?: string;
      notes?: string;
      reviewedBy?: string;
    },
  ): Promise<{
    id: string;
    status: "PENDING" | "APPROVED" | "BLOCKED";
    canonicalDrugId?: string;
    canonicalDrugName?: string;
    reviewedBy?: string;
    reviewedAt?: string;
  }> => {
    const { data } = await axiosInstance.patch<ApiResponse<any>>(
      `/platform/transactions/assets/alias-reviews/${id}`,
      payload,
    );
    return unwrap(data);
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
  ...buildPlatformOpsApi(axiosInstance, unwrap),
};
