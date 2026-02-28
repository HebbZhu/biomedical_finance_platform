import express from "express";
import prisma from "../db/prisma";
import { getAuthContext } from "../auth";
import { sendSuccess, sendError } from "../utils/response";

const router = express.Router();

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
