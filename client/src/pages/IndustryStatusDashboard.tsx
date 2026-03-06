import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  TrendingUp,
  RefreshCw,
  Flame,
  CircleDollarSign,
  GitBranch,
} from "lucide-react";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useLanguage } from "@/contexts/LanguageContext";
import {
  ResponsiveContainer,
  Line,
  LineChart,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";

const normalizeTrend = (trend: string) => {
  const value = trend.trim().toLowerCase();
  if (["上升", "rising", "up"].includes(value)) return "rising";
  if (["下降", "declining", "down"].includes(value)) return "declining";
  return "stable";
};

export default function IndustryStatusDashboard() {
  const { t } = useLanguage();
  const { data, isLoading, refetch } = useQuery({
    queryKey: ["industry-status-overview"],
    queryFn: () => api.getIndustryStatusOverview(),
  });

  const chartData = useMemo(
    () =>
      (data?.hotspotsSummary ?? []).map((item) => ({
        name: item.title.slice(0, 12),
        score: item.score,
      })),
    [data],
  );

  if (isLoading) {
    return (
      <div className="p-6 text-sm text-muted-foreground">
        {t("industryStatus.dashboard.loading", "加载中...")}
      </div>
    );
  }

  return (
    <div className="space-y-6 p-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">
            {t("industryStatus.dashboard.title", "产业趋势大屏")}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {t(
              "industryStatus.dashboard.subtitle",
              "聚合展示趋势指数、热点摘要、资本流向和活跃技术赛道。",
            )}
          </p>
        </div>
        <Button variant="outline" onClick={() => refetch()}>
          <RefreshCw className="mr-2 h-4 w-4" />
          {t("industryStatus.dashboard.refresh", "刷新数据")}
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <TrendingUp className="h-4 w-4 text-blue-600" />
              {t("industryStatus.dashboard.trendIndex", "趋势指数")}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-4xl font-bold text-blue-600">
              {Math.round((data?.trendIndex ?? 0) * 100)}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <CircleDollarSign className="h-4 w-4 text-emerald-600" />
              {t("industryStatus.dashboard.capitalFlowTotal", "资本流动总额")}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-4xl font-bold text-emerald-600">
              {(data?.capitalFlowTotal ?? 0).toLocaleString()}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <GitBranch className="h-4 w-4 text-purple-600" />
              {t("industryStatus.dashboard.activeTrackCount", "活跃技术赛道")}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-4xl font-bold text-purple-600">
              {data?.activeTrackCount ?? 0}
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">
            {t("industryStatus.dashboard.hotspotTrend", "热点趋势")}
          </CardTitle>
        </CardHeader>
        <CardContent className="h-80">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="name" />
              <YAxis />
              <Tooltip />
              <Line
                type="monotone"
                dataKey="score"
                stroke="#2563eb"
                strokeWidth={2}
              />
            </LineChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <Flame className="h-5 w-5 text-orange-500" />
            {t("industryStatus.dashboard.hotspotSummary", "热点摘要")}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {(data?.hotspotsSummary ?? []).map((item) => {
            const trend = normalizeTrend(item.trend);
            const trendLabel =
              trend === "rising"
                ? t("industryStatus.hotspots.trendRising", "上升")
                : trend === "declining"
                  ? t("industryStatus.hotspots.trendDeclining", "下降")
                  : t("industryStatus.hotspots.trendStable", "平稳");

            return (
              <div
                key={item.id}
                className="flex items-center justify-between rounded-md border p-3"
              >
                <div>
                  <p className="font-medium">{item.title}</p>
                  <p className="text-xs text-muted-foreground">
                    {t("industryStatus.dashboard.trendLabel", "趋势")}:{" "}
                    {trendLabel}
                  </p>
                </div>
                <p className="text-xl font-semibold text-orange-500">
                  {item.score}
                </p>
              </div>
            );
          })}
        </CardContent>
      </Card>
    </div>
  );
}
