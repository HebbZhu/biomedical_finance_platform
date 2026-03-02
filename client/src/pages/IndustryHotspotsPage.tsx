import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Flame, Search, Filter, RefreshCw } from "lucide-react";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { useLanguage } from "@/contexts/LanguageContext";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

type HotspotTypeFilter = "all" | "tech" | "market" | "industry" | "policy";
type HotspotTrendFilter = "all" | "rising" | "stable" | "declining";

const TYPE_TO_API: Record<Exclude<HotspotTypeFilter, "all">, string> = {
  tech: "技术热点",
  market: "市场热点",
  industry: "产业热点",
  policy: "政策热点",
};

const TREND_TO_API: Record<Exclude<HotspotTrendFilter, "all">, string> = {
  rising: "上升",
  stable: "平稳",
  declining: "下降",
};

const normalizeType = (value: string) => {
  const raw = value.trim().toLowerCase();
  if (raw === "技术热点" || raw.includes("tech")) return "tech";
  if (raw === "市场热点" || raw.includes("market")) return "market";
  if (raw === "政策热点" || raw.includes("policy")) return "policy";
  return "industry";
};

const normalizeTrend = (value: string) => {
  const raw = value.trim().toLowerCase();
  if (raw === "上升" || raw === "rising" || raw === "up") return "rising";
  if (raw === "下降" || raw === "declining" || raw === "down") return "declining";
  return "stable";
};

export default function IndustryHotspotsPage() {
  const { t } = useLanguage();
  const [query, setQuery] = useState("");
  const [type, setType] = useState<HotspotTypeFilter>("all");
  const [trend, setTrend] = useState<HotspotTrendFilter>("all");

  const params = useMemo(
    () => ({
      q: query.trim() || undefined,
      type: type === "all" ? undefined : TYPE_TO_API[type],
      trend: trend === "all" ? undefined : TREND_TO_API[trend],
      limit: 50,
    }),
    [query, trend, type],
  );

  const { data, isLoading, refetch } = useQuery({
    queryKey: ["industry-status-hotspots", params],
    queryFn: () => api.getIndustryHotspots(params),
  });

  return (
    <div className="space-y-6 p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">
            {t("industryStatus.hotspots.title", "Industry Hotspot Analysis")}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {t(
              "industryStatus.hotspots.subtitle",
              "Search hotspots and filter by trend and category.",
            )}
          </p>
        </div>
        <Button variant="outline" onClick={() => refetch()}>
          <RefreshCw className="mr-2 h-4 w-4" />
          {t("industryStatus.hotspots.refresh", "Refresh")}
        </Button>
      </div>

      <Card>
        <CardContent className="grid grid-cols-1 gap-3 p-4 md:grid-cols-4">
          <div className="relative md:col-span-2">
            <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder={t(
                "industryStatus.hotspots.searchPlaceholder",
                "Search hotspot keywords...",
              )}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              className="pl-9"
            />
          </div>

          <Select
            value={type}
            onValueChange={(value) => setType(value as HotspotTypeFilter)}
          >
            <SelectTrigger>
              <SelectValue
                placeholder={t(
                  "industryStatus.hotspots.typePlaceholder",
                  "Hotspot Type",
                )}
              />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">
                {t("industryStatus.hotspots.typeAll", "All Types")}
              </SelectItem>
              <SelectItem value="tech">
                {t("industryStatus.hotspots.typeTech", "Technology Hotspot")}
              </SelectItem>
              <SelectItem value="market">
                {t("industryStatus.hotspots.typeMarket", "Market Hotspot")}
              </SelectItem>
              <SelectItem value="industry">
                {t("industryStatus.hotspots.typeIndustry", "Industry Hotspot")}
              </SelectItem>
              <SelectItem value="policy">
                {t("industryStatus.hotspots.typePolicy", "Policy Hotspot")}
              </SelectItem>
            </SelectContent>
          </Select>

          <Select
            value={trend}
            onValueChange={(value) => setTrend(value as HotspotTrendFilter)}
          >
            <SelectTrigger>
              <SelectValue
                placeholder={t(
                  "industryStatus.hotspots.trendPlaceholder",
                  "Trend",
                )}
              />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">
                {t("industryStatus.hotspots.trendAll", "All Trends")}
              </SelectItem>
              <SelectItem value="rising">
                {t("industryStatus.hotspots.trendRising", "Rising")}
              </SelectItem>
              <SelectItem value="stable">
                {t("industryStatus.hotspots.trendStable", "Stable")}
              </SelectItem>
              <SelectItem value="declining">
                {t("industryStatus.hotspots.trendDeclining", "Declining")}
              </SelectItem>
            </SelectContent>
          </Select>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <Filter className="h-5 w-5" />
            {t("industryStatus.hotspots.listTitle", "Hotspot List")} (
            {data?.total ?? 0})
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {isLoading ? (
            <div className="py-8 text-center text-sm text-muted-foreground">
              {t("industryStatus.hotspots.loading", "Loading...")}
            </div>
          ) : (data?.items?.length ?? 0) === 0 ? (
            <div className="py-8 text-center text-sm text-muted-foreground">
              {t("industryStatus.hotspots.empty", "No matching results")}
            </div>
          ) : (
            data?.items.map((item) => {
              const trendCode = normalizeTrend(item.trend);
              const typeCode = normalizeType(item.type);
              const trendLabel =
                trendCode === "rising"
                  ? t("industryStatus.hotspots.trendRising", "Rising")
                  : trendCode === "declining"
                    ? t("industryStatus.hotspots.trendDeclining", "Declining")
                    : t("industryStatus.hotspots.trendStable", "Stable");
              const typeLabel =
                typeCode === "tech"
                  ? t("industryStatus.hotspots.typeTech", "Technology Hotspot")
                  : typeCode === "market"
                    ? t("industryStatus.hotspots.typeMarket", "Market Hotspot")
                    : typeCode === "policy"
                      ? t("industryStatus.hotspots.typePolicy", "Policy Hotspot")
                      : t("industryStatus.hotspots.typeIndustry", "Industry Hotspot");

              return (
                <div
                  key={item.id}
                  className="rounded-lg border p-4 transition-colors hover:bg-muted/40"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-2">
                      <p className="text-base font-semibold">{item.title}</p>
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="secondary">{typeLabel}</Badge>
                        <Badge
                          className={
                            trendCode === "rising"
                              ? "bg-emerald-100 text-emerald-700"
                              : trendCode === "declining"
                                ? "bg-red-100 text-red-700"
                                : "bg-slate-100 text-slate-700"
                          }
                        >
                          {trendLabel}
                        </Badge>
                        <span className="text-xs text-muted-foreground">
                          {new Date(item.eventDate).toLocaleString()}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 text-orange-500">
                      <Flame className="h-4 w-4" />
                      <span className="text-xl font-bold">{item.score}</span>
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

