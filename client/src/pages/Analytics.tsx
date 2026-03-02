import React, { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import PlatformLayout from "@/components/layout/PlatformLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";

const formatTime = (value?: string) =>
  value ? new Date(value).toLocaleString() : "-";

type GroupedEventsByIp = {
  ip: string;
  latestAt: string | null;
  userList: string[];
  events: Array<{
    id: string;
    createdAt: string;
    eventType: string;
    actorName?: string;
    pagePath?: string;
    requestMethod?: string;
    requestPath?: string;
  }>;
};

export default function Analytics() {
  const [days, setDays] = useState(7);
  const [actorName, setActorName] = useState("");

  const summaryQuery = useQuery({
    queryKey: ["analytics-summary", days],
    queryFn: () => api.getAnalyticsSummary({ days }),
  });

  const eventsQuery = useQuery({
    queryKey: ["analytics-events", days, actorName],
    queryFn: () =>
      api.getAnalyticsEvents({
        days,
        limit: 200,
        actorName: actorName.trim() || undefined,
      }),
  });

  const events = eventsQuery.data?.events ?? [];
  const testerRows = useMemo(
    () => summaryQuery.data?.topUsers ?? [],
    [summaryQuery.data],
  );

  const groupedByIp = useMemo<GroupedEventsByIp[]>(() => {
    const map = new Map<string, GroupedEventsByIp>();

    for (const event of events) {
      const ip = event.ipAddress?.trim() || "鏈煡 IP";
      const current = map.get(ip);
      if (!current) {
        map.set(ip, {
          ip,
          latestAt: event.createdAt ?? null,
          userList: event.actorName ? [event.actorName] : [],
          events: [
            {
              id: event.id,
              createdAt: event.createdAt,
              eventType: event.eventType,
              actorName: event.actorName,
              pagePath: event.pagePath,
              requestMethod: event.requestMethod,
              requestPath: event.requestPath,
            },
          ],
        });
        continue;
      }

      if (
        event.createdAt &&
        (!current.latestAt ||
          new Date(event.createdAt) > new Date(current.latestAt))
      ) {
        current.latestAt = event.createdAt;
      }
      if (event.actorName && !current.userList.includes(event.actorName)) {
        current.userList.push(event.actorName);
      }
      current.events.push({
        id: event.id,
        createdAt: event.createdAt,
        eventType: event.eventType,
        actorName: event.actorName,
        pagePath: event.pagePath,
        requestMethod: event.requestMethod,
        requestPath: event.requestPath,
      });
    }

    return Array.from(map.values())
      .map((group) => ({
        ...group,
        events: [...group.events].sort(
          (a, b) =>
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
        ),
        userList: [...group.userList].sort((a, b) =>
          a.localeCompare(b, "zh-CN"),
        ),
      }))
      .sort((a, b) => {
        const tA = a.latestAt ? new Date(a.latestAt).getTime() : 0;
        const tB = b.latestAt ? new Date(b.latestAt).getTime() : 0;
        return tB - tA;
      });
  }, [events]);

  return (
    <PlatformLayout>
      <div className="container mx-auto max-w-6xl py-6 space-y-4">
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <div className="text-sm text-muted-foreground">缁熻绐楀彛</div>
            <select
              className="h-10 rounded-md border border-input bg-background px-3 text-sm"
              value={days}
              onChange={(e) => setDays(Number(e.target.value))}
            >
              <option value={1}>鏈€杩?1 澶</option>
              <option value={3}>鏈€杩?3 澶</option>
              <option value={7}>鏈€杩?7 澶</option>
              <option value={30}>鏈€杩?30 澶</option>
            </select>
          </div>
          <div className="min-w-[220px]">
            <div className="text-sm text-muted-foreground">鎸夌敤鎴峰悕绛涢€</div>
            <Input
              value={actorName}
              onChange={(e) => setActorName(e.target.value)}
              placeholder="渚嬪锛歛lice"
            />
          </div>
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              void summaryQuery.refetch();
              void eventsQuery.refetch();
            }}
          >
            鍒锋柊
          </Button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">鎬讳簨浠</CardTitle>
            </CardHeader>
            <CardContent className="text-2xl font-semibold">
              {summaryQuery.data?.totalEvents ?? 0}
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">椤甸潰娴忚</CardTitle>
            </CardHeader>
            <CardContent className="text-2xl font-semibold">
              {summaryQuery.data?.pageViews ?? 0}
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">涓氬姟鍔ㄤ綔</CardTitle>
            </CardHeader>
            <CardContent className="text-2xl font-semibold">
              {summaryQuery.data?.testActions ?? 0}
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">娲昏穬鐢ㄦ埛</CardTitle>
            </CardHeader>
            <CardContent className="text-2xl font-semibold">
              {summaryQuery.data?.uniqueUsers ?? 0}
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Top 娲昏穬鐢ㄦ埛</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {testerRows.length === 0 ? (
              <div className="text-sm text-muted-foreground">鏆傛棤鏁版嵁</div>
            ) : (
              testerRows.map((row) => (
                <div
                  key={row.userName}
                  className="flex items-center justify-between rounded border px-3 py-2 text-sm"
                >
                  <span>{row.userName}</span>
                  <span className="font-medium">{row.count}</span>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>浜嬩欢鏄庣粏锛堟寜 IP 鍒嗙粍锛屽彲灞曞紑锛</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {groupedByIp.length === 0 ? (
              <div className="text-sm text-muted-foreground">鏆傛棤浜嬩欢鏁版嵁</div>
            ) : (
              groupedByIp.map((group) => (
                <details
                  key={group.ip}
                  className="rounded border bg-background"
                >
                  <summary className="cursor-pointer list-none px-4 py-3 hover:bg-muted/40">
                    <div className="grid grid-cols-1 gap-1 md:grid-cols-4 md:gap-3">
                      <div className="text-sm">
                        <span className="text-muted-foreground">IP锛</span>
                        <span className="font-medium">{group.ip}</span>
                      </div>
                      <div className="text-sm">
                        <span className="text-muted-foreground">鐢ㄦ埛鍚嶏細</span>
                        <span>
                          {group.userList.length > 0
                            ? group.userList.join(", ")
                            : "-"}
                        </span>
                      </div>
                      <div className="text-sm">
                        <span className="text-muted-foreground">
                          鏈€杩戣闂細
                        </span>
                        <span>{formatTime(group.latestAt ?? undefined)}</span>
                      </div>
                      <div className="text-sm">
                        <span className="text-muted-foreground">鍔ㄤ綔鏁帮細</span>
                        <span className="font-medium">
                          {group.events.length}
                        </span>
                      </div>
                    </div>
                  </summary>
                  <div className="border-t overflow-x-auto">
                    <table className="min-w-[960px] w-full text-sm">
                      <thead className="bg-muted/40">
                        <tr>
                          <th className="px-3 py-2 text-left">璁块棶鏃堕棿</th>
                          <th className="px-3 py-2 text-left">鐢ㄦ埛鍚</th>
                          <th className="px-3 py-2 text-left">浜嬩欢</th>
                          <th className="px-3 py-2 text-left">椤甸潰</th>
                          <th className="px-3 py-2 text-left">鎺ュ彛</th>
                        </tr>
                      </thead>
                      <tbody>
                        {group.events.map((event) => (
                          <tr key={event.id} className="border-t align-top">
                            <td className="px-3 py-2 whitespace-nowrap">
                              {formatTime(event.createdAt)}
                            </td>
                            <td className="px-3 py-2 whitespace-nowrap">
                              {event.actorName || "-"}
                            </td>
                            <td className="px-3 py-2 whitespace-nowrap">
                              {event.eventType}
                            </td>
                            <td className="px-3 py-2 break-all">
                              {event.pagePath || "-"}
                            </td>
                            <td className="px-3 py-2 break-all">
                              {event.requestMethod
                                ? `${event.requestMethod} ${event.requestPath || ""}`
                                : "-"}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </details>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </PlatformLayout>
  );
}


