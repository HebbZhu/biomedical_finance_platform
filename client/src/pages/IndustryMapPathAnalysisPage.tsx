import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Route, Search } from "lucide-react";
import { api } from "@/lib/api";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { useLanguage } from "@/contexts/LanguageContext";

export default function IndustryMapPathAnalysisPage() {
  const { t } = useLanguage();
  const [sourceId, setSourceId] = useState("");
  const [targetId, setTargetId] = useState("");
  const [direction, setDirection] = useState<"undirected" | "directed">(
    "undirected",
  );
  const [maxDepth, setMaxDepth] = useState("4");

  const graphQuery = useQuery({
    queryKey: ["industry-map-node-options"],
    queryFn: () => api.fetchGraphData(undefined, 200),
  });

  const nodeOptions = useMemo(
    () => (graphQuery.data?.nodes ?? []).map((node) => ({ id: node.id, name: node.name })),
    [graphQuery.data?.nodes],
  );

  useEffect(() => {
    if (nodeOptions.length < 2) return;
    if (!sourceId) {
      setSourceId(nodeOptions[0].id);
    }
    if (!targetId) {
      setTargetId(nodeOptions[1].id);
    }
  }, [nodeOptions, sourceId, targetId]);

  const analysisMutation = useMutation({
    mutationFn: () =>
      api.analyzeIndustryGraphPath({
        sourceId,
        targetId,
        maxDepth: Number(maxDepth) || 4,
        limitPaths: 5,
        direction,
      }),
  });

  const nodeNameMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const node of graphQuery.data?.nodes ?? []) {
      map.set(node.id, node.name);
    }
    for (const node of analysisMutation.data?.graph.nodes ?? []) {
      map.set(node.id, node.name);
    }
    return map;
  }, [analysisMutation.data?.graph.nodes, graphQuery.data?.nodes]);

  const renderPath = (nodeIds: string[]) =>
    nodeIds
      .map((id) => nodeNameMap.get(id) || id)
      .join(t("industryMap.pathAnalysis.arrow", " → "));

  return (
    <div className="space-y-6 p-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">
          {t("industryMap.pathAnalysis.title", "关系路径分析")}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {t(
            "industryMap.pathAnalysis.subtitle",
            "查找两个实体之间的最短路径与候选关联路径，支持有向/无向分析。",
          )}
        </p>
      </div>

      <Card>
        <CardContent className="grid grid-cols-1 gap-3 p-4 md:grid-cols-5">
          <Select value={sourceId} onValueChange={setSourceId}>
            <SelectTrigger>
              <SelectValue
                placeholder={t("industryMap.pathAnalysis.source", "起点实体")}
              />
            </SelectTrigger>
            <SelectContent>
              {nodeOptions.map((node) => (
                <SelectItem key={node.id} value={node.id}>
                  {node.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={targetId} onValueChange={setTargetId}>
            <SelectTrigger>
              <SelectValue
                placeholder={t("industryMap.pathAnalysis.target", "终点实体")}
              />
            </SelectTrigger>
            <SelectContent>
              {nodeOptions.map((node) => (
                <SelectItem key={node.id} value={node.id}>
                  {node.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select
            value={direction}
            onValueChange={(value) => setDirection(value as "undirected" | "directed")}
          >
            <SelectTrigger>
              <SelectValue
                placeholder={t("industryMap.pathAnalysis.direction", "路径方向")}
              />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="undirected">
                {t("industryMap.pathAnalysis.undirected", "无向图")}
              </SelectItem>
              <SelectItem value="directed">
                {t("industryMap.pathAnalysis.directed", "有向图")}
              </SelectItem>
            </SelectContent>
          </Select>

          <Input
            type="number"
            min={1}
            max={8}
            value={maxDepth}
            onChange={(event) => setMaxDepth(event.target.value)}
            placeholder={t("industryMap.pathAnalysis.maxDepth", "最大深度")}
          />

          <Button
            disabled={
              analysisMutation.isPending ||
              !sourceId ||
              !targetId ||
              sourceId === targetId
            }
            onClick={() => analysisMutation.mutate()}
          >
            <Search className="mr-2 h-4 w-4" />
            {t("industryMap.pathAnalysis.run", "执行分析")}
          </Button>
        </CardContent>
      </Card>

      {analysisMutation.isPending ? (
        <Card>
          <CardContent className="py-12 text-center text-sm text-muted-foreground">
            {t("industryMap.pathAnalysis.running", "路径分析计算中...")}
          </CardContent>
        </Card>
      ) : null}

      {analysisMutation.data ? (
        <>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">
                  {t("industryMap.pathAnalysis.foundPaths", "找到路径数")}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-3xl font-semibold text-blue-600">
                  {analysisMutation.data.summary.foundPathCount}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle className="text-base">
                  {t("industryMap.pathAnalysis.shortestDistance", "最短距离")}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-3xl font-semibold text-emerald-600">
                  {analysisMutation.data.summary.shortestDistance ?? "-"}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle className="text-base">
                  {t("industryMap.pathAnalysis.searchedEdges", "扫描边数")}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-3xl font-semibold text-purple-600">
                  {analysisMutation.data.summary.searchedEdgeCount}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle className="text-base">
                  {t("industryMap.pathAnalysis.mode", "分析模式")}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <Badge>
                  {analysisMutation.data.summary.direction === "directed"
                    ? t("industryMap.pathAnalysis.directed", "有向图")
                    : t("industryMap.pathAnalysis.undirected", "无向图")}
                </Badge>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <Route className="h-5 w-5 text-blue-600" />
                {t("industryMap.pathAnalysis.shortestPath", "最短路径")}
              </CardTitle>
            </CardHeader>
            <CardContent>
              {analysisMutation.data.shortestPath ? (
                <p className="rounded-md border bg-muted p-3 text-sm">
                  {renderPath(analysisMutation.data.shortestPath.nodeIds)}
                </p>
              ) : (
                <p className="text-sm text-muted-foreground">
                  {t("industryMap.pathAnalysis.noPath", "未找到连通路径")}
                </p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-lg">
                {t("industryMap.pathAnalysis.candidatePaths", "候选路径")}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {analysisMutation.data.paths.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  {t("industryMap.pathAnalysis.noCandidate", "暂无候选路径")}
                </p>
              ) : (
                analysisMutation.data.paths.map((path, index) => (
                  <div key={`${path.edgeIds.join("-")}-${index}`} className="rounded-lg border p-3">
                    <div className="mb-2 flex items-center justify-between">
                      <p className="text-sm font-medium">
                        {t("industryMap.pathAnalysis.path", "路径")} #{index + 1}
                      </p>
                      <Badge variant="secondary">
                        {t("industryMap.pathAnalysis.distance", "距离")} {path.distance}
                      </Badge>
                    </div>
                    <p className="text-sm text-muted-foreground">{renderPath(path.nodeIds)}</p>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </>
      ) : null}
    </div>
  );
}
