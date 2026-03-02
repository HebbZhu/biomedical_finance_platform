import type { AxiosInstance } from "axios";

type ApiResponse<T> =
  | { success: true; data: T }
  | { success: false; error: { message: string; code: string; details?: unknown } };

type Unwrap = <T>(response: ApiResponse<T>) => T;

export type WeChatSchedule = {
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
};

export type WeChatScheduleRun = {
  runTaskId: string;
  dataSourceId: string;
  dataSourceName: string;
  status: string;
  progress: number;
  totalItems: number;
  processedItems: number;
  failedItems: number;
  errorMessage?: string;
  resultSummary?: Record<string, unknown>;
  startedAt?: string;
  completedAt?: string;
  createdAt: string;
};

export type WeChatGroup = {
  id: string;
  name: string;
  description: string | null;
  ghids: string[];
  sortOrder?: number;
  enabled?: boolean;
  createdAt?: string;
  updatedAt?: string;
};

export type WeChatArticle = {
  id: string;
  ghid: string;
  title: string;
  digest?: string | null;
  contentUrl?: string;
  coverImageUrl?: string | null;
  author?: string | null;
  publishTime?: string | null;
  isOriginal?: boolean;
  isPaid?: boolean;
  sourceUrl?: string | null;
};

export type WeChatArticleListResponse = {
  total: number;
  articles: WeChatArticle[];
};

export type ContentTemplate = {
  id: string;
  name: string;
  format: string;
  description: string;
};

export type ContentClaimRow = {
  id: string;
  claim: string;
  status: string;
  bestTokenOverlap: number;
  recommendation: string;
};

export type ContentWorkflowResult = {
  reviewDecision: {
    pass: boolean;
    action: string;
  };
  finalDraft: string;
  claimReview: {
    summary: {
      supportRate: number | string;
    };
    matrix: ContentClaimRow[];
  };
};

export type UpdateWeChatGroupPayload = {
  name?: string;
  description?: string;
  ghids?: string[];
  sortOrder?: number;
  enabled?: boolean;
};

export const buildPlatformOpsApi = (
  axiosInstance: AxiosInstance,
  unwrap: Unwrap,
) => ({
  listWeChatSchedules: async (): Promise<WeChatSchedule[]> => {
    const { data } = await axiosInstance.get<ApiResponse<WeChatSchedule[]>>(
      "/platform/wechat-source/schedules",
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
  }): Promise<Record<string, unknown>> => {
    const { data } = await axiosInstance.post<ApiResponse<Record<string, unknown>>>(
      "/platform/wechat-source/schedules",
      payload,
    );
    return unwrap(data);
  },

  runWeChatScheduleNow: async (
    scheduleTaskId: string,
  ): Promise<Record<string, unknown>> => {
    const { data } = await axiosInstance.post<ApiResponse<Record<string, unknown>>>(
      `/platform/wechat-source/schedules/${scheduleTaskId}/run-now`,
      {},
    );
    return unwrap(data);
  },

  listWeChatScheduleRuns: async (limit = 50): Promise<WeChatScheduleRun[]> => {
    const { data } = await axiosInstance.get<ApiResponse<WeChatScheduleRun[]>>(
      "/platform/wechat-source/schedules/runs",
      {
        params: { limit },
      },
    );
    return unwrap(data);
  },

  listWeChatGroups: async (): Promise<WeChatGroup[]> => {
    const { data } = await axiosInstance.get<ApiResponse<WeChatGroup[]>>(
      "/platform/wechat-groups",
    );
    return unwrap(data);
  },

  createWeChatGroup: async (payload: {
    name: string;
    description?: string;
    ghids: string[];
    sortOrder?: number;
    enabled?: boolean;
  }): Promise<WeChatGroup> => {
    const { data } = await axiosInstance.post<ApiResponse<WeChatGroup>>(
      "/platform/wechat-groups",
      payload,
    );
    return unwrap(data);
  },

  updateWeChatGroup: async (
    groupId: string,
    payload: UpdateWeChatGroupPayload,
  ): Promise<WeChatGroup> => {
    const { data } = await axiosInstance.put<ApiResponse<WeChatGroup>>(
      `/platform/wechat-groups/${groupId}`,
      payload,
    );
    return unwrap(data);
  },

  deleteWeChatGroup: async (
    groupId: string,
  ): Promise<Record<string, unknown>> => {
    const { data } = await axiosInstance.delete<ApiResponse<Record<string, unknown>>>(
      `/platform/wechat-groups/${groupId}`,
    );
    return unwrap(data);
  },

  crawlWeChatGroup: async (
    groupId: string,
  ): Promise<Record<string, unknown>> => {
    const { data } = await axiosInstance.post<ApiResponse<Record<string, unknown>>>(
      `/platform/wechat-groups/${groupId}/crawl`,
    );
    return unwrap(data);
  },

  listWeChatArticles: async (params?: {
    groupId?: string;
    ghid?: string;
    limit?: number;
    offset?: number;
  }): Promise<WeChatArticleListResponse> => {
    const { data } = await axiosInstance.get<ApiResponse<WeChatArticleListResponse>>(
      "/platform/wechat-articles",
      { params },
    );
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
  }): Promise<Record<string, unknown>> => {
    const { data } = await axiosInstance.post<ApiResponse<Record<string, unknown>>>(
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
  }): Promise<ContentWorkflowResult> => {
    const { data } = await axiosInstance.post<ApiResponse<ContentWorkflowResult>>(
      "/content-studio/workflow/run",
      payload,
    );
    return unwrap(data);
  },

  listContentTemplates: async (): Promise<ContentTemplate[]> => {
    const { data } = await axiosInstance.get<ApiResponse<ContentTemplate[]>>(
      "/content-studio/templates",
    );
    return unwrap(data);
  },

  contentClaimCheck: async (payload: {
    claims: Array<{
      text: string;
      evidences?: Array<{ excerpt: string; sourceRef?: string }>;
    }>;
  }): Promise<Record<string, unknown>> => {
    const { data } = await axiosInstance.post<ApiResponse<Record<string, unknown>>>(
      "/content-studio/claim-check",
      payload,
    );
    return unwrap(data);
  },
});
