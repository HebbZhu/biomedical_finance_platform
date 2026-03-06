import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";
import PlatformLayout from "@/components/layout/PlatformLayout";

const safeMeta = (value: unknown): Record<string, unknown> =>
  value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};

const stringifyPreview = (value: unknown) => {
  if (value == null) return "-";
  try {
    const raw = JSON.stringify(value);
    return raw.length > 120 ? `${raw.slice(0, 120)}...` : raw;
  } catch {
    return String(value);
  }
};

export default function PlatformUserOperationsPage() {
  const [days, setDays] = useState("7");
  const [surface, setSurface] = useState<"all" | "user" | "platform">("all");
  const [method, setMethod] = useState<
    "ALL" | "GET" | "POST" | "PUT" | "PATCH" | "DELETE"
  >("ALL");
  const [actorName, setActorName] = useState("");
  const [pathContains, setPathContains] = useState("");

  const query = useQuery({
    queryKey: [
      "platform-operation-logs",
      days,
      surface,
      method,
      actorName,
      pathContains,
    ],
    queryFn: () =>
      api.getPlatformOperationLogs({
        days: Number(days),
        limit: 100,
        surface,
        requestMethod: method === "ALL" ? undefined : method,
        actorName: actorName.trim() || undefined,
        pathContains: pathContains.trim() || undefined,
      }),
  });

  const rows = query.data?.events ?? [];
  const total = query.data?.total ?? 0;
  const writeCount = useMemo(
    () =>
      rows.filter((item) => {
        const m = (item.requestMethod ?? "").toUpperCase();
        return ["POST", "PUT", "PATCH", "DELETE"].includes(m);
      }).length,
    [rows],
  );

  return (
    <PlatformLayout>
      <div className="space-y-4 p-6">
        <Card>
          <CardHeader>
            <CardTitle>用户操作日志</CardTitle>
            <CardDescription>
              可追踪每位用户读写了哪些接口、提交了哪些参数、返回了什么状态。
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3 md:grid-cols-5">
            <Select value={days} onValueChange={setDays}>
              <SelectTrigger>
                <SelectValue placeholder="时间范围" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="1">近 1 天</SelectItem>
                <SelectItem value="7">近 7 天</SelectItem>
                <SelectItem value="30">近 30 天</SelectItem>
                <SelectItem value="90">近 90 天</SelectItem>
              </SelectContent>
            </Select>

            <Select value={surface} onValueChange={(v) => setSurface(v as typeof surface)}>
              <SelectTrigger>
                <SelectValue placeholder="端面" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">全部端面</SelectItem>
                <SelectItem value="user">用户端</SelectItem>
                <SelectItem value="platform">平台端</SelectItem>
              </SelectContent>
            </Select>

            <Select value={method} onValueChange={(v) => setMethod(v as typeof method)}>
              <SelectTrigger>
                <SelectValue placeholder="请求方法" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">全部方法</SelectItem>
                <SelectItem value="GET">GET</SelectItem>
                <SelectItem value="POST">POST</SelectItem>
                <SelectItem value="PUT">PUT</SelectItem>
                <SelectItem value="PATCH">PATCH</SelectItem>
                <SelectItem value="DELETE">DELETE</SelectItem>
              </SelectContent>
            </Select>

            <Input
              placeholder="用户邮箱/名称"
              value={actorName}
              onChange={(e) => setActorName(e.target.value)}
            />
            <Input
              placeholder="路径关键字"
              value={pathContains}
              onChange={(e) => setPathContains(e.target.value)}
            />
          </CardContent>
        </Card>

        <div className="grid gap-3 md:grid-cols-3">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">总日志数</CardTitle>
            </CardHeader>
            <CardContent className="text-2xl font-semibold">{total}</CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="text-base">当前结果条数</CardTitle>
            </CardHeader>
            <CardContent className="text-2xl font-semibold">{rows.length}</CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="text-base">写操作条数</CardTitle>
            </CardHeader>
            <CardContent className="text-2xl font-semibold">{writeCount}</CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>操作明细</CardTitle>
            <Button
              variant="outline"
              onClick={() => query.refetch()}
              disabled={query.isFetching}
            >
              刷新
            </Button>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <table className="w-full min-w-[1200px] text-sm">
              <thead>
                <tr className="border-b text-left text-muted-foreground">
                  <th className="px-2 py-2">时间</th>
                  <th className="px-2 py-2">用户</th>
                  <th className="px-2 py-2">端面</th>
                  <th className="px-2 py-2">方法</th>
                  <th className="px-2 py-2">路径</th>
                  <th className="px-2 py-2">状态</th>
                  <th className="px-2 py-2">查询参数</th>
                  <th className="px-2 py-2">提交内容</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((item) => {
                  const meta = safeMeta(item.metadata);
                  return (
                    <tr key={item.id} className="border-b align-top">
                      <td className="px-2 py-2">{new Date(item.createdAt).toLocaleString()}</td>
                      <td className="px-2 py-2">{item.actorName || "-"}</td>
                      <td className="px-2 py-2">{String(meta.appSurface ?? "-")}</td>
                      <td className="px-2 py-2">{item.requestMethod || "-"}</td>
                      <td className="max-w-[360px] truncate px-2 py-2" title={item.requestPath || ""}>
                        {item.requestPath || "-"}
                      </td>
                      <td className="px-2 py-2">{String(meta.statusCode ?? "-")}</td>
                      <td className="max-w-[320px] truncate px-2 py-2" title={stringifyPreview(meta.query)}>
                        {stringifyPreview(meta.query)}
                      </td>
                      <td className="max-w-[320px] truncate px-2 py-2" title={stringifyPreview(meta.payload)}>
                        {stringifyPreview(meta.payload)}
                      </td>
                    </tr>
                  );
                })}
                {!rows.length ? (
                  <tr>
                    <td className="px-2 py-6 text-center text-muted-foreground" colSpan={8}>
                      暂无日志数据
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </CardContent>
        </Card>
      </div>
    </PlatformLayout>
  );
}
