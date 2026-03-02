import type { Request, Response } from "express";
import type { Company } from "@prisma/client";
import { PrismaClient } from "@prisma/client";
import type {
  CreateProfileInput,
  CreateProjectInput,
  ProfileCriteria,
  ScreeningInput,
} from "./types";

const prisma = new PrismaClient();

const resolveTenantId = async (req: Request) => {
  const fromHeader = req.header("x-tenant-id")?.trim();
  if (fromHeader) return fromHeader;
  const tenant = await prisma.tenant.findFirst({
    orderBy: { createdAt: "asc" },
    select: { id: true },
  });
  if (!tenant) {
    throw new Error("No tenant configured");
  }
  return tenant.id;
};

const toObject = (value: unknown): Record<string, unknown> => {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return {};
  }
  return value as Record<string, unknown>;
};

const normalizeCriteria = (value: unknown): ProfileCriteria => {
  const criteria = toObject(value);
  return {
    industries: Array.isArray(criteria.industries)
      ? criteria.industries.filter((item): item is string => typeof item === "string")
      : undefined,
    regions: Array.isArray(criteria.regions)
      ? criteria.regions.filter((item): item is string => typeof item === "string")
      : undefined,
    financingStages: Array.isArray(criteria.financingStages)
      ? criteria.financingStages.filter(
          (item): item is string => typeof item === "string",
        )
      : undefined,
    minEmployees:
      typeof criteria.minEmployees === "number" ? criteria.minEmployees : undefined,
    maxEmployees:
      typeof criteria.maxEmployees === "number" ? criteria.maxEmployees : undefined,
    keywords: Array.isArray(criteria.keywords)
      ? criteria.keywords.filter((item): item is string => typeof item === "string")
      : undefined,
  };
};

const calculateScreeningScore = (company: Company, criteria: ProfileCriteria) => {
  let score = 50;
  const reasons: string[] = [];

  if (
    criteria.industries?.length &&
    company.industry &&
    criteria.industries.includes(company.industry)
  ) {
    score += 20;
    reasons.push("产业匹配");
  }

  if (
    criteria.regions?.length &&
    company.region &&
    criteria.regions.includes(company.region)
  ) {
    score += 15;
    reasons.push("地域匹配");
  }

  if (criteria.keywords?.length && company.businessScope) {
    const matchedKeyword = criteria.keywords.find((keyword) =>
      company.businessScope?.toLowerCase().includes(keyword.toLowerCase()),
    );
    if (matchedKeyword) {
      score += 10;
      reasons.push(`业务关键词匹配: ${matchedKeyword}`);
    }
  }

  return {
    score: Math.min(100, Math.max(0, score)),
    reasons,
  };
};

