export type MetricsSnapshot = {
  http_requests_total: Record<string, number>;
  http_request_duration_ms_sum: Record<string, number>;
  http_request_duration_ms_count: Record<string, number>;
  valuation_jobs_total: Record<string, number>;
  valuation_job_duration_ms_sum: Record<string, number>;
  valuation_job_duration_ms_count: Record<string, number>;
  slo_violations: SLOViolation[];
};

export type SLOViolation = {
  slo_type: string;
  target: number;
  actual: number;
  timestamp: string;
};

export const SLO_TARGETS = {
  http_p99_latency_ms: 1000,
  http_error_rate_percent: 1,
  valuation_job_duration_ms: 30000,
  valuation_success_rate_percent: 99,
  api_availability_percent: 99.9,
} as const;

const metrics: MetricsSnapshot = {
  http_requests_total: {},
  http_request_duration_ms_sum: {},
  http_request_duration_ms_count: {},
  valuation_jobs_total: {},
  valuation_job_duration_ms_sum: {},
  valuation_job_duration_ms_count: {},
  slo_violations: [],
};

const buildKey = (method: string, route: string, status: number) =>
  `${method} ${route} ${status}`;

export const recordRequest = (params: {
  method: string;
  route: string;
  status: number;
  durationMs: number;
}) => {
  const key = buildKey(params.method, params.route, params.status);

  metrics.http_requests_total[key] =
    (metrics.http_requests_total[key] || 0) + 1;
  metrics.http_request_duration_ms_sum[key] =
    (metrics.http_request_duration_ms_sum[key] || 0) + params.durationMs;
  metrics.http_request_duration_ms_count[key] =
    (metrics.http_request_duration_ms_count[key] || 0) + 1;

  if (params.durationMs > SLO_TARGETS.http_p99_latency_ms) {
    metrics.slo_violations.push({
      slo_type: "http_p99_latency_ms",
      target: SLO_TARGETS.http_p99_latency_ms,
      actual: params.durationMs,
      timestamp: new Date().toISOString(),
    });
  }

  if (params.status >= 500) {
    const totalRequests = Object.values(metrics.http_requests_total).reduce(
      (a, b) => a + b,
      0
    );
    const errorRequests = Object.entries(metrics.http_requests_total)
      .filter(([key]) => key.endsWith(" 500") || key.endsWith(" 502"))
      .reduce((a, [, v]) => a + v, 0);
    const errorRate = (errorRequests / totalRequests) * 100;
    if (errorRate > SLO_TARGETS.http_error_rate_percent) {
      metrics.slo_violations.push({
        slo_type: "http_error_rate_percent",
        target: SLO_TARGETS.http_error_rate_percent,
        actual: errorRate,
        timestamp: new Date().toISOString(),
      });
    }
  }
};

export const recordValuationJob = (params: {
  status: "completed" | "failed";
  durationMs: number;
}) => {
  const key = params.status;
  metrics.valuation_jobs_total[key] =
    (metrics.valuation_jobs_total[key] || 0) + 1;
  metrics.valuation_job_duration_ms_sum[key] =
    (metrics.valuation_job_duration_ms_sum[key] || 0) + params.durationMs;
  metrics.valuation_job_duration_ms_count[key] =
    (metrics.valuation_job_duration_ms_count[key] || 0) + 1;

  if (params.durationMs > SLO_TARGETS.valuation_job_duration_ms) {
    metrics.slo_violations.push({
      slo_type: "valuation_job_duration_ms",
      target: SLO_TARGETS.valuation_job_duration_ms,
      actual: params.durationMs,
      timestamp: new Date().toISOString(),
    });
  }

  if (params.status === "failed") {
    const totalJobs =
      (metrics.valuation_jobs_total.completed || 0) +
      (metrics.valuation_jobs_total.failed || 0);
    const failedJobs = metrics.valuation_jobs_total.failed || 0;
    const successRate = ((totalJobs - failedJobs) / totalJobs) * 100;
    if (successRate < SLO_TARGETS.valuation_success_rate_percent) {
      metrics.slo_violations.push({
        slo_type: "valuation_success_rate_percent",
        target: SLO_TARGETS.valuation_success_rate_percent,
        actual: successRate,
        timestamp: new Date().toISOString(),
      });
    }
  }
};

