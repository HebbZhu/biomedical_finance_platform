import { Response, Router } from "express";
import { z } from "zod";
import prisma from "../db/prisma";
import { getAuthContext } from "../auth";

const router = Router();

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

const HotspotQuerySchema = z.object({
  q: z.string().optional(),
  type: z.string().optional(),
  trend: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

const TechTrackQuerySchema = z.object({
  q: z.string().optional(),
  stage: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});

const CapitalFlowQuerySchema = z.object({
  companyId: z.string().uuid().optional(),
  round: z.string().optional(),
  currency: z.string().optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(500).default(200),
});

const asObject = (value: unknown): Record<string, unknown> => {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return {};
  }
  return value as Record<string, unknown>;
};

const asStringArray = (value: unknown): string[] =>
  Array.isArray(value)
    ? value.filter((item): item is string => typeof item === "string")
    : [];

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
      { name: "市场潜力", score: market, weight: 0.25, description: "区域覆盖与市场空间" },
      { name: "资本活跃度", score: capital, weight: 0.25, description: "交易与融资表现" },
      { name: "经营稳健度", score: operation, weight: 0.2, description: "业务连续性与稳定性" },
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

router.get("/tech-tracks", async (req, res) => {
  const auth = getAuthContext(req);
  const parsed = TechTrackQuerySchema.safeParse(req.query);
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
    const stage = parsed.data.stage?.trim();
    const [rows, byStage] = await Promise.all([
      prisma.techTrack.findMany({
        where: {
          tenantId: auth.tenantId,
          stage: stage || undefined,
          name: q ? { contains: q, mode: "insensitive" } : undefined,
        },
        orderBy: [{ popularity: "desc" }, { updatedAt: "desc" }],
        take: parsed.data.limit,
      }),
      prisma.techTrack.groupBy({
        by: ["stage"],
        where: { tenantId: auth.tenantId },
        _count: { _all: true },
        _avg: { popularity: true },
      }),
    ]);

    return sendSuccess(res, {
      items: rows,
      total: rows.length,
      stageDistribution: byStage.map((item) => ({
        stage: item.stage,
        count: item._count._all,
        avgPopularity: Number((item._avg.popularity ?? 0).toFixed(2)),
      })),
      generatedAt: new Date().toISOString(),
    });
  } catch (error) {
    return sendError(
      res,
      500,
      "获取技术赛道列表失败",
      "INDUSTRY_STATUS_TECH_TRACKS_FAILED",
      error instanceof Error ? error.message : String(error),
    );
  }
});

router.get("/tech-tracks/:id", async (req, res) => {
  const auth = getAuthContext(req);
  const trackId = req.params.id;

  try {
    const track = await prisma.techTrack.findFirst({
      where: { id: trackId, tenantId: auth.tenantId },
    });
    if (!track) {
      return sendError(res, 404, "技术赛道不存在", "TECH_TRACK_NOT_FOUND");
    }

    const metadata = asObject(track.metadata);
    const companyIds = asStringArray(metadata.companyIds);
    const keywords = asStringArray(metadata.keywords);

    const companyWhere =
      companyIds.length > 0
        ? { id: { in: companyIds }, tenantId: auth.tenantId }
        : keywords.length > 0
          ? {
              tenantId: auth.tenantId,
              OR: keywords.flatMap((keyword) => [
                { industry: { contains: keyword, mode: "insensitive" as const } },
                {
                  businessScope: {
                    contains: keyword,
                    mode: "insensitive" as const,
                  },
                },
              ]),
            }
          : { tenantId: auth.tenantId };

    const relatedCompanies = await prisma.company.findMany({
      where: companyWhere,
      select: {
        id: true,
        name: true,
        industry: true,
        region: true,
      },
      orderBy: { updatedAt: "desc" },
      take: 20,
    });

    const relatedCompanyIds = relatedCompanies.map((item) => item.id);
    const [latestScores, recentCapitalEvents, stageAverage, rank] =
      await Promise.all([
        relatedCompanyIds.length > 0
          ? prisma.companyScore.findMany({
              where: {
                tenantId: auth.tenantId,
                companyId: { in: relatedCompanyIds },
              },
              orderBy: { generatedAt: "desc" },
              take: 100,
            })
          : Promise.resolve([]),
        prisma.capitalFlowEvent.findMany({
          where: {
            tenantId: auth.tenantId,
            companyId:
              relatedCompanyIds.length > 0
                ? { in: relatedCompanyIds }
                : undefined,
          },
          include: {
            company: {
              select: { id: true, name: true, industry: true, region: true },
            },
          },
          orderBy: { eventDate: "desc" },
          take: 30,
        }),
        prisma.techTrack.aggregate({
          where: { tenantId: auth.tenantId, stage: track.stage },
          _avg: { popularity: true },
        }),
        prisma.techTrack.count({
          where: {
            tenantId: auth.tenantId,
            popularity: { gt: track.popularity },
          },
        }),
      ]);

    const scoreMap = new Map<string, { totalScore: number; generatedAt: string }>();
    for (const score of latestScores) {
      if (scoreMap.has(score.companyId)) continue;
      scoreMap.set(score.companyId, {
        totalScore: score.totalScore,
        generatedAt: score.generatedAt.toISOString(),
      });
    }

    return sendSuccess(res, {
      track,
      benchmark: {
        stageAveragePopularity: Number(
          (stageAverage._avg.popularity ?? 0).toFixed(2),
        ),
        popularityRank: rank + 1,
      },
      relatedCompanies: relatedCompanies.map((company) => ({
        ...company,
        latestScore: scoreMap.get(company.id),
      })),
      recentCapitalEvents: recentCapitalEvents.map((event) => ({
        id: event.id,
        eventName: event.eventName,
        investor: event.investor,
        amount: event.amount,
        currency: event.currency,
        round: event.round,
        eventDate: event.eventDate.toISOString(),
        company: event.company,
      })),
      generatedAt: new Date().toISOString(),
    });
  } catch (error) {
    return sendError(
      res,
      500,
      "获取技术赛道详情失败",
      "INDUSTRY_STATUS_TECH_TRACK_DETAIL_FAILED",
      error instanceof Error ? error.message : String(error),
    );
  }
});

