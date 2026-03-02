import { Router } from "express";
import { z } from "zod";
import prisma from "../db/prisma";
import { getAuthContext } from "../auth";

const router = Router();

const GraphQuerySchema = z.object({
  query: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(300).default(120),
});

const sendSuccess = <T>(res: any, data: T, status = 200) =>
  res.status(status).json({ success: true, data });

const sendError = (
  res: any,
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
      "获取图谱数据失败",
      "GRAPH_DATA_FAILED",
      error instanceof Error ? error.message : String(error),
    );
  }
});

export default router;
