import express from "express";
import prisma from "../db/prisma";
import { getAuthContext } from "../auth";
import { sendSuccess, sendError } from "../utils/response";

const router = express.Router();

router.get("/transactions", async (req, res) => {
  try {
    const auth = getAuthContext(req);
    const {
      page = 1,
      limit = 20,
      buyerId,
      sellerId,
      drugId,
      transactionType,
      search,
    } = req.query;

    const skip = (Number(page) - 1) * Number(limit);

    const where: any = { tenantId: auth.tenantId };
    if (buyerId) where.buyerId = buyerId;
    if (sellerId) where.sellerId = sellerId;
    if (drugId) where.drugId = drugId;
    if (transactionType) where.transactionType = transactionType;
    if (search) {
      where.OR = [
        { description: { contains: search as string, mode: "insensitive" } },
      ];
    }

    const [transactions, total] = await Promise.all([
      prisma.transaction.findMany({
        where,
        include: {
          buyer: true,
          seller: true,
          drug: true,
        },
        orderBy: { announcedDate: "desc" },
        skip,
        take: Number(limit),
      }),
      prisma.transaction.count({ where }),
    ]);

    sendSuccess(res, {
      transactions,
      pagination: {
        page: Number(page),
        limit: Number(limit),
        total,
        totalPages: Math.ceil(total / Number(limit)),
      },
    });
  } catch (error) {
    console.error("Error fetching transactions:", error);
    sendError(
      res,
      500,
      "Failed to fetch transactions",
      "INTERNAL_ERROR",
      error,
    );
  }
});

router.get("/transactions/:id", async (req, res) => {
  try {
    const auth = getAuthContext(req);
    const transaction = await prisma.transaction.findFirst({
      where: { id: req.params.id, tenantId: auth.tenantId },
      include: {
        buyer: true,
        seller: true,
        drug: true,
      },
    });

    if (!transaction) {
      return sendError(res, 404, "Transaction not found", "NOT_FOUND");
    }

    sendSuccess(res, transaction);
  } catch (error) {
    console.error("Error fetching transaction:", error);
    sendError(res, 500, "Failed to fetch transaction", "INTERNAL_ERROR", error);
  }
});

router.post("/transactions", async (req, res) => {
  try {
    const auth = getAuthContext(req);
    const transactionData = req.body;

    const transaction = await prisma.transaction.create({
      data: {
        tenantId: auth.tenantId,
        ...transactionData,
        announcedDate: transactionData.announcedDate
          ? new Date(transactionData.announcedDate)
          : undefined,
        closedDate: transactionData.closedDate
          ? new Date(transactionData.closedDate)
          : undefined,
      },
    });

    sendSuccess(res, transaction, 201);
  } catch (error) {
    console.error("Error creating transaction:", error);
    sendError(
      res,
      500,
      "Failed to create transaction",
      "INTERNAL_ERROR",
      error,
    );
  }
});

router.put("/transactions/:id", async (req, res) => {
  try {
    const auth = getAuthContext(req);
    const transactionData = req.body;

    const existing = await prisma.transaction.findFirst({
      where: { id: req.params.id, tenantId: auth.tenantId },
    });

    if (!existing) {
      return sendError(res, 404, "Transaction not found", "NOT_FOUND");
    }

    const transaction = await prisma.transaction.update({
      where: { id: req.params.id },
      data: {
        ...transactionData,
        announcedDate: transactionData.announcedDate
          ? new Date(transactionData.announcedDate)
          : undefined,
        closedDate: transactionData.closedDate
          ? new Date(transactionData.closedDate)
          : undefined,
      },
    });

    sendSuccess(res, transaction);
  } catch (error) {
    console.error("Error updating transaction:", error);
    sendError(
      res,
      500,
      "Failed to update transaction",
      "INTERNAL_ERROR",
      error,
    );
  }
});

router.delete("/transactions/:id", async (req, res) => {
  try {
    const auth = getAuthContext(req);
    const existing = await prisma.transaction.findFirst({
      where: { id: req.params.id, tenantId: auth.tenantId },
    });

    if (!existing) {
      return sendError(res, 404, "Transaction not found", "NOT_FOUND");
    }

    await prisma.transaction.delete({ where: { id: req.params.id } });

    sendSuccess(res, null);
  } catch (error) {
    console.error("Error deleting transaction:", error);
    sendError(
      res,
      500,
      "Failed to delete transaction",
      "INTERNAL_ERROR",
      error,
    );
  }
});

export default router;
