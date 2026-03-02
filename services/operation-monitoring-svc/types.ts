export type AlertSeverity = "low" | "medium" | "high";

export interface CreateMonitoredCompanyInput {
  companyId: string;
  status?: "active" | "paused" | "archived";
  config?: Record<string, unknown>;
}

export interface CreateAlertRuleInput {
  name: string;
  conditions: Record<string, unknown>;
  severity?: AlertSeverity;
}

export interface MonitoringFilter {
  severity?: AlertSeverity;
  companyId?: string;
  days?: number;
}
