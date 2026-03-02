import express from "express";
import { Prisma } from "@prisma/client";
import prisma from "../db/prisma";
import { getAuthContext } from "../auth";
import { sendSuccess, sendError } from "../utils/response";
import {
  CompanyAnalysisCreateSchema,
  CompanyCreateSchema,
} from "../../shared/schema";
import { buildCompanyDataQualityMeta } from "../services/entity-resolution/company-quality";

const router = express.Router();

const toIso = (value: Date | null | undefined) =>
  value ? value.toISOString() : undefined;

const mapCompanyBase = (company: any) => {
  const quality = buildCompanyDataQualityMeta(company);
  return {
  id: company.id,
  tenantId: company.tenantId,
  name: company.name,
  normalizedName: company.normalizedName ?? undefined,
  standardName: company.standardName ?? undefined,
  aliases: Array.isArray(company.aliases) ? company.aliases : [],
  stockCode: company.stockCode ?? undefined,
  stockExchange: company.stockExchange ?? undefined,
  unifiedCode: company.unifiedCode ?? undefined,
  businessScope: company.businessScope ?? undefined,
  registeredCapital: company.registeredCapital ?? undefined,
  establishmentDate: toIso(company.establishmentDate),
  legalRepresentative: company.legalRepresentative ?? undefined,
  region: company.region ?? undefined,
  industry: company.industry ?? undefined,
  parentCompanyName: company.parentCompanyName ?? undefined,
  topShareholderName: company.topShareholderName ?? undefined,
  companyStatus: company.companyStatus ?? undefined,
  businessInfoRaw: company.businessInfoRaw ?? undefined,
  externalIds: company.externalIds ?? undefined,
  createdBy: company.createdBy ?? undefined,
  createdAt: toIso(company.createdAt),
  updatedAt: toIso(company.updatedAt),
    data_quality: {
      missing_fields: quality.missingFields,
      source: quality.source,
      updated_at: quality.updatedAt,
      quality_score: quality.qualityScore,
      quality_level: quality.qualityLevel,
      warnings: quality.warnings ?? undefined,
    },
  };
};

const mapCompanyAnalysisBase = (analysis: any) => ({
  id: analysis.id,
  tenantId: analysis.tenantId,
  companyId: analysis.companyId,
  oneLineSummary: analysis.oneLineSummary ?? undefined,
  matchedTechPath: analysis.matchedTechPath ?? undefined,
  newTagCandidates: analysis.newTagCandidates ?? undefined,
  status: analysis.status,
  sourceRow: analysis.sourceRow ?? undefined,
  businessInfo: analysis.businessInfo ?? undefined,
  techInfo: analysis.techInfo ?? undefined,
  marketInfo: analysis.marketInfo ?? undefined,
  riskInfo: analysis.riskInfo ?? undefined,
  sources: analysis.sources ?? undefined,
  maxRerankScore: analysis.maxRerankScore ?? undefined,
  usedDocCount: analysis.usedDocCount ?? undefined,
  weakEvidence: analysis.weakEvidence ?? false,
  processingTimeMs: analysis.processingTimeMs ?? undefined,
  llmTokensUsed: analysis.llmTokensUsed ?? undefined,
  errorMessage: analysis.errorMessage ?? undefined,
  createdBy: analysis.createdBy ?? undefined,
  createdAt: toIso(analysis.createdAt),
  updatedAt: toIso(analysis.updatedAt),
});

const mapCompany = (company: any) => ({
  ...mapCompanyBase(company),
  companyAnalyses: Array.isArray(company.companyAnalyses)
    ? company.companyAnalyses.map(mapCompanyAnalysisBase)
    : undefined,
});

const mapCompanyAnalysisWithCompany = (analysis: any) => ({
  ...mapCompanyAnalysisBase(analysis),
  company: analysis.company ? mapCompanyBase(analysis.company) : undefined,
});

const CompanyCreatePayloadSchema = CompanyCreateSchema.omit({ tenantId: true });
const CompanyUpdatePayloadSchema = CompanyCreateSchema.omit({ tenantId: true })
  .extend({ aliases: CompanyCreateSchema.shape.aliases.optional() })
  .partial()
  .refine(
    (payload) => Object.keys(payload).length > 0,
    "At least one field is required",
  );
const CompanyAnalysisCreatePayloadSchema = CompanyAnalysisCreateSchema.omit({
  tenantId: true,
  companyId: true,
});

router.get("/companies", async (req, res) => {
  try {
    const auth = getAuthContext(req);
    const { page = 1, limit = 20, industry, search } = req.query;
    const pageNum = Math.max(1, Number(page) || 1);
    const limitNum = Math.min(200, Math.max(1, Number(limit) || 20));
    const skip = (pageNum - 1) * limitNum;

    const where: any = { tenantId: auth.tenantId };
    if (industry) where.industry = industry;
    if (search) {
      where.OR = [
        { name: { contains: search as string, mode: "insensitive" } },
        { stockCode: { contains: search as string, mode: "insensitive" } },
      ];
    }

    const [companies, total] = await Promise.all([
      prisma.company.findMany({
        where,
        include: {
          companyAnalyses: {
            orderBy: { createdAt: "desc" },
            take: 1,
          },
        },
        orderBy: { createdAt: "desc" },
        skip,
        take: limitNum,
      }),
      prisma.company.count({ where }),
    ]);

    sendSuccess(res, {
      companies: companies.map(mapCompany),
      pagination: {
        page: pageNum,
        limit: limitNum,
        total,
        totalPages: Math.ceil(total / limitNum),
      },
    });
  } catch (error) {
    console.error("Error fetching companies:", error);
    sendError(res, 500, "Failed to fetch companies", "INTERNAL_ERROR", error);
  }
});

