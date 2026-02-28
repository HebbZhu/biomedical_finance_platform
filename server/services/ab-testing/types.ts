// A/B测试类型定义
export type ExperimentStatus =
  | "draft"
  | "running"
  | "paused"
  | "completed"
  | "archived";

export type TrafficAllocation = Record<string, number>; // { 'A': 50, 'B': 50 }

export type ExperimentType = "feature" | "model" | "ui" | "algorithm" | "other";

export type MetricType =
  | "clickthrough"
  | "conversion"
  | "engagement"
  | "accuracy"
  | "speed"
  | "satisfaction"
  | "other";

export type HypothesisDirection = "increase" | "decrease" | "no_change";

export type StatisticalTestType =
  | "t-test"
  | "chi-square"
  | "mann-whitney"
  | "anova";

// 实验配置类型
export interface ExperimentConfig {
  id: string;
  name: string;
  description: string;
  type: ExperimentType;
  status: ExperimentStatus;
  trafficAllocation: TrafficAllocation;
  startDate: Date;
  endDate?: Date;
  metrics: MetricConfig[];
  variants: VariantConfig[];
  targeting?: TargetingConfig;
  hypothesis?: HypothesisConfig;
  statisticalTest?: StatisticalTestConfig;
  metadata?: Record<string, any>;
  createdAt: Date;
  updatedAt: Date;
}

// 变体配置类型
export interface VariantConfig {
  id: string;
  name: string;
  description: string;
  isControl: boolean;
  configuration: Record<string, any>;
  weight: number;
}

// 指标配置类型
export interface MetricConfig {
  id: string;
  name: string;
  type: MetricType;
  description: string;
  primary: boolean;
  targetValue?: number;
  hypothesisDirection: HypothesisDirection;
  aggregation: "sum" | "average" | "count" | "rate" | "median";
  sampleSize?: number;
  minimumDetectableEffect?: number;
  confidenceLevel?: number;
}

// 目标人群配置类型
export interface TargetingConfig {
  audiences: string[];
  countries?: string[];
  languages?: string[];
  deviceTypes?: string[];
  userSegments?: string[];
  excludeUsers?: string[];
  includeUsers?: string[];
}

// 假设配置类型
export interface HypothesisConfig {
  nullHypothesis: string;
  alternativeHypothesis: string;
  significanceLevel: number;
  power: number;
  minimumSampleSize: number;
}

// 统计测试配置类型
export interface StatisticalTestConfig {
  type: StatisticalTestType;
  confidenceLevel: number;
  power: number;
  minimumSampleSize: number;
  minimumDetectableEffect: number;
}

// 实验结果类型
export interface ExperimentResult {
  experimentId: string;
  variantId: string;
  metricId: string;
  value: number;
  sampleSize: number;
  confidenceInterval: [number, number];
  pValue?: number;
  zScore?: number;
  isSignificant: boolean;
  improvement?: number; // 相对于对照组的改进百分比
  createdAt: Date;
  updatedAt: Date;
}

// 实验事件类型
export interface ExperimentEvent {
  id: string;
  experimentId: string;
  variantId: string;
  userId: string;
  sessionId: string;
  eventType: string;
  metricId?: string;
  value?: number;
  timestamp: Date;
  metadata?: Record<string, any>;
}

// 实验统计类型
export interface ExperimentStats {
  experimentId: string;
  totalEvents: number;
  totalUsers: number;
  byVariant: Record<
    string,
    {
      events: number;
      users: number;
      conversionRate?: number;
      averageValue?: number;
    }
  >;
  startDate: Date;
  endDate?: Date;
  lastUpdated: Date;
}

// 自动化评估配置类型
export interface AutomatedEvaluationConfig {
  id: string;
  name: string;
  description: string;
  experimentIds: string[];
  metrics: string[];
  schedule: {
    type: "cron" | "interval" | "manual";
    value: string;
  };
  notifications: NotificationConfig[];
  alerts: AlertConfig[];
  createdAt: Date;
  updatedAt: Date;
}

// 通知配置类型
export interface NotificationConfig {
  type: "email" | "webhook" | "slack" | "system";
  recipients: string[];
  events: string[];
  template: string;
  enabled: boolean;
}

// 告警配置类型
export interface AlertConfig {
  metricId: string;
  threshold: number;
  direction: "above" | "below";
  severity: "info" | "warning" | "error" | "critical";
  enabled: boolean;
}

// 评估结果类型
export interface EvaluationResult {
  id: string;
  evaluationId: string;
  experimentId: string;
  timestamp: Date;
  metrics: Record<
    string,
    {
      value: number;
      threshold: number;
      status: "pass" | "fail" | "warning";
      message: string;
    }
  >;
  overallStatus: "pass" | "fail" | "warning";
  recommendations: string[];
  metadata?: Record<string, any>;
}

// 实验分析类型
export interface ExperimentAnalysis {
  experimentId: string;
  results: ExperimentResult[];
  stats: ExperimentStats;
  conclusions: string[];
  recommendations: string[];
  significance: boolean;
  winner?: string;
  confidence: number;
  analyzedAt: Date;
}

// 自动化报告类型
export interface AutomatedReport {
  id: string;
  name: string;
  type: "daily" | "weekly" | "monthly" | "custom";
  experiments: string[];
  metrics: string[];
  format: "pdf" | "html" | "csv" | "json";
  recipients: string[];
  schedule: string; // cron expression
  lastGeneratedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}
