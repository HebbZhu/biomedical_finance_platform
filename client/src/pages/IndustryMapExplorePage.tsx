import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Network, Search, RefreshCw } from "lucide-react";
import { api } from "@/lib/api";
import type { GraphNode } from "@/types/graph.types";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useLanguage } from "@/contexts/LanguageContext";

type G6Graph = {
  render?: () => void;
  destroy?: () => void;
  on?: (event: string, handler: (event: any) => void) => void;
  changeData?: (data: unknown) => void;
  setData?: (data: unknown) => void;
};

const mapToGraphData = (raw: {
  nodes: Array<{
    id: string;
    name: string;
    type: string;
    properties: Record<string, unknown>;
  }>;
  edges: Array<{
    id: string;
    sourceId: string;
    targetId: string;
    type: string;
    properties: Record<string, unknown>;
  }>;
}) => ({
  nodes: raw.nodes.map((node) => ({
    id: node.id,
    label: node.name,
    type: "circle",
    size: 28,
    data: node,
  })),
  edges: raw.edges.map((edge) => ({
    id: edge.id,
    source: edge.sourceId,
    target: edge.targetId,
    label: edge.type,
    data: edge,
  })),
});

export default function IndustryMapExplorePage() {
  const { t } = useLanguage();
  const [query, setQuery] = useState("");
  const [submittedQuery, setSubmittedQuery] = useState("");
  const [selectedNode, setSelectedNode] = useState<GraphNode | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const graphRef = useRef<G6Graph | null>(null);

  const { data, isLoading, refetch } = useQuery({
    queryKey: ["industry-graph-data", submittedQuery],
    queryFn: () => api.fetchGraphData(submittedQuery),
  });

  const graphData = useMemo(
    () => mapToGraphData(data ?? { nodes: [], edges: [] }),
    [data],
  );

  useEffect(() => {
    let active = true;

    const init = async () => {
      if (!active || !containerRef.current) {
        return;
      }

      const g6 = (await import("@antv/g6")) as any;
      const GraphCtor = g6.Graph ?? g6.default?.Graph ?? g6.default;
      if (!GraphCtor) {
        return;
      }

      if (!graphRef.current) {
        const graph = new GraphCtor({
          container: containerRef.current,
          width: containerRef.current.clientWidth,
          height: 560,
          data: graphData,
          layout: {
            type: "force",
            preventOverlap: true,
            nodeSize: 28,
            linkDistance: 140,
          },
          modes: {
            default: ["drag-canvas", "zoom-canvas", "drag-node"],
          },
          node: {
            style: {
              fill: "#2563eb",
              stroke: "#1d4ed8",
              lineWidth: 1,
            },
            labelCfg: {
              style: {
                fill: "#111827",
                fontSize: 10,
              },
            },
          },
          edge: {
            style: {
              stroke: "#94a3b8",
              lineWidth: 1,
            },
            labelCfg: {
              autoRotate: true,
              style: {
                fill: "#475569",
                fontSize: 9,
              },
            },
          },
        });

        graphRef.current = graph;
        graph.on?.("node:click", (event: any) => {
          const model =
            event?.item?.getModel?.() ?? event?.item?.data ?? event?.data ?? null;
          const node = model?.data as GraphNode | undefined;
          if (node) {
            setSelectedNode(node);
          }
        });
        graph.render?.();
      } else if (graphRef.current.changeData) {
        graphRef.current.changeData(graphData);
      } else if (graphRef.current.setData) {
        graphRef.current.setData(graphData);
        graphRef.current.render?.();
      }
    };

    void init();
    return () => {
      active = false;
    };
  }, [graphData]);

  useEffect(() => {
    return () => {
      graphRef.current?.destroy?.();
      graphRef.current = null;
    };
  }, []);

  return (
    <div className="space-y-6 p-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">
            {t("industryMap.explore.title", "Map Exploration")}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {t(
              "industryMap.explore.subtitle",
              "Supports entity search, graph zoom/pan, and node detail inspection.",
            )}
          </p>
        </div>
      </div>

      <Card>
        <CardContent className="flex flex-col gap-3 p-4 md:flex-row">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder={t(
                "industryMap.explore.placeholder",
                "Enter entity name, e.g. Hengrui, PD-1, EGFR",
              )}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  setSubmittedQuery(query.trim());
                }
              }}
              className="pl-9"
            />
          </div>
          <Button onClick={() => setSubmittedQuery(query.trim())}>
            {t("industryMap.explore.search", "Search Graph")}
          </Button>
          <Button variant="outline" onClick={() => refetch()}>
            <RefreshCw className="mr-2 h-4 w-4" />
            {t("industryMap.explore.refresh", "Refresh")}
          </Button>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1fr_320px]">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Network className="h-5 w-5 text-blue-600" />
              {t("industryMap.explore.canvasTitle", "Industry Graph Canvas")}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="py-20 text-center text-sm text-muted-foreground">
                {t("industryMap.explore.loading", "Graph is loading...")}
              </div>
            ) : (
              <div
                ref={containerRef}
                className="h-[560px] w-full rounded-md border bg-white"
              />
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg">
              {t("industryMap.explore.nodeDetail", "Node Details")}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {selectedNode ? (
              <>
                <div>
                  <p className="text-sm text-muted-foreground">
                    {t("industryMap.explore.nodeName", "Name")}
                  </p>
                  <p className="font-medium">{selectedNode.name}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">
                    {t("industryMap.explore.nodeType", "Type")}
                  </p>
                  <p className="font-medium">{selectedNode.type}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">
                    {t("industryMap.explore.nodeProps", "Properties")}
                  </p>
                  <pre className="max-h-[360px] overflow-auto rounded-md bg-muted p-2 text-xs">
                    {JSON.stringify(selectedNode.properties, null, 2)}
                  </pre>
                </div>
              </>
            ) : (
              <p className="text-sm text-muted-foreground">
                {t(
                  "industryMap.explore.empty",
                  "Click any node to view details.",
                )}
              </p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

