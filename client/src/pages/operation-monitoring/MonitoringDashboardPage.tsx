import { useQuery } from "@tanstack/react-query";
import { Activity, Bell, Building2, ShieldAlert } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { api } from "@/lib/api";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useLanguage } from "@/contexts/LanguageContext";
import { Badge } from "@/components/ui/badge";

export default function MonitoringDashboardPage() {
  const { t } = useLanguage();

  const overviewQuery = useQuery({
    queryKey: ["operation-monitoring-overview"],
    queryFn: () => api.getOperationMonitoringOverview(),
  });

  const eventsQuery = useQuery({
    queryKey: ["operation-monitoring-events-dashboard"],
    queryFn: () => api.listRiskEvents({ days: 14 }),
  });

  const companiesQuery = useQuery({
    queryKey: ["operation-monitoring-companies-dashboard"],
    queryFn: () => api.listMonitoredCompanies(),
  });

  return (
    <div className="space-y-6 p-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">
          {t("operationMonitoring.dashboard.title", "监测总览")}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {t(
            "operationMonitoring.dashboard.subtitle",
            "聚合展示监测企业规模、预警活跃度与近期风险分布。",
          )}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Building2 className="h-4 w-4 text-blue-600" />
              {t("operationMonitoring.dashboard.monitoredCompanies", "监测企业数")}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-4xl font-semibold text-blue-600">
              {overviewQuery.data?.monitoredCompanies ?? 0}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Bell className="h-4 w-4 text-amber-600" />
              {t("operationMonitoring.dashboard.activeAlerts", "活跃预警数")}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-4xl font-semibold text-amber-600">
              {overviewQuery.data?.activeAlerts ?? 0}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Activity className="h-4 w-4 text-emerald-600" />
              {t("operationMonitoring.dashboard.recentEvents", "近 14 天事件数")}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-4xl font-semibold text-emerald-600">
              {eventsQuery.data?.total ?? 0}
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">
              {t("operationMonitoring.dashboard.riskDistribution", "风险等级分布")}
            </CardTitle>
          </CardHeader>
          <CardContent className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={overviewQuery.data?.riskDistribution ?? []}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="severity" />
                <YAxis />
                <Tooltip />
                <Bar dataKey="count" fill="#2563eb" />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg">
              {t("operationMonitoring.dashboard.latestEvents", "最新风险事件")}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {(eventsQuery.data?.items.length ?? 0) === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
                {t("operationMonitoring.dashboard.noEvents", "暂无近期风险事件")}
              </p>
            ) : (
              eventsQuery.data?.items.slice(0, 8).map((event) => (
                <div key={event.id} className="rounded-lg border p-3">
                  <div className="flex items-center justify-between gap-3">
                    <p className="font-medium">{event.title}</p>
                    <Badge
                      className={
                        event.severity === "high"
                          ? "bg-red-100 text-red-700"
                          : event.severity === "medium"
                            ? "bg-amber-100 text-amber-700"
                            : "bg-slate-100 text-slate-700"
                      }
                    >
                      {event.severity}
                    </Badge>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {event.company?.name ?? event.companyId} · {new Date(event.occurredAt).toLocaleString()}
                  </p>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <ShieldAlert className="h-5 w-5 text-indigo-600" />
            {t("operationMonitoring.dashboard.companyStatus", "监测企业状态")}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {(companiesQuery.data?.items.length ?? 0) === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              {t("operationMonitoring.dashboard.noCompanies", "暂无监测企业")}
            </p>
          ) : (
            companiesQuery.data?.items.slice(0, 10).map((company) => (
              <div key={company.id} className="flex items-center justify-between rounded-lg border p-3">
                <div>
                  <p className="font-medium">{company.company.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {company.company.industry || "未知行业"} / {company.company.region || "未知区域"}
                  </p>
                </div>
                <Badge variant="secondary">{company.status}</Badge>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