export const getOverview = async (req: Request, res: Response) => {
  try {
    const tenantId = await resolveTenantId(req);
    const [profileCount, projectCount, activeProjectCount] = await Promise.all([
      prisma.investmentProfile.count({ where: { tenantId } }),
      prisma.investmentProject.count({ where: { tenantId } }),
      prisma.investmentProject.count({
        where: {
          tenantId,
          status: { in: ["potential", "contacting", "negotiating"] },
        },
      }),
    ]);

    return res.json({
      success: true,
      data: {
        profileCount,
        projectCount,
        activeProjectCount,
        generatedAt: new Date().toISOString(),
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      error: {
        message: error instanceof Error ? error.message : "Failed to get overview",
        code: "OVERVIEW_FAILED",
      },
    });
  }
};

export const listProfiles = async (req: Request, res: Response) => {
  try {
    const tenantId = await resolveTenantId(req);
    const rows = await prisma.investmentProfile.findMany({
      where: { tenantId },
      include: {
        _count: { select: { projects: true } },
      },
      orderBy: { updatedAt: "desc" },
    });
    return res.json({ success: true, data: { items: rows, total: rows.length } });
  } catch (error) {
    return res.status(500).json({
      success: false,
      error: {
        message: error instanceof Error ? error.message : "Failed to list profiles",
        code: "PROFILE_LIST_FAILED",
      },
    });
  }
};

export const createProfile = async (req: Request, res: Response) => {
  try {
    const tenantId = await resolveTenantId(req);
    const payload = req.body as CreateProfileInput;

    if (!payload?.name) {
      return res.status(400).json({
        success: false,
        error: { message: "name is required", code: "VALIDATION_ERROR" },
      });
    }

    const created = await prisma.investmentProfile.create({
      data: {
        tenantId,
        name: payload.name,
        criteria: payload.criteria ?? {},
        weights: payload.weights ?? {},
      },
    });

    return res.status(201).json({ success: true, data: created });
  } catch (error) {
    return res.status(500).json({
      success: false,
      error: {
        message: error instanceof Error ? error.message : "Failed to create profile",
        code: "PROFILE_CREATE_FAILED",
      },
    });
  }
};

export const screeningTargets = async (req: Request, res: Response) => {
  try {
    const tenantId = await resolveTenantId(req);
    const payload = req.body as ScreeningInput;
    const limit = Number.isFinite(payload.limit) ? Math.max(1, payload.limit!) : 20;

    if (!payload?.profileId) {
      return res.status(400).json({
        success: false,
        error: { message: "profileId is required", code: "VALIDATION_ERROR" },
      });
    }

    const profile = await prisma.investmentProfile.findFirst({
      where: { id: payload.profileId, tenantId },
    });
    if (!profile) {
      return res.status(404).json({
        success: false,
        error: { message: "画像模板不存在", code: "PROFILE_NOT_FOUND" },
      });
    }

    const criteria = normalizeCriteria(profile.criteria);
    const companies = await prisma.company.findMany({
      where: {
        tenantId,
        industry:
          criteria.industries && criteria.industries.length > 0
            ? { in: criteria.industries }
            : undefined,
        region:
          criteria.regions && criteria.regions.length > 0
            ? { in: criteria.regions }
            : undefined,
      },
      orderBy: { updatedAt: "desc" },
      take: limit,
    });

    const screened = companies
      .map((company) => {
        const result = calculateScreeningScore(company, criteria);
        return {
          companyId: company.id,
          companyName: company.name,
          industry: company.industry,
          region: company.region,
          score: result.score,
          reasons: result.reasons,
        };
      })
      .sort((a, b) => b.score - a.score);

    return res.json({
      success: true,
      data: {
        profile: {
          id: profile.id,
          name: profile.name,
        },
        items: screened,
        total: screened.length,
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      error: {
        message: error instanceof Error ? error.message : "Failed to run screening",
        code: "SCREENING_FAILED",
      },
    });
  }
};

export const getCompanyPanorama = async (req: Request, res: Response) => {
  try {
    const tenantId = await resolveTenantId(req);
    const companyId = req.params.id;

    const company = await prisma.company.findFirst({
      where: { id: companyId, tenantId },
      include: {
        scores: {
          orderBy: { generatedAt: "desc" },
          take: 1,
        },
        capitalFlowEvents: {
          orderBy: { eventDate: "desc" },
          take: 5,
        },
        investmentProjects: {
          orderBy: { updatedAt: "desc" },
          include: { profile: true },
          take: 5,
        },
      },
    });

    if (!company) {
      return res.status(404).json({
        success: false,
        error: { message: "企业不存在", code: "COMPANY_NOT_FOUND" },
      });
    }

    return res.json({
      success: true,
      data: {
        company,
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      error: {
        message: error instanceof Error ? error.message : "Failed to load panorama",
        code: "PANORAMA_FAILED",
      },
    });
  }
};

export const listProjects = async (req: Request, res: Response) => {
  try {
    const tenantId = await resolveTenantId(req);
    const rows = await prisma.investmentProject.findMany({
      where: { tenantId },
      include: {
        company: true,
        profile: true,
      },
      orderBy: { updatedAt: "desc" },
    });
    return res.json({ success: true, data: { items: rows, total: rows.length } });
  } catch (error) {
    return res.status(500).json({
      success: false,
      error: {
        message: error instanceof Error ? error.message : "Failed to list projects",
        code: "PROJECT_LIST_FAILED",
      },
    });
  }
};

export const createProject = async (req: Request, res: Response) => {
  try {
    const tenantId = await resolveTenantId(req);
    const payload = req.body as CreateProjectInput;

    if (!payload?.name || !payload.companyId || !payload.profileId || !payload.managerId) {
      return res.status(400).json({
        success: false,
        error: {
          message: "name, companyId, profileId, managerId are required",
          code: "VALIDATION_ERROR",
        },
      });
    }

    const created = await prisma.investmentProject.create({
      data: {
        tenantId,
        name: payload.name,
        companyId: payload.companyId,
        profileId: payload.profileId,
        managerId: payload.managerId,
        status: payload.status ?? "potential",
        notes: payload.notes ?? {},
      },
      include: {
        company: true,
        profile: true,
      },
    });

    return res.status(201).json({ success: true, data: created });
  } catch (error) {
    return res.status(500).json({
      success: false,
      error: {
        message: error instanceof Error ? error.message : "Failed to create project",
        code: "PROJECT_CREATE_FAILED",
      },
    });
  }
};

export const updateProjectStatus = async (req: Request, res: Response) => {
  try {
    const tenantId = await resolveTenantId(req);
    const id = req.params.id;
    const status = String(req.body?.status ?? "").trim();
    if (!status) {
      return res.status(400).json({
        success: false,
        error: { message: "status is required", code: "VALIDATION_ERROR" },
      });
    }

    const existing = await prisma.investmentProject.findFirst({
      where: { id, tenantId },
      select: { id: true },
    });
    if (!existing) {
      return res.status(404).json({
        success: false,
        error: { message: "项目不存在", code: "NOT_FOUND" },
      });
    }

    const updated = await prisma.investmentProject.update({
      where: { id },
      data: { status },
      include: { company: true, profile: true },
    });
    return res.json({ success: true, data: updated });
  } catch (error) {
    return res.status(500).json({
      success: false,
      error: {
        message: error instanceof Error ? error.message : "Failed to update status",
        code: "PROJECT_STATUS_UPDATE_FAILED",
      },
    });
  }
};

export const appendProjectNote = async (req: Request, res: Response) => {
  try {
    const tenantId = await resolveTenantId(req);
    const id = req.params.id;
    const message = String(req.body?.message ?? "").trim();
    if (!message) {
      return res.status(400).json({
        success: false,
        error: { message: "message is required", code: "VALIDATION_ERROR" },
      });
    }

    const existing = await prisma.investmentProject.findFirst({
      where: { id, tenantId },
      select: { id: true, notes: true },
    });
    if (!existing) {
      return res.status(404).json({
        success: false,
        error: { message: "项目不存在", code: "NOT_FOUND" },
      });
    }

    const base = toObject(existing.notes);
    const history = Array.isArray(base.logs)
      ? base.logs.filter((item): item is Record<string, unknown> =>
          typeof item === "object" && item !== null && !Array.isArray(item),
        )
      : [];
    history.push({
      message,
      createdAt: new Date().toISOString(),
    });

    const updated = await prisma.investmentProject.update({
      where: { id },
      data: {
        notes: {
          ...base,
          logs: history,
        },
      },
      include: {
        company: true,
        profile: true,
      },
    });
    return res.json({ success: true, data: updated });
  } catch (error) {
    return res.status(500).json({
      success: false,
      error: {
        message: error instanceof Error ? error.message : "Failed to append note",
        code: "PROJECT_NOTE_UPDATE_FAILED",
      },
    });
  }
};