router.get("/companies/:id", async (req, res) => {
  try {
    const auth = getAuthContext(req);
    const company = await prisma.company.findFirst({
      where: { id: req.params.id, tenantId: auth.tenantId },
      include: {
        companyAnalyses: {
          orderBy: { createdAt: "desc" },
        },
      },
    });

    if (!company) {
      return sendError(res, 404, "Company not found", "NOT_FOUND");
    }

    sendSuccess(res, mapCompany(company));
  } catch (error) {
    console.error("Error fetching company:", error);
    sendError(res, 500, "Failed to fetch company", "INTERNAL_ERROR", error);
  }
});

router.post("/companies", async (req, res) => {
  try {
    const auth = getAuthContext(req);
    const parsed = CompanyCreatePayloadSchema.safeParse(req.body);
    if (!parsed.success) {
      return sendError(
        res,
        400,
        "Invalid company payload",
        "VALIDATION_ERROR",
        parsed.error.flatten(),
      );
    }
    const payload = parsed.data;

    const company = await prisma.company.create({
      data: {
        tenantId: auth.tenantId,
        name: payload.name,
        normalizedName: payload.normalizedName ?? null,
        standardName: payload.standardName ?? null,
        aliases: payload.aliases ?? [],
        stockCode: payload.stockCode ?? null,
        stockExchange: payload.stockExchange ?? null,
        unifiedCode: payload.unifiedCode ?? null,
        businessScope: payload.businessScope ?? null,
        registeredCapital: payload.registeredCapital ?? null,
        establishmentDate: payload.establishmentDate
          ? new Date(payload.establishmentDate)
          : null,
        legalRepresentative: payload.legalRepresentative ?? null,
        region: payload.region ?? null,
        industry: payload.industry ?? null,
        parentCompanyName: payload.parentCompanyName ?? null,
        topShareholderName: payload.topShareholderName ?? null,
        companyStatus: payload.companyStatus ?? null,
        businessInfoRaw: payload.businessInfoRaw as
          | Prisma.InputJsonValue
          | undefined,
        externalIds: payload.externalIds as Prisma.InputJsonValue | undefined,
      },
    });

    sendSuccess(res, mapCompany(company), 201);
  } catch (error) {
    console.error("Error creating company:", error);
    sendError(res, 500, "Failed to create company", "INTERNAL_ERROR", error);
  }
});

router.put("/companies/:id", async (req, res) => {
  try {
    const auth = getAuthContext(req);
    const parsed = CompanyUpdatePayloadSchema.safeParse(req.body);
    if (!parsed.success) {
      return sendError(
        res,
        400,
        "Invalid company payload",
        "VALIDATION_ERROR",
        parsed.error.flatten(),
      );
    }
    const payload = parsed.data;

    const existing = await prisma.company.findFirst({
      where: { id: req.params.id, tenantId: auth.tenantId },
    });

    if (!existing) {
      return sendError(res, 404, "Company not found", "NOT_FOUND");
    }

    const updateData: any = {};
    if (payload.name !== undefined) updateData.name = payload.name;
    if (payload.normalizedName !== undefined)
      updateData.normalizedName = payload.normalizedName;
    if (payload.standardName !== undefined)
      updateData.standardName = payload.standardName;
    if (payload.aliases !== undefined) updateData.aliases = payload.aliases;
    if (payload.stockCode !== undefined)
      updateData.stockCode = payload.stockCode;
    if (payload.stockExchange !== undefined)
      updateData.stockExchange = payload.stockExchange;
    if (payload.unifiedCode !== undefined)
      updateData.unifiedCode = payload.unifiedCode;
    if (payload.businessScope !== undefined)
      updateData.businessScope = payload.businessScope;
    if (payload.registeredCapital !== undefined)
      updateData.registeredCapital = payload.registeredCapital;
    if (payload.establishmentDate !== undefined) {
      updateData.establishmentDate = payload.establishmentDate
        ? new Date(payload.establishmentDate)
        : null;
    }
    if (payload.legalRepresentative !== undefined)
      updateData.legalRepresentative = payload.legalRepresentative;
    if (payload.region !== undefined) updateData.region = payload.region;
    if (payload.industry !== undefined) updateData.industry = payload.industry;
    if (payload.parentCompanyName !== undefined)
      updateData.parentCompanyName = payload.parentCompanyName;
    if (payload.topShareholderName !== undefined)
      updateData.topShareholderName = payload.topShareholderName;
    if (payload.companyStatus !== undefined)
      updateData.companyStatus = payload.companyStatus;
    if (payload.businessInfoRaw !== undefined)
      updateData.businessInfoRaw = payload.businessInfoRaw;
    if (payload.externalIds !== undefined)
      updateData.externalIds = payload.externalIds;

    const company = await prisma.company.update({
      where: { id: req.params.id },
      data: updateData,
    });

    sendSuccess(res, mapCompany(company));
  } catch (error) {
    console.error("Error updating company:", error);
    sendError(res, 500, "Failed to update company", "INTERNAL_ERROR", error);
  }
});

