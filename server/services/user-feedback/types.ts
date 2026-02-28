import { z } from "zod";

// 反馈类型定义
export const FeedbackTypeSchema = z.enum([
  "query_feedback",
  "result_feedback",
  "ui_feedback",
  "bug_report",
  "feature_request",
  "other",
]);

export type FeedbackType = z.infer<typeof FeedbackTypeSchema>;

// 反馈评分级别
export const FeedbackScoreSchema = z.enum([
  "very_poor",
  "poor",
  "neutral",
  "good",
  "very_good",
]);

export type FeedbackScore = z.infer<typeof FeedbackScoreSchema>;

// 基础反馈输入
export interface BaseFeedbackInput {
  type: FeedbackType;
  userId?: string;
  sessionId?: string;
  source: string;
  content: string;
  score?: FeedbackScore;
  metadata?: Record<string, any>;
}

// 查询反馈输入
export interface QueryFeedbackInput extends BaseFeedbackInput {
  type: "query_feedback";
  query: string;
  queryType: string;
  resultIds?: string[];
  relevantResults?: string[];
  irrelevantResults?: string[];
}

// 结果反馈输入
export interface ResultFeedbackInput extends BaseFeedbackInput {
  type: "result_feedback";
  resultId: string;
  resultType: string;
  queryId?: string;
  relevance?: boolean;
  accuracy?: number;
  completeness?: number;
}

// 反馈处理状态
export const FeedbackStatusSchema = z.enum([
  "submitted",
  "processing",
  "processed",
  "dismissed",
  "archived",
]);

export type FeedbackStatus = z.infer<typeof FeedbackStatusSchema>;

// 反馈分析结果
export interface FeedbackAnalysisResult {
  feedbackId: string;
  sentiment: "positive" | "negative" | "neutral";
  topics: string[];
  severity?: "low" | "medium" | "high";
  actionRequired: boolean;
  actionSuggestion?: string;
  analyzedAt: Date;
}

// 模型优化建议
export interface ModelOptimizationSuggestion {
  suggestionId: string;
  feedbackIds: string[];
  modelType: string;
  optimizationType:
    | "parameter_adjustment"
    | "feature_addition"
    | "rule_update"
    | "data_enhancement";
  suggestion: string;
  priority: "low" | "medium" | "high";
  implemented: boolean;
  createdAt: Date;
  implementedAt?: Date;
}

// 反馈统计
export interface FeedbackStats {
  total: number;
  byType: Record<FeedbackType, number>;
  byScore: Record<FeedbackScore, number>;
  byStatus: Record<FeedbackStatus, number>;
  averageSentiment: number;
  recentFeedback: number; // 最近7天
  pendingActions: number;
}

// 反馈查询选项
export interface FeedbackQueryOptions {
  type?: FeedbackType;
  status?: FeedbackStatus;
  score?: FeedbackScore;
  userId?: string;
  sessionId?: string;
  startDate?: Date;
  endDate?: Date;
  limit?: number;
  offset?: number;
}

// 服务响应类型
export interface FeedbackServiceResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
}
