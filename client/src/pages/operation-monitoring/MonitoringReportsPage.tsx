import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { FileText, PlusCircle } from "lucide-react";
import { api } from "@/lib/api";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { useLanguage } from "@/contexts/LanguageContext";

const REPORT_TYPE_OPTIONS = ["summary", "weekly", "monthly"];

type ReportSummary = {
  riskEventCount?: number;
  highSeverityEventCount?: number;
  openAlertCount?: number;
};

const extractSummary = (content: Record<string, unknown> | null | undefined): ReportSummary => {
  const summary = content?.summary;
  if (!summary || typeof summary !== "object" || Array.isArray(summary)) {
    return {};
  }
  const typed = summary as Record<string, unknown>;
  return {
    riskEventCount:
      typeof typed.riskEventCount === "number" ? typed.riskEventCount : undefined,
    highSeverityEventCount:
      typeof typed.highSeverityEventCount === "number"
        ? typed.highSeverityEventCount
        : undefined,
    openAlertCount:
      typeof typed.openAlertCount === "number" ? typed.openAlertCount : undefined,
  };
};

export default function MonitoringReportsPage() {
  const { t } = useLanguage();
  const queryClient = useQueryClient();
  const [monitoredCompanyId, setMonitoredCompanyId] = useState("");
  const [reportType, setReportType] = useState("summary");

  const companiesQuery = useQuery({
    queryKey: ["monitoring-report-companies"],
    queryFn: () => api.listMonitoredCompanies(),
  });

  useEffect(() => {
    if (!monitoredCompanyId && companiesQuery.data?.items.length) {
      setMonitoredCompanyId(companiesQuery.data.items[0].id);
    }
  }, [companiesQuery.data?.items, monitoredCompanyId]);

  const reportsQuery = useQuery({
    queryKey: ["monitoring-reports"],
    queryFn: () => api.listMonitoringReports({ limit: 100 }),
  });

  const createReportMutation = useMutation({
    mutationFn: () =>
      api.createMonitoringReport({
        monitoredCompanyId,
        reportType,
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["monitoring-reports"] });
    },
  });

  return (
    <div className="space-y-6 p-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">
          {t("operationMonitoring.reports.title", "监测报告")}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {t(
            "operationMonitoring.reports.subtitle",
            "按企业生成风险监测报告，支持后续下载与归档。",
          )}
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{t("operationMonitoring.reports.generate", "生成新报告")}</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-3 md:grid-cols-3">
          <Select value={monitoredCompanyId} onValueChange={setMonitoredCompanyId}>
            <SelectTrigger>
              <SelectValue
                placeholder={t("operationMonitoring.reports.selectCompany", "请选择监测企业")}
              />
            </SelectTrigger>
            <SelectContent>
              {(companiesQuery.data?.items ?? []).map((item) => (
                <SelectItem key={item.id} value={item.id}>
                  {item.company.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={reportType} onValueChange={setReportType}>
            <SelectTrigger>
              <SelectValue
                placeholder={t("operationMonitoring.reports.selectType", "报告类型")}
              />
            </SelectTrigger>
            <SelectContent>
              {REPORT_TYPE_OPTIONS.map((type) => (
                <SelectItem key={type} value={type}>
                  {type}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Button
            disabled={!monitoredCompanyId || createReportMutation.isPending}
            onClick={() => createReportMutation.mutate()}
          >
            <PlusCircle className="mr-2 h-4 w-4" />
            {t("operationMonitoring.reports.generateNow", "立即生成")}
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>
            {t("operationMonitoring.reports.listTitle", "历史报告")} ({reportsQuery.data?.total ?? 0})
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {(reportsQuery.data?.items.length ?? 0) === 0 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">
              {t("operationMonitoring.reports.empty", "暂无监测报告")}
            </p>
          ) : (
            reportsQuery.data?.items.map((item) => {
              const summary = extractSummary(item.content ?? undefined);
              return (
                <div key={item.id} className="rounded-lg border p-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="flex items-center gap-2 font-medium">
                        <FileText className="h-4 w-4 text-blue-600" />
                        {item.monitoredCompany.company.name}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {new Date(item.createdAt).toLocaleString()} · {item.reportType}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant="secondary">{item.status}</Badge>
                      <Badge>{item.createdBy || "system"}</Badge>
                    </div>
                  </div>

                  <div className="mt-3 grid grid-cols-1 gap-2 text-sm md:grid-cols-3">
                    <div className="rounded-md bg-muted p-2">
                      {t("operationMonitoring.reports.riskEventCount", "风险事件")}: {summary.riskEventCount ?? "-"}
                    </div>
                    <div className="rounded-md bg-muted p-2">
                      {t("operationMonitoring.reports.highRiskCount", "高风险事件")}: {summary.highSeverityEventCount ?? "-"}
                    </div>
                    <div className="rounded-md bg-muted p-2">
                      {t("operationMonitoring.reports.openAlertCount", "活跃预警")}: {summary.openAlertCount ?? "-"}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </CardContent>
      </Card>
    </div>
  );
}
