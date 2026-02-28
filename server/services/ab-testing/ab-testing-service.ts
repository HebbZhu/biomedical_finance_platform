import { randomUUID } from "node:crypto";

type ExperimentStatus =
  | "DRAFT"
  | "RUNNING"
  | "PAUSED"
  | "COMPLETED"
  | "ARCHIVED";

type ExperimentRecord = {
  id: string;
  name: string;
  description?: string;
  type: string;
  status: ExperimentStatus;
  startDate?: string;
  endDate?: string;
  variants: any[];
  metrics: any[];
  trafficAllocation?: number;
  segmentationRules?: Record<string, any>;
  tags?: string[];
  createdAt: string;
  updatedAt: string;
};

type EventRecord = {
  id: string;
  experimentId: string;
  userId?: string;
  sessionId?: string;
  variantName: string;
  eventType: string;
  eventValue?: number;
  metadata?: Record<string, any>;
  timestamp: string;
};

type EvaluationRecord = {
  id: string;
  experimentId: string;
  name: string;
  description?: string;
  metrics: string[];
  evaluationInterval?: number;
  automatedActions?: Record<string, any>;
  createdAt: string;
  updatedAt: string;
};

class ABTestingService {
  private experiments = new Map<string, ExperimentRecord>();
  private events = new Map<string, EventRecord[]>();
  private evaluations = new Map<string, EvaluationRecord>();

  async createExperiment(input: any) {
    const now = new Date().toISOString();
    const id = randomUUID();
    const record: ExperimentRecord = {
      id,
      name: input.name,
      description: input.description,
      type: input.type,
      status: "DRAFT",
      startDate: input.startDate,
      endDate: input.endDate,
      variants: input.variants ?? [],
      metrics: input.metrics ?? [],
      trafficAllocation: input.trafficAllocation,
      segmentationRules: input.segmentationRules,
      tags: input.tags,
      createdAt: now,
      updatedAt: now,
    };
    this.experiments.set(id, record);
    return record;
  }

  async getExperiment(experimentId: string) {
    return this.experiments.get(experimentId) ?? null;
  }

  async getExperiments(filters: any = {}) {
    let items = Array.from(this.experiments.values());
    if (filters.status)
      items = items.filter((e) => e.status === filters.status);
    if (filters.type) items = items.filter((e) => e.type === filters.type);
    return { items, total: items.length };
  }

  async startExperiment(experimentId: string) {
    return this.updateStatus(experimentId, "RUNNING");
  }

  async pauseExperiment(experimentId: string) {
    return this.updateStatus(experimentId, "PAUSED");
  }

  async completeExperiment(experimentId: string) {
    return this.updateStatus(experimentId, "COMPLETED");
  }

  async archiveExperiment(experimentId: string) {
    return this.updateStatus(experimentId, "ARCHIVED");
  }

  private async updateStatus(experimentId: string, status: ExperimentStatus) {
    const existing = this.experiments.get(experimentId);
    if (!existing) throw new Error("Experiment not found");
    const updated: ExperimentRecord = {
      ...existing,
      status,
      updatedAt: new Date().toISOString(),
    };
    this.experiments.set(experimentId, updated);
    return updated;
  }

  async trackEvent(input: any) {
    const event: EventRecord = {
      id: randomUUID(),
      experimentId: input.experimentId,
      userId: input.userId,
      sessionId: input.sessionId,
      variantName: input.variantName,
      eventType: input.eventType,
      eventValue: input.eventValue,
      metadata: input.metadata,
      timestamp: input.timestamp ?? new Date().toISOString(),
    };
    const current = this.events.get(event.experimentId) ?? [];
    current.push(event);
    this.events.set(event.experimentId, current);
    return event;
  }

  async getExperimentStats(experimentId: string) {
    const events = this.events.get(experimentId) ?? [];
    const byVariant: Record<string, { events: number }> = {};
    for (const e of events) {
      byVariant[e.variantName] = byVariant[e.variantName] ?? { events: 0 };
      byVariant[e.variantName].events += 1;
    }
    return {
      experimentId,
      totalEvents: events.length,
      variants: byVariant,
    };
  }

  async analyzeExperiment(experimentId: string) {
    const stats = await this.getExperimentStats(experimentId);
    const variants = Object.entries(stats.variants).map(([variant, data]) => ({
      variant,
      events: data.events,
    }));
    return {
      experimentId,
      significance: false,
      winner: variants.sort((a, b) => b.events - a.events)[0]?.variant,
      variants,
    };
  }

  async createAutomatedEvaluation(input: any) {
    const id = randomUUID();
    const now = new Date().toISOString();
    const evaluation: EvaluationRecord = {
      id,
      experimentId: input.experimentId,
      name: input.name,
      description: input.description,
      metrics: input.metrics ?? [],
      evaluationInterval: input.evaluationInterval,
      automatedActions: input.automatedActions,
      createdAt: now,
      updatedAt: now,
    };
    this.evaluations.set(id, evaluation);
    return evaluation;
  }

  async runAutomatedEvaluation(evaluationId: string) {
    const evaluation = this.evaluations.get(evaluationId);
    if (!evaluation) throw new Error("Evaluation not found");
    const stats = await this.getExperimentStats(evaluation.experimentId);
    return {
      evaluationId,
      experimentId: evaluation.experimentId,
      status: "completed",
      evaluatedAt: new Date().toISOString(),
      stats,
    };
  }
}

export const abTestingService = new ABTestingService();
