import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, Clock3 } from "lucide-react";
import { api } from "@/lib/api";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useLanguage } from "@/contexts/LanguageContext";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";

type SeverityFilter = "all" | "low" | "medium" | "high";

export default function RiskEventsPage() {
  const { t } = useLanguage();
  const [severity, setSeverity] = useState<SeverityFilter>("all");
  const [days, setDays] = useState("30");

  const params = useMemo(
    () => ({
      severity: severity === "all" ? undefined : severity,
      days: Number(days),
    }),
    [days, severity],
  );

  const { data, isLoading } = useQuery({
    queryKey: ["monitoring-risk-events", params],
    queryFn: () => api.listRiskEvents(params),
  });

  return (
    <div className="space-y-6 p-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">
          {t("operationMonitoring.events.title", "风险事件时间线")}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {t(
            "operationMonitoring.events.subtitle",
            "按严重等级与时间范围筛选事件并查看详情。",
          )}
        </p>
      </div>

      <Card>
        <CardContent className="grid grid-cols-1 gap-3 p-4 md:grid-cols-2">
          <Select value={severity} onValueChange={(value) => setSeverity(value as SeverityFilter)}>
            <SelectTrigger>
              <SelectValue
                placeholder={t(
                  "operationMonitoring.events.severityPlaceholder",
                  "严重等级",
                )}
              />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">
                {t("operationMonitoring.events.severityAll", "全部等级")}
              </SelectItem>
              <SelectItem value="low">
                {t("operationMonitoring.common.severityLow", "低")}
              </SelectItem>
              <SelectItem value="medium">
                {t("operationMonitoring.common.severityMedium", "中")}
              </SelectItem>
              <SelectItem value="high">
                {t("operationMonitoring.common.severityHigh", "高")}
              </SelectItem>
            </SelectContent>
          </Select>
          <Select value={days} onValueChange={setDays}>
            <SelectTrigger>
              <SelectValue
                placeholder={t(
                  "operationMonitoring.events.timeRangePlaceholder",
                  "时间范围",
                )}
              />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="7">
                {t("operationMonitoring.events.range7", "近 7 天")}
              </SelectItem>
              <SelectItem value="30">
                {t("operationMonitoring.events.range30", "近 30 天")}
              </SelectItem>
              <SelectItem value="90">
                {t("operationMonitoring.events.range90", "近 90 天")}
              </SelectItem>
            </SelectContent>
          </Select>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>
            {t("operationMonitoring.events.listTitle", "事件列表")} (
            {data?.total ?? 0})
          </CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="py-8 text-center text-sm text-muted-foreground">
              {t("operationMonitoring.events.loading", "加载中...")}
            </div>
          ) : (data?.items.length ?? 0) === 0 ? (
            <div className="py-8 text-center text-sm text-muted-foreground">
              {t("operationMonitoring.events.empty", "暂无事件")}
            </div>
          ) : (
            <div className="space-y-4">
              {data?.items.map((event) => (
                <div
                  key={event.id}
                  className="relative border-l-2 border-slate-200 pl-4"
                >
                  <div className="absolute -left-[10px] top-1 rounded-full border bg-white p-1">
                    <AlertTriangle className="h-3 w-3 text-red-500" />
                  </div>
                  <div className="rounded-lg border p-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="font-medium">{event.title}</p>
                        <p className="text-xs text-muted-foreground">
                          {t("operationMonitoring.events.companyPrefix", "企业")}:
                          {" "}
                          {event.company?.name ?? event.companyId}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge
                          className={
                            event.severity === "high"
                              ? "bg-red-100 text-red-700"
                              : event.severity === "medium"
                                ? "bg-amber-100 text-amber-700"
                                : "bg-slate-100 text-slate-700"
                          }
                        >
                          {event.severity === "high"
                            ? t("operationMonitoring.common.severityHigh", "高")
                            : event.severity === "medium"
                              ? t("operationMonitoring.common.severityMedium", "中")
                              : t("operationMonitoring.common.severityLow", "低")}
                        </Badge>
                        <span className="flex items-center gap-1 text-xs text-muted-foreground">
                          <Clock3 className="h-3 w-3" />
                          {new Date(event.occurredAt).toLocaleString()}
                        </span>
                      </div>
                    </div>
                    <p className="mt-2 text-sm text-muted-foreground">
                      {event.description ||
                        t("operationMonitoring.events.noDescription", "暂无补充描述")}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