export const calculateHttpP99Latency = (): number => {
  const latencies: number[] = [];
  for (const [key, count] of Object.entries(
    metrics.http_request_duration_ms_count
  )) {
    const duration =
      metrics.http_request_duration_ms_sum[key] /
      metrics.http_request_duration_ms_count[key];
    for (let i = 0; i < count; i++) {
      latencies.push(duration);
    }
  }
  if (latencies.length === 0) return 0;
  latencies.sort((a, b) => a - b);
  const p99Index = Math.floor(latencies.length * 0.99);
  return latencies[p99Index] || 0;
};

export const getSLOStatus = (): {
  slo_type: string;
  target: number;
  current: number;
  status: "ok" | "warning" | "critical";
}[] => {
  const p99Latency = calculateHttpP99Latency();

  const totalRequests = Object.values(metrics.http_requests_total).reduce(
    (a, b) => a + b,
    0
  );
  const errorRequests = Object.entries(metrics.http_requests_total)
    .filter(([key]) => key.endsWith(" 500") || key.endsWith(" 502"))
    .reduce((a, [, v]) => a + v, 0);
  const errorRate =
    totalRequests > 0 ? (errorRequests / totalRequests) * 100 : 0;

  const totalJobs =
    (metrics.valuation_jobs_total.completed || 0) +
    (metrics.valuation_jobs_total.failed || 0);
  const failedJobs = metrics.valuation_jobs_total.failed || 0;
  const successRate =
    totalJobs > 0 ? ((totalJobs - failedJobs) / totalJobs) * 100 : 100;

  return [
    {
      slo_type: "http_p99_latency_ms",
      target: SLO_TARGETS.http_p99_latency_ms,
      current: p99Latency,
      status:
        p99Latency <= SLO_TARGETS.http_p99_latency_ms * 0.8
          ? "ok"
          : p99Latency <= SLO_TARGETS.http_p99_latency_ms
          ? "warning"
          : "critical",
    },
    {
      slo_type: "http_error_rate_percent",
      target: SLO_TARGETS.http_error_rate_percent,
      current: errorRate,
      status:
        errorRate <= SLO_TARGETS.http_error_rate_percent * 0.5
          ? "ok"
          : errorRate <= SLO_TARGETS.http_error_rate_percent
          ? "warning"
          : "critical",
    },
    {
      slo_type: "valuation_success_rate_percent",
      target: SLO_TARGETS.valuation_success_rate_percent,
      current: successRate,
      status:
        successRate >= SLO_TARGETS.valuation_success_rate_percent * 0.99
          ? "ok"
          : successRate >= SLO_TARGETS.valuation_success_rate_percent
          ? "warning"
          : "critical",
    },
  ];
};

export const getMetricsSnapshot = (): MetricsSnapshot => ({
  http_requests_total: { ...metrics.http_requests_total },
  http_request_duration_ms_sum: { ...metrics.http_request_duration_ms_sum },
  http_request_duration_ms_count: {
    ...metrics.http_request_duration_ms_count,
  },
  valuation_jobs_total: { ...metrics.valuation_jobs_total },
  valuation_job_duration_ms_sum: {
    ...metrics.valuation_job_duration_ms_sum,
  },
  valuation_job_duration_ms_count: {
    ...metrics.valuation_job_duration_ms_count,
  },
  slo_violations: [...metrics.slo_violations.slice(-100)],
});

export const resetMetrics = (): void => {
  metrics.http_requests_total = {};
  metrics.http_request_duration_ms_sum = {};
  metrics.http_request_duration_ms_count = {};
  metrics.valuation_jobs_total = {};
  metrics.valuation_job_duration_ms_sum = {};
  metrics.valuation_job_duration_ms_count = {};
  metrics.slo_violations = [];
};
