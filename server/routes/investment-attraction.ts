import { Response, Router } from "express";
import { Prisma } from "@prisma/client";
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

const ProfileCreateSchema = z.object({
  name: z.string().min(1).max(128),
  criteria: z.record(z.string(), z.unknown()).default({}),
  weights: z.record(z.string(), z.number()).optional(),
});

const ScreeningSchema = z.object({
  profileId: z.string().uuid(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

const ProjectCreateSchema = z.object({
  name: z.string().min(1).max(128),
  companyId: z.string().uuid(),
  profileId: z.string().uuid(),
  managerId: z.string().min(1).max(128),
  status: z
    .enum(["potential", "contacting", "negotiating", "won", "lost"])
    .optional(),
  notes: z.record(z.string(), z.unknown()).optional(),
});

const ProjectStatusSchema = z.object({
  status: z.enum(["potential", "contacting", "negotiating", "won", "lost"]),
});

const NoteSchema = z.object({
  message: z.string().min(1),
});

const safeRecord = (value: unknown): Record<string, unknown> => {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return {};
  }
  return value as Record<string, unknown>;
};

const toStringArray = (value: unknown): string[] =>
  Array.isArray(value)
    ? value.filter((item): item is string => typeof item === "string")
    : [];

const calculateScore = (
  company: {
    industry: string | null;
    region: string | null;
    businessScope: string | null;
  },
  criteria: Record<string, unknown>,
) => {
  let score = 50;
  const reasons: string[] = [];

  const industries = toStringArray(criteria.industries);
  if (industries.length > 0 && company.industry && industries.includes(company.industry)) {
    score += 20;
    reasons.push("产业匹配");
  }

  const regions = toStringArray(criteria.regions);
  if (regions.length > 0 && company.region && regions.includes(company.region)) {
    score += 15;
    reasons.push("区域匹配");
  }

  const keywords = toStringArray(criteria.keywords);
  if (keywords.length > 0 && company.businessScope) {
    const matched = keywords.find((keyword) =>
      company.businessScope?.toLowerCase().includes(keyword.toLowerCase()),
    );
    if (matched) {
      score += 10;
      reasons.push(`业务关键词匹配: ${matched}`);
    }
  }

  return {
    score: Math.max(0, Math.min(100, score)),
    reasons,
  };
};

router.get("/overview", async (req, res) => {
  const auth = getAuthContext(req);

  try {
    const [profileCount, projectCount, statusDistribution] = await Promise.all([
      prisma.investmentProfile.count({ where: { tenantId: auth.tenantId } }),
      prisma.investmentProject.count({ where: { tenantId: auth.tenantId } }),
      prisma.investmentProject.groupBy({
        by: ["status"],
        where: { tenantId: auth.tenantId },
        _count: { _all: true },
      }),
    ]);

    return sendSuccess(res, {
      profileCount,
      projectCount,
      statusDistribution: statusDistribution.map((item) => ({
        status: item.status,
        count: item._count._all,
      })),
      generatedAt: new Date().toISOString(),
    });
  } catch (error) {
    return sendError(
      res,
      500,
      "获取招商总览失败",
      "INVESTMENT_OVERVIEW_FAILED",
      error instanceof Error ? error.message : String(error),
    );
  }
});

router.get("/profiles", async (req, res) => {
  const auth = getAuthContext(req);

  try {
    const rows = await prisma.investmentProfile.findMany({
      where: { tenantId: auth.tenantId },
      include: {
        _count: { select: { projects: true } },
      },
      orderBy: { updatedAt: "desc" },
    });
    return sendSuccess(res, { items: rows, total: rows.length });
  } catch (error) {
    return sendError(
      res,
      500,
      "获取招商画像失败",
      "PROFILE_LIST_FAILED",
      error instanceof Error ? error.message : String(error),
    );
  }
});

router.post("/profiles", async (req, res) => {
  const auth = getAuthContext(req);
  const parsed = ProfileCreateSchema.safeParse(req.body);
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
    const created = await prisma.investmentProfile.create({
      data: {
        tenantId: auth.tenantId,
        name: parsed.data.name,
        criteria: parsed.data.criteria as Prisma.InputJsonValue,
        weights: (parsed.data.weights ?? {}) as Prisma.InputJsonValue,
      },
    });
    return sendSuccess(res, created, 201);
  } catch (error) {
    return sendError(
      res,
      500,
      "创建招商画像失败",
      "PROFILE_CREATE_FAILED",
      error instanceof Error ? error.message : String(error),
    );
  }
});

router.post("/screening", async (req, res) => {
  const auth = getAuthContext(req);
  const parsed = ScreeningSchema.safeParse(req.body);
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
    const profile = await prisma.investmentProfile.findFirst({
      where: { id: parsed.data.profileId, tenantId: auth.tenantId },
      select: { id: true, name: true, criteria: true },
    });
    if (!profile) {
      return sendError(res, 404, "招商画像不存在", "PROFILE_NOT_FOUND");
    }

    const criteria = safeRecord(profile.criteria);
    const industries = toStringArray(criteria.industries);
    const regions = toStringArray(criteria.regions);

    const companies = await prisma.company.findMany({
      where: {
        tenantId: auth.tenantId,
        industry: industries.length > 0 ? { in: industries } : undefined,
        region: regions.length > 0 ? { in: regions } : undefined,
      },
      take: parsed.data.limit,
      orderBy: { updatedAt: "desc" },
      select: {
        id: true,
        name: true,
        industry: true,
        region: true,
        businessScope: true,
      },
    });

    const results = companies
      .map((company) => {
        const match = calculateScore(company, criteria);
        return {
          companyId: company.id,
          companyName: company.name,
          industry: company.industry,
          region: company.region,
          score: match.score,
          reasons: match.reasons,
        };
      })
      .sort((a, b) => b.score - a.score);

    return sendSuccess(res, {
      profile,
      items: results,
      total: results.length,
    });
  } catch (error) {
    return sendError(
      res,
      500,
      "目标企业筛选失败",
      "SCREENING_FAILED",
      error instanceof Error ? error.message : String(error),
    );
  }
});

