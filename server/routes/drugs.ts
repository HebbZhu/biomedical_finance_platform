import express from "express";
import prisma from "../db/prisma";
import { getAuthContext } from "../auth";
import { sendSuccess, sendError } from "../utils/response";

const router = express.Router();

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
      drugs,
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

    sendSuccess(res, drug);
  } catch (error) {
    console.error("Error fetching drug:", error);
    sendError(res, 500, "Failed to fetch drug", "INTERNAL_ERROR", error);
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

    sendSuccess(res, drug, 201);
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

    sendSuccess(res, drug);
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
