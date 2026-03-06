import { Response, Router } from "express";
import { z } from "zod";
import prisma from "../db/prisma";
import { getAuthContext } from "../auth";

const router = Router();

const GraphQuerySchema = z.object({
  query: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(300).default(120),
});

const PathAnalysisSchema = z.object({
  sourceId: z.string().uuid(),
  targetId: z.string().uuid(),
  maxDepth: z.coerce.number().int().min(1).max(8).default(4),
  limitPaths: z.coerce.number().int().min(1).max(10).default(3),
  direction: z.enum(["undirected", "directed"]).default("undirected"),
});

type GraphLink = {
  id: string;
  sourceId: string;
  targetId: string;
  type: string;
  properties: Record<string, unknown>;
};

type PathResult = {
  nodeIds: string[];
  edgeIds: string[];
  distance: number;
};

const buildAdjacency = (
  edges: GraphLink[],
  direction: "undirected" | "directed",
) => {
  const adjacency = new Map<
    string,
    Array<{ next: string; edgeId: string; type: string }>
  >();
  const push = (
    from: string,
    payload: { next: string; edgeId: string; type: string },
  ) => {
    const current = adjacency.get(from) ?? [];
    current.push(payload);
    adjacency.set(from, current);
  };

  for (const edge of edges) {
    push(edge.sourceId, { next: edge.targetId, edgeId: edge.id, type: edge.type });
    if (direction === "undirected") {
      push(edge.targetId, {
        next: edge.sourceId,
        edgeId: edge.id,
        type: edge.type,
      });
    }
  }
  return adjacency;
};

const findShortestPath = (
  adjacency: Map<string, Array<{ next: string; edgeId: string; type: string }>>,
  sourceId: string,
  targetId: string,
): PathResult | null => {
  if (sourceId === targetId) {
    return { nodeIds: [sourceId], edgeIds: [], distance: 0 };
  }

  const queue: string[] = [sourceId];
  const visited = new Set<string>([sourceId]);
  const previous = new Map<string, { nodeId: string; edgeId: string }>();

  while (queue.length > 0) {
    const current = queue.shift() as string;
    const neighbors = adjacency.get(current) ?? [];
    for (const neighbor of neighbors) {
      if (visited.has(neighbor.next)) continue;
      visited.add(neighbor.next);
      previous.set(neighbor.next, { nodeId: current, edgeId: neighbor.edgeId });
      if (neighbor.next === targetId) {
        const nodeIds: string[] = [targetId];
        const edgeIds: string[] = [];
        let cursor = targetId;
        while (cursor !== sourceId) {
          const parent = previous.get(cursor);
          if (!parent) break;
          edgeIds.unshift(parent.edgeId);
          nodeIds.unshift(parent.nodeId);
          cursor = parent.nodeId;
        }
        return {
          nodeIds,
          edgeIds,
          distance: Math.max(0, nodeIds.length - 1),
        };
      }
      queue.push(neighbor.next);
    }
  }

  return null;
};

const findAllPaths = (
  adjacency: Map<string, Array<{ next: string; edgeId: string; type: string }>>,
  sourceId: string,
  targetId: string,
  maxDepth: number,
  limitPaths: number,
): PathResult[] => {
  const paths: PathResult[] = [];
  const dfs = (
    current: string,
    visited: Set<string>,
    nodePath: string[],
    edgePath: string[],
  ) => {
    if (paths.length >= limitPaths) return;
    if (edgePath.length > maxDepth) return;
    if (current === targetId) {
      paths.push({
        nodeIds: [...nodePath],
        edgeIds: [...edgePath],
        distance: edgePath.length,
      });
      return;
    }

    const neighbors = adjacency.get(current) ?? [];
    for (const neighbor of neighbors) {
      if (visited.has(neighbor.next)) continue;
      visited.add(neighbor.next);
      nodePath.push(neighbor.next);
      edgePath.push(neighbor.edgeId);
      dfs(neighbor.next, visited, nodePath, edgePath);
      edgePath.pop();
      nodePath.pop();
      visited.delete(neighbor.next);
      if (paths.length >= limitPaths) return;
    }
  };

  dfs(sourceId, new Set<string>([sourceId]), [sourceId], []);
  return paths.sort((a, b) => a.distance - b.distance);
};

const sendSuccess = <T>(res: Response, data: T, status = 200) =>
  res.status(status).json({ success: true, data });

const sendError = (
  res: Response,
  status: number,
  message: string,
  code = "ERR_GENERIC",
  details?: unknown,
) =>
  res.status(status).json({ success: false, error: { message, code, details } });

