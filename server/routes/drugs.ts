import express from "express";
import prisma from "../db/prisma";
import { getAuthContext } from "../auth";
import { STORAGE_SERVICE_BASE_URL, STORAGE_SERVICE_TIMEOUT_MS } from "../config";
import { sendSuccess, sendError } from "../utils/response";
import { buildDrugDataQualityMeta } from "../services/entity-resolution/drug-quality";

const router = express.Router();

const fetchJsonWithTimeout = async (url: string, init: RequestInit = {}) => {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), STORAGE_SERVICE_TIMEOUT_MS);
  try {
    const response = await fetch(url, { ...init, signal: controller.signal });
    const text = await response.text();
    let body: any = null;
    if (text) {
      try {
        body = JSON.parse(text);
      } catch {
        body = { raw: text };
      }
    }
    return { ok: response.ok, status: response.status, body };
  } finally {
    clearTimeout(timeout);
  }
};

const toIso = (value: Date | null | undefined) =>
  value ? value.toISOString() : undefined;

const mapDrugBase = (drug: any) => {
  const quality = buildDrugDataQualityMeta(drug);
  return {
    id: drug.id,
    tenantId: drug.tenantId,
    standardName: drug.standardName,
    aliases: Array.isArray(drug.aliases) ? drug.aliases : [],
    drugType: drug.drugType,
    companyId: drug.companyId,
    targets: Array.isArray(drug.targets) ? drug.targets : [],
    indications: Array.isArray(drug.indications) ? drug.indications : [],
    description: drug.description ?? undefined,
    externalIds: drug.externalIds ?? undefined,
    createdBy: drug.createdBy ?? undefined,
    createdAt: toIso(drug.createdAt),
    updatedAt: toIso(drug.updatedAt),
    data_quality: {
      missing_fields: quality.missingFields,
      source: quality.source,
      updated_at: quality.updatedAt,
      quality_score: quality.qualityScore,
      quality_level: quality.qualityLevel,
    },
  };
};

const mapDrug = (drug: any) => ({
  ...mapDrugBase(drug),
  company: drug.company ?? undefined,
  clinicalTrials: Array.isArray(drug.clinicalTrials) ? drug.clinicalTrials : undefined,
  transactions: Array.isArray(drug.transactions) ? drug.transactions : undefined,
});

router.get("/drugs", async (req, res) => {
  try {
    const auth = getAuthContext(req);
    const { page = 1, limit = 20, companyId, drugType, search } = req.query;

    const skip = (Number(page) - 1) * Number(limit);

    const where: any = { tenantId: auth.tenantId };
    if (companyId) where.companyId = companyId;
    if (drugType) where.drugType = drugType;
    if (search) {
      where.OR = [
        { standardName: { contains: search as string, mode: "insensitive" } },
        { aliases: { has: search as string } },
      ];
    }

    const [drugs, total] = await Promise.all([
      prisma.drug.findMany({
        where,
        include: {
          company: true,
          clinicalTrials: {
            orderBy: { createdAt: "desc" },
          },
        },
        orderBy: { createdAt: "desc" },
        skip,
        take: Number(limit),
      }),
      prisma.drug.count({ where }),
    ]);

    sendSuccess(res, {
      drugs: drugs.map(mapDrug),
      pagination: {
        page: Number(page),
        limit: Number(limit),
        total,
        totalPages: Math.ceil(total / Number(limit)),
      },
    });
  } catch (error) {
    console.error("Error fetching drugs:", error);
    sendError(res, 500, "Failed to fetch drugs", "INTERNAL_ERROR", error);
  }
});

router.get("/drugs/:id", async (req, res) => {
  try {
    const auth = getAuthContext(req);
    const drug = await prisma.drug.findFirst({
      where: { id: req.params.id, tenantId: auth.tenantId },
      include: {
        company: true,
        clinicalTrials: {
          orderBy: { startDate: "desc" },
        },
        transactions: {
          include: { buyer: true, seller: true },
        },
      },
    });

    if (!drug) {
      return sendError(res, 404, "Drug not found", "NOT_FOUND");
    }

    sendSuccess(res, mapDrug(drug));
  } catch (error) {
    console.error("Error fetching drug:", error);
    sendError(res, 500, "Failed to fetch drug", "INTERNAL_ERROR", error);
  }
});

