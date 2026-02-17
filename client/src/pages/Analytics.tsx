import React, { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import DashboardLayout from "@/components/layout/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";

const formatTime = (value?: string) => (value ? new Date(value).toLocaleString() : "-");

export default function Analytics() {
  const [days, setDays] = useState(7);
  const [actorName, setActorName] = useState("");

  const summaryQuery = useQuery({
    queryKey: ["analytics-summary", days],
    queryFn: () => api.getAnalyticsSummary({ days })
  });

  const eventsQuery = useQuery({
    queryKey: ["analytics-events", days, actorName],
    queryFn: () =>
      api.getAnalyticsEvents({
        days,
        limit: 200,
        actorName: actorName.trim() || undefined
      })
  });

  const events = eventsQuery.data?.events ?? [];
  const testerRows = useMemo(
    () => summaryQuery.data?.topUsers ?? [],
    [summaryQuery.data]
  );

  return (
    <DashboardLayout>
      <div className="container mx-auto max-w-6xl py-6 space-y-4">
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <div className="text-sm text-muted-foreground">统计窗口</div>
            <select
              className="h-10 rounded-md border border-input bg-background px-3 text-sm"
              value={days}
              onChange={(e) => setDays(Number(e.target.value))}
            >
              <option value={1}>最近 1 天</option>
              <option value={3}>最近 3 天</option>
              <option value={7}>最近 7 天</option>
              <option value={30}>最近 30 天</option>
            </select>
          </div>
          <div className="min-w-[220px]">
            <div className="text-sm text-muted-foreground">按用户名筛选</div>
            <Input value={actorName} onChange={(e) => setActorName(e.target.value)} placeholder="例如：alice" />
          </div>
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              void summaryQuery.refetch();
              void eventsQuery.refetch();
            }}
          >
            刷新
          </Button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <Card>
            <CardHeader><CardTitle className="text-sm">总事件</CardTitle></CardHeader>
            <CardContent className="text-2xl font-semibold">{summaryQuery.data?.totalEvents ?? 0}</CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle className="text-sm">页面浏览</CardTitle></CardHeader>
            <CardContent className="text-2xl font-semibold">{summaryQuery.data?.pageViews ?? 0}</CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle className="text-sm">测试动作</CardTitle></CardHeader>
            <CardContent className="text-2xl font-semibold">{summaryQuery.data?.testActions ?? 0}</CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle className="text-sm">活跃用户</CardTitle></CardHeader>
            <CardContent className="text-2xl font-semibold">{summaryQuery.data?.uniqueUsers ?? 0}</CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader><CardTitle>Top 测试用户</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            {testerRows.length === 0 ? (
              <div className="text-sm text-muted-foreground">暂无数据</div>
            ) : (
              testerRows.map((row) => (
                <div key={row.userName} className="flex items-center justify-between rounded border px-3 py-2 text-sm">
                  <span>{row.userName}</span>
                  <span className="font-medium">{row.count}</span>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>事件明细（最近 200 条）</CardTitle></CardHeader>
          <CardContent>
            <div className="overflow-x-auto rounded border">
              <table className="min-w-[1000px] w-full text-sm">
                <thead className="bg-muted/40">
                  <tr>
                    <th className="px-3 py-2 text-left">时间</th>
                    <th className="px-3 py-2 text-left">事件</th>
                    <th className="px-3 py-2 text-left">用户</th>
                    <th className="px-3 py-2 text-left">页面</th>
                    <th className="px-3 py-2 text-left">IP</th>
                    <th className="px-3 py-2 text-left">接口</th>
                  </tr>
                </thead>
                <tbody>
                  {events.map((event) => (
                    <tr key={event.id} className="border-t align-top">
                      <td className="px-3 py-2 whitespace-nowrap">{formatTime(event.createdAt)}</td>
                      <td className="px-3 py-2">{event.eventType}</td>
                      <td className="px-3 py-2">{event.actorName || "-"}</td>
                      <td className="px-3 py-2 break-all">{event.pagePath || "-"}</td>
                      <td className="px-3 py-2 whitespace-nowrap">{event.ipAddress || "-"}</td>
                      <td className="px-3 py-2 break-all">
                        {event.requestMethod ? `${event.requestMethod} ${event.requestPath || ""}` : "-"}
                      </td>
                    </tr>
                  ))}
                  {events.length === 0 ? (
                    <tr>
                      <td className="px-3 py-4 text-muted-foreground" colSpan={6}>
                        暂无事件数据
                      </td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
}

