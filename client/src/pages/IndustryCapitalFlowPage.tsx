import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { CircleDollarSign, Filter, RefreshCw } from "lucide-react";
import {
  Area,
  AreaChart,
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
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useLanguage } from "@/contexts/LanguageContext";
import { Badge } from "@/components/ui/badge";

const ROUND_ALL = "__all__";

export default function IndustryCapitalFlowPage() {
  const { t } = useLanguage();
  const [round, setRound] = useState(ROUND_ALL);
  const [currency, setCurrency] = useState("CNY");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  const params = useMemo(
    () => ({
      round: round === ROUND_ALL ? undefined : round,
      currency: currency.trim() || undefined,
      startDate: startDate || undefined,
      endDate: endDate || undefined,
      limit: 300,
    }),
    [currency, endDate, round, startDate],
  );

  const { data, isLoading, refetch } = useQuery({
    queryKey: ["industry-capital-flow", params],
    queryFn: () => api.getIndustryCapitalFlow(params),
  });

  return (
    <div className="space-y-6 p-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">
            {t("industryStatus.capitalFlow.title", "资本流向图")}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {t(
              "industryStatus.capitalFlow.subtitle",
              "按轮次、币种与时间筛选投融资事件，观察资金流动趋势。",
            )}
          </p>
        </div>
        <Button variant="outline" onClick={() => refetch()}>
          <RefreshCw className="mr-2 h-4 w-4" />
          {t("industryStatus.capitalFlow.refresh", "刷新数据")}
        </Button>
      </div>

      <Card>
        <CardContent className="grid grid-cols-1 gap-3 p-4 md:grid-cols-5">
          <Select value={round} onValueChange={setRound}>
            <SelectTrigger>
              <SelectValue
                placeholder={t("industryStatus.capitalFlow.roundFilter", "融资轮次")}
              />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ROUND_ALL}>
                {t("industryStatus.capitalFlow.roundAll", "全部轮次")}
              </SelectItem>
              {(data?.distributionByRound ?? []).map((item) => (
                <SelectItem key={item.round} value={item.round}>
                  {item.round}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Input
            value={currency}
            onChange={(event) => setCurrency(event.target.value)}
            placeholder={t("industryStatus.capitalFlow.currency", "币种，如 CNY/USD")}
          />

          <Input
            type="date"
            value={startDate}
            onChange={(event) => setStartDate(event.target.value)}
          />
          <Input
            type="date"
            value={endDate}
            onChange={(event) => setEndDate(event.target.value)}
          />

          <Button onClick={() => refetch()}>
            <Filter className="mr-2 h-4 w-4" />
            {t("industryStatus.capitalFlow.applyFilter", "应用筛选")}
          </Button>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              {t("industryStatus.capitalFlow.totalAmount", "总融资金额")}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-semibold text-blue-600">
              {(data?.totalAmount ?? 0).toLocaleString()}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              {t("industryStatus.capitalFlow.averageAmount", "平均单笔金额")}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-semibold text-emerald-600">
              {(data?.averageAmount ?? 0).toLocaleString()}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              {t("industryStatus.capitalFlow.eventCount", "事件数量")}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-semibold text-purple-600">{data?.total ?? 0}</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <CircleDollarSign className="h-5 w-5 text-blue-600" />
              {t("industryStatus.capitalFlow.monthTrend", "月度资金趋势")}
            </CardTitle>
          </CardHeader>
          <CardContent className="h-72">
            {isLoading ? (
              <div className="py-16 text-center text-sm text-muted-foreground">
                {t("industryStatus.capitalFlow.loading", "加载中...")}
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data?.trendByMonth ?? []}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="month" />
                  <YAxis />
                  <Tooltip />
                  <Area type="monotone" dataKey="amount" fill="#93c5fd" stroke="#2563eb" />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg">
              {t("industryStatus.capitalFlow.roundDistribution", "轮次分布")}
            </CardTitle>
          </CardHeader>
          <CardContent className="h-72">
            {isLoading ? (
              <div className="py-16 text-center text-sm text-muted-foreground">
                {t("industryStatus.capitalFlow.loading", "加载中...")}
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data?.distributionByRound ?? []}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="round" />
                  <YAxis />
                  <Tooltip />
                  <Bar dataKey="amount" fill="#10b981" />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>
            {t("industryStatus.capitalFlow.eventList", "投融资事件列表")} ({data?.total ?? 0})
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {(data?.items.length ?? 0) === 0 ? (
            <div className="py-10 text-center text-sm text-muted-foreground">
              {t("industryStatus.capitalFlow.empty", "暂无符合条件的资本事件")}
            </div>
          ) : (
            data?.items.map((item) => (
              <div key={item.id} className="rounded-lg border p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="font-medium">{item.eventName}</p>
                    <p className="text-xs text-muted-foreground">
                      {item.company.name} · {new Date(item.eventDate).toLocaleDateString()}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant="secondary">{item.round || "未知轮次"}</Badge>
                    <Badge>{item.currency}</Badge>
                  </div>
                </div>
                <p className="mt-2 text-sm text-muted-foreground">
                  {t("industryStatus.capitalFlow.investor", "投资方")}: {item.investor || "未披露"}
                </p>
                <p className="mt-1 text-sm font-semibold text-emerald-600">
                  {t("industryStatus.capitalFlow.amount", "金额")}: {item.amount.toLocaleString()}
                </p>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