router.get("/drugs/:id/adverse-events", async (req, res) => {
  try {
    const auth = getAuthContext(req);
    const drug = await prisma.drug.findFirst({
      where: { id: req.params.id, tenantId: auth.tenantId },
      select: { id: true, standardName: true },
    });
    if (!drug) {
      return sendError(res, 404, "Drug not found", "NOT_FOUND");
    }
    const limitRaw = Number(req.query.limit ?? 100);
    const limit = Number.isFinite(limitRaw) ? Math.max(1, Math.min(limitRaw, 500)) : 100;
    const upstream = await fetchJsonWithTimeout(
      `${STORAGE_SERVICE_BASE_URL}/drugs/${encodeURIComponent(drug.standardName)}/adverse-events?limit=${limit}`,
      { method: "GET" },
    );
    if (!upstream.ok) {
      return sendError(res, 502, "Failed to fetch adverse events", "UPSTREAM_ERROR", upstream.body);
    }
    return sendSuccess(res, {
      drugId: drug.id,
      drugName: drug.standardName,
      items: upstream.body?.items ?? [],
    });
  } catch (error) {
    return sendError(res, 502, "Adverse events service unavailable", "UPSTREAM_UNAVAILABLE", error);
  }
});

router.get("/drugs/:id/activities", async (req, res) => {
  try {
    const auth = getAuthContext(req);
    const drug = await prisma.drug.findFirst({
      where: { id: req.params.id, tenantId: auth.tenantId },
      select: { id: true, standardName: true },
    });
    if (!drug) {
      return sendError(res, 404, "Drug not found", "NOT_FOUND");
    }
    const limitRaw = Number(req.query.limit ?? 100);
    const limit = Number.isFinite(limitRaw) ? Math.max(1, Math.min(limitRaw, 500)) : 100;
    const upstream = await fetchJsonWithTimeout(
      `${STORAGE_SERVICE_BASE_URL}/drugs/${encodeURIComponent(drug.standardName)}/activities?limit=${limit}`,
      { method: "GET" },
    );
    if (!upstream.ok) {
      return sendError(res, 502, "Failed to fetch ChEMBL activities", "UPSTREAM_ERROR", upstream.body);
    }
    return sendSuccess(res, {
      drugId: drug.id,
      drugName: drug.standardName,
      items: upstream.body?.items ?? [],
    });
  } catch (error) {
    return sendError(res, 502, "ChEMBL activity service unavailable", "UPSTREAM_UNAVAILABLE", error);
  }
});

router.post("/drugs", async (req, res) => {
  try {
    const auth = getAuthContext(req);
    const {
      standardName,
      aliases,
      drugType,
      companyId,
      targets,
      indications,
      description,
      externalIds,
    } = req.body;

    const drug = await prisma.drug.create({
      data: {
        tenantId: auth.tenantId,
        standardName,
        aliases: aliases || [],
        drugType,
        companyId,
        targets: targets || [],
        indications: indications || [],
        description,
        externalIds: externalIds || {},
      },
    });

    sendSuccess(res, mapDrugBase(drug), 201);
  } catch (error) {
    console.error("Error creating drug:", error);
    sendError(res, 500, "Failed to create drug", "INTERNAL_ERROR", error);
  }
});

router.put("/drugs/:id", async (req, res) => {
  try {
    const auth = getAuthContext(req);
    const {
      standardName,
      aliases,
      drugType,
      companyId,
      targets,
      indications,
      description,
      externalIds,
    } = req.body;

    const existing = await prisma.drug.findFirst({
      where: { id: req.params.id, tenantId: auth.tenantId },
    });

    if (!existing) {
      return sendError(res, 404, "Drug not found", "NOT_FOUND");
    }

    const drug = await prisma.drug.update({
      where: { id: req.params.id },
      data: {
        standardName,
        aliases,
        drugType,
        companyId,
        targets,
        indications,
        description,
        externalIds,
      },
    });

    sendSuccess(res, mapDrugBase(drug));
  } catch (error) {
    console.error("Error updating drug:", error);
    sendError(res, 500, "Failed to update drug", "INTERNAL_ERROR", error);
  }
});

router.delete("/drugs/:id", async (req, res) => {
  try {
    const auth = getAuthContext(req);
    const existing = await prisma.drug.findFirst({
      where: { id: req.params.id, tenantId: auth.tenantId },
    });

    if (!existing) {
      return sendError(res, 404, "Drug not found", "NOT_FOUND");
    }

    await prisma.drug.delete({ where: { id: req.params.id } });

    sendSuccess(res, null);
  } catch (error) {
    console.error("Error deleting drug:", error);
    sendError(res, 500, "Failed to delete drug", "INTERNAL_ERROR", error);
  }
});

export default router;