router.get("/capital-flow", async (req, res) => {
  const auth = getAuthContext(req);
  const parsed = CapitalFlowQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    return sendError(
      res,
      400,
      "查询参数不合法",
      "VALIDATION_ERROR",
      parsed.error.flatten(),
    );
  }

  const startDate = parsed.data.startDate
    ? new Date(parsed.data.startDate)
    : undefined;
  const endDate = parsed.data.endDate ? new Date(parsed.data.endDate) : undefined;
  if (startDate && Number.isNaN(startDate.getTime())) {
    return sendError(res, 400, "startDate 格式不合法", "VALIDATION_ERROR");
  }
  if (endDate && Number.isNaN(endDate.getTime())) {
    return sendError(res, 400, "endDate 格式不合法", "VALIDATION_ERROR");
  }

  try {
    const where = {
      tenantId: auth.tenantId,
      companyId: parsed.data.companyId,
      round: parsed.data.round?.trim() || undefined,
      currency: parsed.data.currency?.trim() || undefined,
      eventDate: {
        gte: startDate,
        lte: endDate,
      },
    };

    const [rows, aggregate, roundDistribution] = await Promise.all([
      prisma.capitalFlowEvent.findMany({
        where,
        include: {
          company: {
            select: { id: true, name: true, industry: true, region: true },
          },
        },
        orderBy: { eventDate: "desc" },
        take: parsed.data.limit,
      }),
      prisma.capitalFlowEvent.aggregate({
        where,
        _sum: { amount: true },
        _avg: { amount: true },
      }),
      prisma.capitalFlowEvent.groupBy({
        by: ["round"],
        where,
        _count: { _all: true },
        _sum: { amount: true },
      }),
    ]);

    const monthly = new Map<string, { month: string; amount: number; count: number }>();
    for (const row of rows) {
      const month = row.eventDate.toISOString().slice(0, 7);
      const current = monthly.get(month) ?? { month, amount: 0, count: 0 };
      current.amount += row.amount;
      current.count += 1;
      monthly.set(month, current);
    }

    return sendSuccess(res, {
      items: rows.map((item) => ({
        id: item.id,
        eventName: item.eventName,
        investor: item.investor,
        amount: item.amount,
        currency: item.currency,
        round: item.round,
        eventDate: item.eventDate.toISOString(),
        company: item.company,
      })),
      total: rows.length,
      totalAmount: Number((aggregate._sum.amount ?? 0).toFixed(2)),
      averageAmount: Number((aggregate._avg.amount ?? 0).toFixed(2)),
      trendByMonth: Array.from(monthly.values()).sort((a, b) =>
        a.month.localeCompare(b.month),
      ),
      distributionByRound: roundDistribution
        .map((item) => ({
          round: item.round || "未知轮次",
          count: item._count._all,
          amount: Number((item._sum.amount ?? 0).toFixed(2)),
        }))
        .sort((a, b) => b.amount - a.amount),
      generatedAt: new Date().toISOString(),
    });
  } catch (error) {
    return sendError(
      res,
      500,
      "获取资本流向失败",
      "INDUSTRY_STATUS_CAPITAL_FLOW_FAILED",
      error instanceof Error ? error.message : String(error),
    );
  }
});

export default router;
