import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { api } from "@/lib/api";
import PlatformLayout from "@/components/layout/PlatformLayout";

export default function PlatformDataGovernancePage() {
  const { data, isLoading } = useQuery({
    queryKey: ["platform-operation-summary"],
    queryFn: () => api.getPlatformOperationSummary({ days: 7 }),
  });

  const methodMap = new Map(
    (data?.methodBreakdown ?? []).map((item) => [item.method, item.count]),
  );
  const readCount = methodMap.get("GET") ?? 0;
  const writeCount =
    (methodMap.get("POST") ?? 0) +
    (methodMap.get("PUT") ?? 0) +
    (methodMap.get("PATCH") ?? 0) +
    (methodMap.get("DELETE") ?? 0);
  const userSurfaceCount =
    data?.surfaceBreakdown.find((row) => row.surface === "user")?.count ?? 0;
  const platformSurfaceCount =
    data?.surfaceBreakdown.find((row) => row.surface === "platform")?.count ?? 0;

  return (
    <PlatformLayout>
      <div className="space-y-4 p-6">
        <div>
          <h1 className="text-2xl font-semibold">数据治理总览</h1>
          <p className="text-sm text-muted-foreground">
            基于全量操作日志观察读写行为与异常状态，支撑审计与治理决策。
          </p>
        </div>

        <div className="grid gap-3 md:grid-cols-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">近 7 天总操作量</CardTitle>
            </CardHeader>
            <CardContent className="text-2xl font-semibold">
              {isLoading ? "-" : data?.total ?? 0}
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="text-base">唯一操作人</CardTitle>
            </CardHeader>
            <CardContent className="text-2xl font-semibold">
              {isLoading ? "-" : data?.uniqueActors ?? 0}
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="text-base">读 / 写操作</CardTitle>
            </CardHeader>
            <CardContent className="text-2xl font-semibold">
              {isLoading ? "-" : `${readCount} / ${writeCount}`}
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="text-base">用户端 / 平台端</CardTitle>
            </CardHeader>
            <CardContent className="text-2xl font-semibold">
              {isLoading ? "-" : `${userSurfaceCount} / ${platformSurfaceCount}`}
            </CardContent>
          </Card>
        </div>

        <div className="grid gap-3 md:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">高频接口路径 TOP 20</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              {(data?.topPaths ?? []).map((row) => (
                <div
                  key={row.path}
                  className="flex items-center justify-between border-b py-1"
                >
                  <span className="max-w-[80%] truncate" title={row.path}>
                    {row.path}
                  </span>
                  <span className="font-medium">{row.count}</span>
                </div>
              ))}
              {!data?.topPaths?.length ? (
                <p className="text-muted-foreground">暂无数据</p>
              ) : null}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">高频操作用户 TOP 20</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              {(data?.topActors ?? []).map((row) => (
                <div
                  key={row.actor}
                  className="flex items-center justify-between border-b py-1"
                >
                  <span className="max-w-[80%] truncate" title={row.actor}>
                    {row.actor}
                  </span>
                  <span className="font-medium">{row.count}</span>
                </div>
              ))}
              {!data?.topActors?.length ? (
                <p className="text-muted-foreground">暂无数据</p>
              ) : null}
            </CardContent>
          </Card>
        </div>
      </div>
    </PlatformLayout>
  );
}
