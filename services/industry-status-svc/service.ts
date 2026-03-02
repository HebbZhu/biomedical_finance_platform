import type { Request, Response } from "express";
import type {
  CompanyScoreResult,
  IndustryHotspotItem,
  IndustryStatusOverview,
} from "./types";

const MOCK_HOTSPOTS: IndustryHotspotItem[] = [
  {
    id: "hs-001",
    title: "ADC 药物平台热度持续上升",
    type: "技术热点",
    score: 92,
    trend: "上升",
    eventDate: new Date().toISOString(),
  },
  {
    id: "hs-002",
    title: "创新药出海合作交易活跃",
    type: "市场热点",
    score: 85,
    trend: "上升",
    eventDate: new Date().toISOString(),
  },
  {
    id: "hs-003",
    title: "肿瘤免疫联合疗法竞争加剧",
    type: "产业热点",
    score: 77,
    trend: "平稳",
    eventDate: new Date().toISOString(),
  },
];

const buildMockCompanyScore = (companyId: string): CompanyScoreResult => ({
  companyId,
  companyName: `企业-${companyId.slice(0, 8)}`,
  totalScore: 81.6,
  dimensions: [
    { name: "创新能力", score: 84, weight: 0.3, description: "专利和管线活跃度" },
    { name: "资本活跃度", score: 79, weight: 0.25, description: "投融资与交易表现" },
    { name: "临床推进", score: 83, weight: 0.25, description: "临床阶段推进效率" },
    { name: "市场潜力", score: 80, weight: 0.2, description: "商业化潜力与覆盖面" },
  ],
  generatedAt: new Date().toISOString(),
});

export const getOverview = async (_req: Request, res: Response) => {
  const payload: IndustryStatusOverview = {
    trendIndex: 0.84,
    hotspotsSummary: MOCK_HOTSPOTS.map((item) => ({
      id: item.id,
      title: item.title,
      score: item.score,
      trend: item.trend,
    })),
    capitalFlowTotal: 12.6,
    activeTrackCount: 18,
  };

  res.json({ success: true, data: payload });
};

export const getHotspots = async (req: Request, res: Response) => {
  const limit = Number(req.query.limit ?? 20);
  const query = String(req.query.q ?? "").trim();
  const type = String(req.query.type ?? "").trim();
  const trend = String(req.query.trend ?? "").trim();

  const filtered = MOCK_HOTSPOTS.filter((item) => {
    if (query && !item.title.toLowerCase().includes(query.toLowerCase())) {
      return false;
    }
    if (type && item.type !== type) {
      return false;
    }
    if (trend && item.trend !== trend) {
      return false;
    }
    return true;
  }).slice(0, Number.isFinite(limit) ? Math.max(1, limit) : 20);

  res.json({
    success: true,
    data: {
      items: filtered,
      total: filtered.length,
      generatedAt: new Date().toISOString(),
    },
  });
};

export const getCompanyScore = async (req: Request, res: Response) => {
  const companyId = req.params.companyId?.trim();
  if (!companyId) {
    return res.status(400).json({
      success: false,
      error: { message: "companyId is required", code: "VALIDATION_ERROR" },
    });
  }

  const score = buildMockCompanyScore(companyId);
  return res.json({ success: true, data: score });
};