router.delete("/companies/:id", async (req, res) => {
  try {
    const auth = getAuthContext(req);
    const existing = await prisma.company.findFirst({
      where: { id: req.params.id, tenantId: auth.tenantId },
    });

    if (!existing) {
      return sendError(res, 404, "Company not found", "NOT_FOUND");
    }

    await prisma.companyAnalysis.deleteMany({
      where: { companyId: req.params.id },
    });
    await prisma.company.delete({ where: { id: req.params.id } });

    sendSuccess(res, null);
  } catch (error) {
    console.error("Error deleting company:", error);
    sendError(res, 500, "Failed to delete company", "INTERNAL_ERROR", error);
  }
});

router.get("/companies/:companyId/analyses", async (req, res) => {
  try {
    const auth = getAuthContext(req);
    const { page = 1, limit = 10, status } = req.query;
    const pageNum = Math.max(1, Number(page) || 1);
    const limitNum = Math.min(200, Math.max(1, Number(limit) || 10));
    const skip = (pageNum - 1) * limitNum;

    const where: any = {
      companyId: req.params.companyId,
      tenantId: auth.tenantId,
    };
    if (status) where.status = status;

    const [analyses, total] = await Promise.all([
      prisma.companyAnalysis.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip,
        take: limitNum,
      }),
      prisma.companyAnalysis.count({ where }),
    ]);

    sendSuccess(res, {
      analyses: analyses.map(mapCompanyAnalysisBase),
      pagination: {
        page: pageNum,
        limit: limitNum,
        total,
        totalPages: Math.ceil(total / limitNum),
      },
    });
  } catch (error) {
    console.error("Error fetching company analyses:", error);
    sendError(
      res,
      500,
      "Failed to fetch company analyses",
      "INTERNAL_ERROR",
      error,
    );
  }
});

router.post("/companies/:companyId/analyses", async (req, res) => {
  try {
    const auth = getAuthContext(req);
    const parsed = CompanyAnalysisCreatePayloadSchema.safeParse(req.body);
    if (!parsed.success) {
      return sendError(
        res,
        400,
        "Invalid company analysis payload",
        "VALIDATION_ERROR",
        parsed.error.flatten(),
      );
    }
    const payload = parsed.data;
    const companyId = req.params.companyId;

    const existingCompany = await prisma.company.findFirst({
      where: { id: companyId, tenantId: auth.tenantId },
    });

    if (!existingCompany) {
      return sendError(res, 404, "Company not found", "NOT_FOUND");
    }

    const analysis = await prisma.companyAnalysis.create({
      data: {
        tenantId: auth.tenantId,
        companyId,
        oneLineSummary: payload.oneLineSummary ?? null,
        matchedTechPath: payload.matchedTechPath ?? null,
        newTagCandidates: payload.newTagCandidates ?? null,
        status: payload.status ?? "pending",
        sourceRow: payload.sourceRow ?? null,
        businessInfo: payload.businessInfo ?? undefined,
        techInfo: payload.techInfo ?? undefined,
        marketInfo: payload.marketInfo ?? undefined,
        riskInfo: payload.riskInfo ?? undefined,
        sources: payload.sources ?? undefined,
        maxRerankScore: payload.maxRerankScore ?? null,
        usedDocCount: payload.usedDocCount ?? null,
        weakEvidence: payload.weakEvidence ?? false,
        processingTimeMs: payload.processingTimeMs ?? null,
        llmTokensUsed: payload.llmTokensUsed ?? null,
        errorMessage: payload.errorMessage ?? null,
      },
    });

    sendSuccess(res, mapCompanyAnalysisBase(analysis), 201);
  } catch (error) {
    console.error("Error creating company analysis:", error);
    sendError(
      res,
      500,
      "Failed to create company analysis",
      "INTERNAL_ERROR",
      error,
    );
  }
});

router.get("/company-analyses/:id", async (req, res) => {
  try {
    const auth = getAuthContext(req);
    const analysis = await prisma.companyAnalysis.findFirst({
      where: { id: req.params.id, tenantId: auth.tenantId },
      include: {
        company: true,
      },
    });

    if (!analysis) {
      return sendError(res, 404, "Analysis not found", "NOT_FOUND");
    }

    sendSuccess(res, mapCompanyAnalysisWithCompany(analysis));
  } catch (error) {
    console.error("Error fetching company analysis:", error);
    sendError(
      res,
      500,
      "Failed to fetch company analysis",
      "INTERNAL_ERROR",
      error,
    );
  }
});

export default router;
