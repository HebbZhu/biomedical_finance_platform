import { randomUUID } from "node:crypto";
import type {
  FeedbackAnalysisResult,
  FeedbackQueryOptions,
  FeedbackServiceResponse,
  FeedbackStats,
  FeedbackStatus,
  ModelOptimizationSuggestion,
} from "./types";

type FeedbackRecord = {
  id: string;
  tenantId: string;
  type: string;
  status: FeedbackStatus;
  source?: string;
  content?: string;
  score?: string;
  userId?: string;
  sessionId?: string;
  metadata?: Record<string, any>;
  createdAt: Date;
  updatedAt: Date;
};

class FeedbackService {
  private feedbacks: FeedbackRecord[] = [];
  private suggestions: ModelOptimizationSuggestion[] = [];

  async createFeedback(
    input: any,
    tenantId: string,
  ): Promise<FeedbackServiceResponse<FeedbackRecord>> {
    const now = new Date();
    const feedback: FeedbackRecord = {
      id: randomUUID(),
      tenantId,
      type: input.type ?? "other",
      status: "submitted",
      source: input.source,
      content: input.content,
      score: input.score,
      userId: input.userId,
      sessionId: input.sessionId,
      metadata: input.metadata,
      createdAt: now,
      updatedAt: now,
    };
    this.feedbacks.push(feedback);
    return { success: true, data: feedback };
  }

  async getFeedback(
    id: string,
    tenantId: string,
  ): Promise<FeedbackServiceResponse<FeedbackRecord>> {
    const feedback = this.feedbacks.find(
      (f) => f.id === id && f.tenantId === tenantId,
    );
    if (!feedback) return { success: false, error: "Feedback not found" };
    return { success: true, data: feedback };
  }

  async getFeedbacks(
    options: FeedbackQueryOptions,
    tenantId: string,
  ): Promise<
    FeedbackServiceResponse<{ items: FeedbackRecord[]; total: number }>
  > {
    let items = this.feedbacks.filter((f) => f.tenantId === tenantId);
    if (options.type) items = items.filter((f) => f.type === options.type);
    if (options.status)
      items = items.filter((f) => f.status === options.status);
    if (options.score) items = items.filter((f) => f.score === options.score);
    if (options.userId)
      items = items.filter((f) => f.userId === options.userId);
    if (options.sessionId)
      items = items.filter((f) => f.sessionId === options.sessionId);
    if (options.startDate)
      items = items.filter((f) => f.createdAt >= options.startDate!);
    if (options.endDate)
      items = items.filter((f) => f.createdAt <= options.endDate!);
    const offset = options.offset ?? 0;
    const limit = options.limit ?? items.length;
    const paged = items.slice(offset, offset + limit);
    return { success: true, data: { items: paged, total: items.length } };
  }

  async updateFeedbackStatus(
    id: string,
    status: FeedbackStatus,
    tenantId: string,
  ): Promise<FeedbackServiceResponse<FeedbackRecord>> {
    const feedback = this.feedbacks.find(
      (f) => f.id === id && f.tenantId === tenantId,
    );
    if (!feedback) return { success: false, error: "Feedback not found" };
    feedback.status = status;
    feedback.updatedAt = new Date();
    return { success: true, data: feedback };
  }

  async analyzeFeedback(
    id: string,
    tenantId: string,
  ): Promise<FeedbackServiceResponse<FeedbackAnalysisResult>> {
    const feedback = this.feedbacks.find(
      (f) => f.id === id && f.tenantId === tenantId,
    );
    if (!feedback) return { success: false, error: "Feedback not found" };

    const sentiment: FeedbackAnalysisResult["sentiment"] =
      feedback.score === "very_good" || feedback.score === "good"
        ? "positive"
        : feedback.score === "very_poor" || feedback.score === "poor"
          ? "negative"
          : "neutral";

    const result: FeedbackAnalysisResult = {
      feedbackId: id,
      sentiment,
      topics: [feedback.type],
      severity: sentiment === "negative" ? "medium" : "low",
      actionRequired: sentiment === "negative",
      actionSuggestion:
        sentiment === "negative"
          ? "Review model output and UI flow"
          : "No immediate action",
      analyzedAt: new Date(),
    };

    if (result.actionRequired) {
      this.suggestions.push({
        suggestionId: randomUUID(),
        feedbackIds: [id],
        modelType: "general",
        optimizationType: "rule_update",
        suggestion: result.actionSuggestion ?? "Investigate",
        priority: "medium",
        implemented: false,
        createdAt: new Date(),
      });
    }

    return { success: true, data: result };
  }

  async getFeedbackStats(
    tenantId: string,
  ): Promise<FeedbackServiceResponse<FeedbackStats>> {
    const items = this.feedbacks.filter((f) => f.tenantId === tenantId);
    const byType: any = {};
    const byScore: any = {};
    const byStatus: any = {};
    for (const item of items) {
      byType[item.type] = (byType[item.type] ?? 0) + 1;
      if (item.score) byScore[item.score] = (byScore[item.score] ?? 0) + 1;
      byStatus[item.status] = (byStatus[item.status] ?? 0) + 1;
    }
    return {
      success: true,
      data: {
        total: items.length,
        byType,
        byScore,
        byStatus,
        averageSentiment: 0,
        recentFeedback: items.length,
        pendingActions: this.suggestions.filter((s) => !s.implemented).length,
      } as FeedbackStats,
    };
  }

  async getModelOptimizationSuggestions(
    tenantId: string,
    options: { implemented?: boolean; priority?: string },
  ): Promise<FeedbackServiceResponse<ModelOptimizationSuggestion[]>> {
    let items = this.suggestions;
    if (options.implemented !== undefined)
      items = items.filter((s) => s.implemented === options.implemented);
    if (options.priority)
      items = items.filter((s) => s.priority === options.priority);
    return { success: true, data: items };
  }

  async markSuggestionAsImplemented(
    suggestionId: string,
    _tenantId: string,
  ): Promise<FeedbackServiceResponse<ModelOptimizationSuggestion>> {
    const suggestion = this.suggestions.find(
      (s) => s.suggestionId === suggestionId,
    );
    if (!suggestion) return { success: false, error: "Suggestion not found" };
    suggestion.implemented = true;
    suggestion.implementedAt = new Date();
    return { success: true, data: suggestion };
  }
}

export const feedbackService = new FeedbackService();
