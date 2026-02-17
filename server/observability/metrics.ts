export type MetricsSnapshot = {
  http_requests_total: Record<string, number>;
  http_request_duration_ms_sum: Record<string, number>;
  http_request_duration_ms_count: Record<string, number>;
  valuation_jobs_total: Record<string, number>;
  valuation_job_duration_ms_sum: Record<string, number>;
  valuation_job_duration_ms_count: Record<string, number>;
};

const metrics: MetricsSnapshot = {
  http_requests_total: {},
  http_request_duration_ms_sum: {},
  http_request_duration_ms_count: {},
  valuation_jobs_total: {},
  valuation_job_duration_ms_sum: {},
  valuation_job_duration_ms_count: {}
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

  metrics.http_requests_total[key] = (metrics.http_requests_total[key] || 0) + 1;
  metrics.http_request_duration_ms_sum[key] =
    (metrics.http_request_duration_ms_sum[key] || 0) + params.durationMs;
  metrics.http_request_duration_ms_count[key] =
    (metrics.http_request_duration_ms_count[key] || 0) + 1;
};

export const recordValuationJob = (params: {
  status: "completed" | "failed";
  durationMs: number;
}) => {
  const key = params.status;
  metrics.valuation_jobs_total[key] = (metrics.valuation_jobs_total[key] || 0) + 1;
  metrics.valuation_job_duration_ms_sum[key] =
    (metrics.valuation_job_duration_ms_sum[key] || 0) + params.durationMs;
  metrics.valuation_job_duration_ms_count[key] =
    (metrics.valuation_job_duration_ms_count[key] || 0) + 1;
};

export const getMetricsSnapshot = (): MetricsSnapshot => ({
  http_requests_total: { ...metrics.http_requests_total },
  http_request_duration_ms_sum: { ...metrics.http_request_duration_ms_sum },
  http_request_duration_ms_count: { ...metrics.http_request_duration_ms_count },
  valuation_jobs_total: { ...metrics.valuation_jobs_total },
  valuation_job_duration_ms_sum: { ...metrics.valuation_job_duration_ms_sum },
  valuation_job_duration_ms_count: { ...metrics.valuation_job_duration_ms_count }
});