router.get("/graph/data", async (req, res) => {
  const auth = getAuthContext(req);
  const parsed = GraphQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    return sendError(
      res,
      400,
      "查询参数不合法",
      "VALIDATION_ERROR",
      parsed.error.flatten(),
    );
  }

  try {
    const q = parsed.data.query?.trim();
    const baseNodes = await prisma.graphNode.findMany({
      where: {
        tenantId: auth.tenantId,
        name: q ? { contains: q, mode: "insensitive" } : undefined,
      },
      orderBy: { updatedAt: "desc" },
      take: parsed.data.limit,
    });

    const baseIds = baseNodes.map((item) => item.id);
    const edges = baseIds.length
      ? await prisma.graphEdge.findMany({
          where: {
            tenantId: auth.tenantId,
            OR: [{ sourceId: { in: baseIds } }, { targetId: { in: baseIds } }],
          },
          take: parsed.data.limit * 5,
        })
      : [];

    const missingNodeIds = new Set<string>();
    for (const edge of edges) {
      if (!baseIds.includes(edge.sourceId)) {
        missingNodeIds.add(edge.sourceId);
      }
      if (!baseIds.includes(edge.targetId)) {
        missingNodeIds.add(edge.targetId);
      }
    }

    const extraNodes =
      missingNodeIds.size > 0
        ? await prisma.graphNode.findMany({
            where: {
              tenantId: auth.tenantId,
              id: { in: Array.from(missingNodeIds) },
            },
          })
        : [];

    return sendSuccess(res, {
      nodes: [...baseNodes, ...extraNodes].map((node) => ({
        id: node.id,
        type: node.type,
        name: node.name,
        properties: (node.properties as Record<string, unknown>) ?? {},
      })),
      edges: edges.map((edge) => ({
        id: edge.id,
        sourceId: edge.sourceId,
        targetId: edge.targetId,
        type: edge.type,
        properties: (edge.properties as Record<string, unknown>) ?? {},
      })),
    });
  } catch (error) {
    return sendError(
      res,
      500,
      "获取产业图谱数据失败",
      "GRAPH_DATA_FAILED",
      error instanceof Error ? error.message : String(error),
    );
  }
});

router.post("/path-analysis", async (req, res) => {
  const auth = getAuthContext(req);
  const parsed = PathAnalysisSchema.safeParse(req.body);
  if (!parsed.success) {
    return sendError(
      res,
      400,
      "请求参数不合法",
      "VALIDATION_ERROR",
      parsed.error.flatten(),
    );
  }

  try {
    const { sourceId, targetId, maxDepth, limitPaths, direction } = parsed.data;
    const [sourceNode, targetNode] = await Promise.all([
      prisma.graphNode.findFirst({
        where: { id: sourceId, tenantId: auth.tenantId },
      }),
      prisma.graphNode.findFirst({
        where: { id: targetId, tenantId: auth.tenantId },
      }),
    ]);
    if (!sourceNode || !targetNode) {
      return sendError(
        res,
        404,
        "起点或终点节点不存在",
        "GRAPH_NODE_NOT_FOUND",
      );
    }

    const rawEdges = await prisma.graphEdge.findMany({
      where: { tenantId: auth.tenantId },
      orderBy: { updatedAt: "desc" },
      take: 20000,
    });
    const edges: GraphLink[] = rawEdges.map((edge) => ({
      id: edge.id,
      sourceId: edge.sourceId,
      targetId: edge.targetId,
      type: edge.type,
      properties: (edge.properties as Record<string, unknown>) ?? {},
    }));

    const adjacency = buildAdjacency(edges, direction);
    const shortestPath = findShortestPath(adjacency, sourceId, targetId);
    const allPaths = findAllPaths(
      adjacency,
      sourceId,
      targetId,
      maxDepth,
      limitPaths,
    );

    const pathNodeIds = new Set<string>();
    const pathEdgeIds = new Set<string>();
    for (const path of allPaths) {
      path.nodeIds.forEach((id) => pathNodeIds.add(id));
      path.edgeIds.forEach((id) => pathEdgeIds.add(id));
    }
    if (shortestPath) {
      shortestPath.nodeIds.forEach((id) => pathNodeIds.add(id));
      shortestPath.edgeIds.forEach((id) => pathEdgeIds.add(id));
    }
    pathNodeIds.add(sourceId);
    pathNodeIds.add(targetId);

    const [pathNodes, pathEdges] = await Promise.all([
      prisma.graphNode.findMany({
        where: {
          tenantId: auth.tenantId,
          id: { in: Array.from(pathNodeIds) },
        },
      }),
      prisma.graphEdge.findMany({
        where: {
          tenantId: auth.tenantId,
          id: { in: Array.from(pathEdgeIds) },
        },
      }),
    ]);

    return sendSuccess(res, {
      source: {
        id: sourceNode.id,
        name: sourceNode.name,
        type: sourceNode.type,
        properties: (sourceNode.properties as Record<string, unknown>) ?? {},
      },
      target: {
        id: targetNode.id,
        name: targetNode.name,
        type: targetNode.type,
        properties: (targetNode.properties as Record<string, unknown>) ?? {},
      },
      shortestPath,
      paths: allPaths,
      summary: {
        searchedEdgeCount: edges.length,
        foundPathCount: allPaths.length,
        shortestDistance: shortestPath?.distance ?? null,
        maxDepth,
        direction,
      },
      graph: {
        nodes: pathNodes.map((node) => ({
          id: node.id,
          name: node.name,
          type: node.type,
          properties: (node.properties as Record<string, unknown>) ?? {},
        })),
        edges: pathEdges.map((edge) => ({
          id: edge.id,
          sourceId: edge.sourceId,
          targetId: edge.targetId,
          type: edge.type,
          properties: (edge.properties as Record<string, unknown>) ?? {},
        })),
      },
      generatedAt: new Date().toISOString(),
    });
  } catch (error) {
    return sendError(
      res,
      500,
      "关系路径分析失败",
      "GRAPH_PATH_ANALYSIS_FAILED",
      error instanceof Error ? error.message : String(error),
    );
  }
});

export default router;