router.get("/companies/:id/panorama", async (req, res) => {
  const auth = getAuthContext(req);
  const companyId = req.params.id;

  try {
    const company = await prisma.company.findFirst({
      where: { id: companyId, tenantId: auth.tenantId },
      include: {
        scores: { orderBy: { generatedAt: "desc" }, take: 1 },
        capitalFlowEvents: { orderBy: { eventDate: "desc" }, take: 5 },
        investmentProjects: {
          orderBy: { updatedAt: "desc" },
          include: { profile: true },
          take: 5,
        },
      },
    });
    if (!company) {
      return sendError(res, 404, "企业不存在", "COMPANY_NOT_FOUND");
    }

    return sendSuccess(res, { company });
  } catch (error) {
    return sendError(
      res,
      500,
      "获取企业全景画像失败",
      "COMPANY_PANORAMA_FAILED",
      error instanceof Error ? error.message : String(error),
    );
  }
});

router.get("/projects", async (req, res) => {
  const auth = getAuthContext(req);
  const status = String(req.query.status ?? "").trim();

  try {
    const rows = await prisma.investmentProject.findMany({
      where: { tenantId: auth.tenantId, status: status || undefined },
      include: {
        company: true,
        profile: true,
      },
      orderBy: { updatedAt: "desc" },
    });

    return sendSuccess(res, { items: rows, total: rows.length });
  } catch (error) {
    return sendError(
      res,
      500,
      "获取招商项目失败",
      "PROJECT_LIST_FAILED",
      error instanceof Error ? error.message : String(error),
    );
  }
});

router.post("/projects", async (req, res) => {
  const auth = getAuthContext(req);
  const parsed = ProjectCreateSchema.safeParse(req.body);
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
    const row = await prisma.investmentProject.create({
      data: {
        tenantId: auth.tenantId,
        name: parsed.data.name,
        companyId: parsed.data.companyId,
        profileId: parsed.data.profileId,
        managerId: parsed.data.managerId,
        status: parsed.data.status ?? "potential",
        notes: (parsed.data.notes ?? {}) as Prisma.InputJsonValue,
      },
      include: {
        company: true,
        profile: true,
      },
    });
    return sendSuccess(res, row, 201);
  } catch (error) {
    return sendError(
      res,
      500,
      "创建招商项目失败",
      "PROJECT_CREATE_FAILED",
      error instanceof Error ? error.message : String(error),
    );
  }
});

router.patch("/projects/:id/status", async (req, res) => {
  const auth = getAuthContext(req);
  const parsed = ProjectStatusSchema.safeParse(req.body);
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
    const existing = await prisma.investmentProject.findFirst({
      where: { id: req.params.id, tenantId: auth.tenantId },
      select: { id: true },
    });
    if (!existing) {
      return sendError(res, 404, "项目不存在", "NOT_FOUND");
    }

    const row = await prisma.investmentProject.update({
      where: { id: req.params.id },
      data: { status: parsed.data.status },
      include: {
        company: true,
        profile: true,
      },
    });
    return sendSuccess(res, row);
  } catch (error) {
    return sendError(
      res,
      500,
      "更新项目状态失败",
      "PROJECT_STATUS_UPDATE_FAILED",
      error instanceof Error ? error.message : String(error),
    );
  }
});

router.patch("/projects/:id/notes", async (req, res) => {
  const auth = getAuthContext(req);
  const parsed = NoteSchema.safeParse(req.body);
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
    const existing = await prisma.investmentProject.findFirst({
      where: { id: req.params.id, tenantId: auth.tenantId },
      select: { id: true, notes: true },
    });
    if (!existing) {
      return sendError(res, 404, "项目不存在", "NOT_FOUND");
    }

    const current = safeRecord(existing.notes);
    const logs = Array.isArray(current.logs) ? [...current.logs] : [];
    logs.push({ message: parsed.data.message, createdAt: new Date().toISOString() });

    const row = await prisma.investmentProject.update({
      where: { id: req.params.id },
      data: {
        notes: {
          ...current,
          logs,
        } as Prisma.InputJsonValue,
      },
      include: {
        company: true,
        profile: true,
      },
    });
    return sendSuccess(res, row);
  } catch (error) {
    return sendError(
      res,
      500,
      "写入沟通记录失败",
      "PROJECT_NOTE_UPDATE_FAILED",
      error instanceof Error ? error.message : String(error),
    );
  }
});

export default router;
