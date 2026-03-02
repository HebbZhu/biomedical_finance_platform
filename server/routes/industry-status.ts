import { Router } from "express";
import { z } from "zod";
import prisma from "../db/prisma";
import { getAuthContext } from "../auth";

const router = Router();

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

const HotspotQuerySchema = z.object({
  q: z.string().optional(),
  type: z.string().optional(),
  trend: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

const buildFallbackDimensions = (company: {
  name: string;
  industry: string | null;
  region: string | null;
}) => {
  const innovation = company.industry?.includes("生物") ? 84 : 72;
  const market = company.region ? 78 : 66;
  const capital = company.industry?.includes("医药") ? 80 : 70;
  const operation = 76;
  const total =
    innovation * 0.3 + market * 0.25 + capital * 0.25 + operation * 0.2;

  return {
    companyName: company.name,
    totalScore: Number(total.toFixed(2)),
    dimensions: [
      { name: "创新能力", score: innovation, weight: 0.3, description: "技术储备与研发活跃度" },
      { name: "市场潜力", score: market, weight: 0.25, description: "区域与市场空间" },
      { name: "资本活跃度", score: capital, weight: 0.25, description: "交易与融资表现" },
      { name: "经营稳健度", score: operation, weight: 0.2, description: "业务连续性和稳定性" },
    ],
  };
};

router.get("/overview", async (req, res) => {
  const auth = getAuthContext(req);

  try {
    const [hotspotCount, techTrackCount, capitalStats, latestHotspots] =
      await Promise.all([
        prisma.industryHotspot.count({
          where: { tenantId: auth.tenantId },
        }),
        prisma.techTrack.count({
          where: { tenantId: auth.tenantId },
        }),
        prisma.capitalFlowEvent.aggregate({
          where: { tenantId: auth.tenantId },
          _sum: { amount: true },
        }),
        prisma.industryHotspot.findMany({
          where: { tenantId: auth.tenantId },
          orderBy: [{ score: "desc" }, { eventDate: "desc" }],
          take: 5,
        }),
      ]);

    const trendBase = latestHotspots.length
      ? latestHotspots.reduce((sum, item) => sum + item.score, 0) /
        latestHotspots.length /
        100
      : 0.65;

    return sendSuccess(res, {
      trendIndex: Number(trendBase.toFixed(2)),
      hotspotsSummary: latestHotspots.map((item) => ({
        id: item.id,
        title: item.title,
        score: item.score,
        trend: item.trend,
      })),
      capitalFlowTotal: Number((capitalStats._sum.amount ?? 0).toFixed(2)),
      activeTrackCount: techTrackCount,
      hotspotCount,
      generatedAt: new Date().toISOString(),
    });
  } catch (error) {
    return sendError(
      res,
      500,
      "获取产业态势总览失败",
      "INDUSTRY_STATUS_OVERVIEW_FAILED",
      error instanceof Error ? error.message : String(error),
    );
  }
});

router.get("/hotspots", async (req, res) => {
  const auth = getAuthContext(req);
  const parsed = HotspotQuerySchema.safeParse(req.query);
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
    const q = parsed.data.q?.trim();
    const rows = await prisma.industryHotspot.findMany({
      where: {
        tenantId: auth.tenantId,
        type: parsed.data.type?.trim() || undefined,
        trend: parsed.data.trend?.trim() || undefined,
        title: q ? { contains: q, mode: "insensitive" } : undefined,
      },
      orderBy: [{ eventDate: "desc" }, { score: "desc" }],
      take: parsed.data.limit,
    });

    return sendSuccess(res, {
      items: rows,
      total: rows.length,
      generatedAt: new Date().toISOString(),
    });
  } catch (error) {
    return sendError(
      res,
      500,
      "获取产业热点失败",
      "INDUSTRY_STATUS_HOTSPOTS_FAILED",
      error instanceof Error ? error.message : String(error),
    );
  }
});

router.get("/scoring/:companyId", async (req, res) => {
  const auth = getAuthContext(req);
  const companyId = req.params.companyId;

  try {
    const company = await prisma.company.findFirst({
      where: { id: companyId, tenantId: auth.tenantId },
      select: { id: true, name: true, industry: true, region: true },
    });
    if (!company) {
      return sendError(res, 404, "企业不存在", "COMPANY_NOT_FOUND");
    }

    const latest = await prisma.companyScore.findFirst({
      where: {
        tenantId: auth.tenantId,
        companyId,
      },
      orderBy: { generatedAt: "desc" },
    });

    if (latest) {
      return sendSuccess(res, {
        companyId,
        companyName: company.name,
        totalScore: latest.totalScore,
        dimensions: latest.dimensionScores,
        generatedAt: latest.generatedAt.toISOString(),
      });
    }

    const fallback = buildFallbackDimensions(company);
    const created = await prisma.companyScore.create({
      data: {
        tenantId: auth.tenantId,
        companyId,
        totalScore: fallback.totalScore,
        dimensionScores: fallback.dimensions,
      },
    });

    return sendSuccess(res, {
      companyId,
      companyName: fallback.companyName,
      totalScore: created.totalScore,
      dimensions: fallback.dimensions,
      generatedAt: created.generatedAt.toISOString(),
    });
  } catch (error) {
    return sendError(
      res,
      500,
      "获取企业评分失败",
      "INDUSTRY_STATUS_SCORING_FAILED",
      error instanceof Error ? error.message : String(error),
    );
  }
});

export default router;
