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

export default function RiskEventsPage() {
  const { t } = useLanguage();
  const [severity, setSeverity] = useState<"all" | "low" | "medium" | "high">(
    "all",
  );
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
          {t("operationMonitoring.events.title", "Risk Events Timeline")}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {t(
            "operationMonitoring.events.subtitle",
            "Filter events by severity and time range and inspect details.",
          )}
        </p>
      </div>

      <Card>
        <CardContent className="grid grid-cols-1 gap-3 p-4 md:grid-cols-2">
          <Select value={severity} onValueChange={(value) => setSeverity(value as any)}>
            <SelectTrigger>
              <SelectValue
                placeholder={t(
                  "operationMonitoring.events.severityPlaceholder",
                  "Severity",
                )}
              />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">
                {t("operationMonitoring.events.severityAll", "All Severities")}
              </SelectItem>
              <SelectItem value="low">
                {t("operationMonitoring.common.severityLow", "Low")}
              </SelectItem>
              <SelectItem value="medium">
                {t("operationMonitoring.common.severityMedium", "Medium")}
              </SelectItem>
              <SelectItem value="high">
                {t("operationMonitoring.common.severityHigh", "High")}
              </SelectItem>
            </SelectContent>
          </Select>
          <Select value={days} onValueChange={setDays}>
            <SelectTrigger>
              <SelectValue
                placeholder={t(
                  "operationMonitoring.events.timeRangePlaceholder",
                  "Time Range",
                )}
              />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="7">
                {t("operationMonitoring.events.range7", "Last 7 days")}
              </SelectItem>
              <SelectItem value="30">
                {t("operationMonitoring.events.range30", "Last 30 days")}
              </SelectItem>
              <SelectItem value="90">
                {t("operationMonitoring.events.range90", "Last 90 days")}
              </SelectItem>
            </SelectContent>
          </Select>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>
            {t("operationMonitoring.events.listTitle", "Event List")} (
            {data?.total ?? 0})
          </CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="py-8 text-center text-sm text-muted-foreground">
              {t("operationMonitoring.events.loading", "Loading...")}
            </div>
          ) : (data?.items.length ?? 0) === 0 ? (
            <div className="py-8 text-center text-sm text-muted-foreground">
              {t("operationMonitoring.events.empty", "No events")}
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
                          {t("operationMonitoring.events.companyPrefix", "Company")}
                          : {event.company?.name ?? event.companyId}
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
                            ? t("operationMonitoring.common.severityHigh", "High")
                            : event.severity === "medium"
                              ? t(
                                  "operationMonitoring.common.severityMedium",
                                  "Medium",
                                )
                              : t("operationMonitoring.common.severityLow", "Low")}
                        </Badge>
                        <span className="flex items-center gap-1 text-xs text-muted-foreground">
                          <Clock3 className="h-3 w-3" />
                          {new Date(event.occurredAt).toLocaleString()}
                        </span>
                      </div>
                    </div>
                    <p className="mt-2 text-sm text-muted-foreground">
                      {event.description ||
                        t(
                          "operationMonitoring.events.noDescription",
                          "No additional description",
                        )}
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

