import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { GitBranch, RefreshCw, Search, TrendingUp } from "lucide-react";
import { api } from "@/lib/api";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useLanguage } from "@/contexts/LanguageContext";

const STAGE_ALL = "__all__";

export default function IndustryTechTracksPage() {
  const { t } = useLanguage();
  const [searchText, setSearchText] = useState("");
  const [submittedSearch, setSubmittedSearch] = useState("");
  const [stage, setStage] = useState(STAGE_ALL);
  const [selectedTrackId, setSelectedTrackId] = useState<string | null>(null);

  const params = useMemo(
    () => ({
      q: submittedSearch.trim() || undefined,
      stage: stage === STAGE_ALL ? undefined : stage,
      limit: 80,
    }),
    [stage, submittedSearch],
  );

  const { data, isLoading, refetch } = useQuery({
    queryKey: ["industry-tech-tracks", params],
    queryFn: () => api.getIndustryTechTracks(params),
  });

  useEffect(() => {
    if (!data?.items.length) {
      setSelectedTrackId(null);
      return;
    }
    if (!selectedTrackId || !data.items.some((item) => item.id === selectedTrackId)) {
      setSelectedTrackId(data.items[0].id);
    }
  }, [data?.items, selectedTrackId]);

  const detailQuery = useQuery({
    queryKey: ["industry-tech-track-detail", selectedTrackId],
    queryFn: () => api.getIndustryTechTrackDetail(selectedTrackId as string),
    enabled: Boolean(selectedTrackId),
  });

  return (
    <div className="space-y-6 p-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">
            {t("industryStatus.techTracks.title", "技术赛道分析")}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {t(
              "industryStatus.techTracks.subtitle",
              "查看赛道热度、阶段分布与关联企业，支撑产业前瞻判断。",
            )}
          </p>
        </div>
        <Button variant="outline" onClick={() => refetch()}>
          <RefreshCw className="mr-2 h-4 w-4" />
          {t("industryStatus.techTracks.refresh", "刷新数据")}
        </Button>
      </div>

      <Card>
        <CardContent className="flex flex-col gap-3 p-4 md:flex-row">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
            <Input
              value={searchText}
              onChange={(event) => setSearchText(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  setSubmittedSearch(searchText);
                }
              }}
              placeholder={t(
                "industryStatus.techTracks.searchPlaceholder",
                "请输入赛道名称或关键词",
              )}
              className="pl-9"
            />
          </div>
          <Select value={stage} onValueChange={setStage}>
            <SelectTrigger className="w-full md:w-[220px]">
              <SelectValue
                placeholder={t(
                  "industryStatus.techTracks.stagePlaceholder",
                  "按发展阶段筛选",
                )}
              />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={STAGE_ALL}>
                {t("industryStatus.techTracks.stageAll", "全部阶段")}
              </SelectItem>
              {(data?.stageDistribution ?? []).map((item) => (
                <SelectItem key={item.stage} value={item.stage}>
                  {item.stage}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button onClick={() => setSubmittedSearch(searchText)}>
            {t("industryStatus.techTracks.search", "查询赛道")}
          </Button>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[420px_1fr]">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <GitBranch className="h-5 w-5 text-blue-600" />
              {t("industryStatus.techTracks.listTitle", "赛道列表")} ({data?.total ?? 0})
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {isLoading ? (
              <div className="py-10 text-center text-sm text-muted-foreground">
                {t("industryStatus.techTracks.loading", "加载中...")}
              </div>
            ) : (data?.items.length ?? 0) === 0 ? (
              <div className="py-10 text-center text-sm text-muted-foreground">
                {t("industryStatus.techTracks.empty", "暂无赛道数据")}
              </div>
            ) : (
              data?.items.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelectedTrackId(item.id)}
                  className={`w-full rounded-lg border p-3 text-left transition-colors ${
                    selectedTrackId === item.id
                      ? "border-blue-500 bg-blue-50"
                      : "hover:bg-muted"
                  }`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <p className="font-medium">{item.name}</p>
                    <Badge variant="secondary">{item.stage}</Badge>
                  </div>
                  <p className="mt-2 text-xs text-muted-foreground">
                    {t("industryStatus.techTracks.popularity", "热度评分")}: {item.popularity}
                  </p>
                </button>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <TrendingUp className="h-5 w-5 text-emerald-600" />
              {t("industryStatus.techTracks.detailTitle", "赛道深度信息")}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {detailQuery.isLoading ? (
              <div className="py-10 text-center text-sm text-muted-foreground">
                {t("industryStatus.techTracks.detailLoading", "赛道详情加载中...")}
              </div>
            ) : detailQuery.data ? (
              <>
                <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                  <div className="rounded-md border p-3">
                    <p className="text-xs text-muted-foreground">
                      {t("industryStatus.techTracks.currentPopularity", "当前热度")}
                    </p>
                    <p className="text-2xl font-semibold text-blue-600">
                      {detailQuery.data.track.popularity}
                    </p>
                  </div>
                  <div className="rounded-md border p-3">
                    <p className="text-xs text-muted-foreground">
                      {t("industryStatus.techTracks.stageAvg", "阶段平均热度")}
                    </p>
                    <p className="text-2xl font-semibold text-emerald-600">
                      {detailQuery.data.benchmark.stageAveragePopularity}
                    </p>
                  </div>
                  <div className="rounded-md border p-3">
                    <p className="text-xs text-muted-foreground">
                      {t("industryStatus.techTracks.rank", "热度排名")}
                    </p>
                    <p className="text-2xl font-semibold text-purple-600">
                      #{detailQuery.data.benchmark.popularityRank}
                    </p>
                  </div>
                </div>

                {detailQuery.data.track.description ? (
                  <p className="rounded-md bg-muted p-3 text-sm">
                    {detailQuery.data.track.description}
                  </p>
                ) : null}

                <div className="space-y-2">
                  <h3 className="text-sm font-semibold">
                    {t("industryStatus.techTracks.relatedCompanies", "关联企业")}
                  </h3>
                  {(detailQuery.data.relatedCompanies.length ?? 0) === 0 ? (
                    <p className="text-sm text-muted-foreground">
                      {t("industryStatus.techTracks.noRelatedCompanies", "暂无关联企业")}
                    </p>
                  ) : (
                    detailQuery.data.relatedCompanies.map((company) => (
                      <div key={company.id} className="rounded-md border p-3">
                        <div className="flex items-center justify-between gap-3">
                          <p className="font-medium">{company.name}</p>
                          {company.latestScore ? (
                            <Badge>
                              {t("industryStatus.techTracks.companyScore", "评分")} {" "}
                              {company.latestScore.totalScore.toFixed(1)}
                            </Badge>
                          ) : null}
                        </div>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {[company.industry, company.region].filter(Boolean).join(" / ") ||
                            t("industryStatus.techTracks.noIndustryRegion", "行业与区域信息待补充")}
                        </p>
                      </div>
                    ))
                  )}
                </div>
              </>
            ) : (
              <div className="py-10 text-center text-sm text-muted-foreground">
                {t("industryStatus.techTracks.selectTip", "请选择左侧赛道查看详情")}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
