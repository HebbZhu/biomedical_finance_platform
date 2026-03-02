import express from "express";
import prisma from "../db/prisma";
import { getAuthContext } from "../auth";
import { STORAGE_SERVICE_BASE_URL, STORAGE_SERVICE_TIMEOUT_MS } from "../config";
import { sendSuccess, sendError } from "../utils/response";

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

router.get("/clinical-trials/external/recent", async (req, res) => {
  try {
    getAuthContext(req);
    const limitRaw = Number(req.query.limit ?? 20);
    const limit = Number.isFinite(limitRaw)
      ? Math.max(1, Math.min(limitRaw, 200))
      : 20;
    const upstream = await fetchJsonWithTimeout(
      `${STORAGE_SERVICE_BASE_URL}/clinical-trials/recent?limit=${limit}`,
      { method: "GET" },
    );
    if (!upstream.ok) {
      return sendError(
        res,
        502,
        "Failed to fetch external clinical trials",
        "UPSTREAM_ERROR",
        upstream.body,
      );
    }
    return sendSuccess(res, {
      source: "storage-service",
      items: upstream.body?.items ?? [],
    });
  } catch (error) {
    return sendError(
      res,
      502,
      "External clinical trials service unavailable",
      "UPSTREAM_UNAVAILABLE",
      error,
    );
  }
});

router.get("/trials/:nctId/publications", async (req, res) => {
  try {
    getAuthContext(req);
    const nctId = String(req.params.nctId || "").trim();
    if (!nctId) {
      return sendError(res, 400, "nctId is required", "VALIDATION_ERROR");
    }
    const limitRaw = Number(req.query.limit ?? 100);
    const limit = Number.isFinite(limitRaw)
      ? Math.max(1, Math.min(limitRaw, 500))
      : 100;
    const upstream = await fetchJsonWithTimeout(
      `${STORAGE_SERVICE_BASE_URL}/trials/${encodeURIComponent(nctId)}/publications?limit=${limit}`,
      { method: "GET" },
    );
    if (!upstream.ok) {
      return sendError(
        res,
        502,
        "Failed to fetch trial publications",
        "UPSTREAM_ERROR",
        upstream.body,
      );
    }
    return sendSuccess(res, {
      nctId,
      items: upstream.body?.items ?? [],
    });
  } catch (error) {
    return sendError(
      res,
      502,
      "Trial publications service unavailable",
      "UPSTREAM_UNAVAILABLE",
      error,
    );
  }
});

router.get("/clinical-trials", async (req, res) => {
  try {
    const auth = getAuthContext(req);
    const {
      page = 1,
      limit = 20,
      drugId,
      sponsorId,
      phase,
      status,
      search,
    } = req.query;

    const skip = (Number(page) - 1) * Number(limit);

    const where: any = { tenantId: auth.tenantId };
    if (drugId) where.drugId = drugId;
    if (sponsorId) where.sponsorId = sponsorId;
    if (phase) where.phase = phase;
    if (status) where.status = status;
    if (search) {
      where.OR = [
        { indication: { contains: search as string, mode: "insensitive" } },
      ];
    }

    const [clinicalTrials, total] = await Promise.all([
      prisma.clinicalTrial.findMany({
        where,
        include: {
          drug: true,
          sponsor: true,
        },
        orderBy: { startDate: "desc" },
        skip,
        take: Number(limit),
      }),
      prisma.clinicalTrial.count({ where }),
    ]);

    sendSuccess(res, {
      clinicalTrials,
      pagination: {
        page: Number(page),
        limit: Number(limit),
        total,
        totalPages: Math.ceil(total / Number(limit)),
      },
    });
  } catch (error) {
    console.error("Error fetching clinical trials:", error);
    sendError(
      res,
      500,
      "Failed to fetch clinical trials",
      "INTERNAL_ERROR",
      error,
    );
  }
});

router.get("/clinical-trials/:id", async (req, res) => {
  try {
    const auth = getAuthContext(req);
    const trial = await prisma.clinicalTrial.findFirst({
      where: { id: req.params.id, tenantId: auth.tenantId },
      include: {
        drug: true,
        sponsor: true,
      },
    });

    if (!trial) {
      return sendError(res, 404, "Clinical trial not found", "NOT_FOUND");
    }

    sendSuccess(res, trial);
  } catch (error) {
    console.error("Error fetching clinical trial:", error);
    sendError(
      res,
      500,
      "Failed to fetch clinical trial",
      "INTERNAL_ERROR",
      error,
    );
  }
});

router.post("/clinical-trials", async (req, res) => {
  try {
    const auth = getAuthContext(req);
    const trialData = req.body;

    const trial = await prisma.clinicalTrial.create({
      data: {
        tenantId: auth.tenantId,
        ...trialData,
        startDate: trialData.startDate
          ? new Date(trialData.startDate)
          : undefined,
        completionDate: trialData.completionDate
          ? new Date(trialData.completionDate)
          : undefined,
      },
    });

    sendSuccess(res, trial, 201);
  } catch (error) {
    console.error("Error creating clinical trial:", error);
    sendError(
      res,
      500,
      "Failed to create clinical trial",
      "INTERNAL_ERROR",
      error,
    );
  }
});

router.put("/clinical-trials/:id", async (req, res) => {
  try {
    const auth = getAuthContext(req);
    const trialData = req.body;

    const existing = await prisma.clinicalTrial.findFirst({
      where: { id: req.params.id, tenantId: auth.tenantId },
    });

    if (!existing) {
      return sendError(res, 404, "Clinical trial not found", "NOT_FOUND");
    }

    const trial = await prisma.clinicalTrial.update({
      where: { id: req.params.id },
      data: {
        ...trialData,
        startDate: trialData.startDate
          ? new Date(trialData.startDate)
          : undefined,
        completionDate: trialData.completionDate
          ? new Date(trialData.completionDate)
          : undefined,
      },
    });

    sendSuccess(res, trial);
  } catch (error) {
    console.error("Error updating clinical trial:", error);
    sendError(
      res,
      500,
      "Failed to update clinical trial",
      "INTERNAL_ERROR",
      error,
    );
  }
});

router.delete("/clinical-trials/:id", async (req, res) => {
  try {
    const auth = getAuthContext(req);
    const existing = await prisma.clinicalTrial.findFirst({
      where: { id: req.params.id, tenantId: auth.tenantId },
    });

    if (!existing) {
      return sendError(res, 404, "Clinical trial not found", "NOT_FOUND");
    }

    await prisma.clinicalTrial.delete({ where: { id: req.params.id } });

    sendSuccess(res, null);
  } catch (error) {
    console.error("Error deleting clinical trial:", error);
    sendError(
      res,
      500,
      "Failed to delete clinical trial",
      "INTERNAL_ERROR",
      error,
    );
  }
});

export default router;
