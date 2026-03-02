import express from "express";
import {
  AliasReviewStatus,
  Prisma,
  TransactionAssetKind,
  TransactionAssetResolutionStatus,
} from "@prisma/client";
import prisma from "../db/prisma";
import { getAuthContext, requireCapability } from "../auth";
import { sendSuccess, sendError } from "../utils/response";
import { buildTransactionAssetQualityMeta } from "../services/transactions/transaction-asset-quality";

const router = express.Router();

const parsePage = (value: unknown, fallback: number) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : fallback;
};

const toIso = (value: Date | null | undefined) =>
  value ? value.toISOString() : undefined;

const enumValues = <T extends Record<string, string>>(obj: T) =>
  Object.values(obj) as string[];

const parseEnum = <T extends Record<string, string>>(
  value: unknown,
  obj: T,
): T[keyof T] | undefined => {
  const text = String(value ?? "").trim();
  if (!text) return undefined;
  return enumValues(obj).includes(text) ? (text as T[keyof T]) : undefined;
};

router.get(
  "/platform/transactions/assets/overview",
  requireCapability("governance.review"),
  async (req, res) => {
  try {
    const auth = getAuthContext(req);
    const [totalAssets, pendingAssets, resolvedAssets, blockedAssets, ignoredAssets, pendingReviews] =
      await Promise.all([
        prisma.transactionAssetCandidate.count({
          where: { tenantId: auth.tenantId },
        }),
        prisma.transactionAssetCandidate.count({
          where: {
            tenantId: auth.tenantId,
            resolutionStatus: TransactionAssetResolutionStatus.PENDING,
          },
        }),
        prisma.transactionAssetCandidate.count({
          where: {
            tenantId: auth.tenantId,
            resolutionStatus: TransactionAssetResolutionStatus.RESOLVED,
          },
        }),
        prisma.transactionAssetCandidate.count({
          where: {
            tenantId: auth.tenantId,
            resolutionStatus: TransactionAssetResolutionStatus.BLOCKED,
          },
        }),
        prisma.transactionAssetCandidate.count({
          where: {
            tenantId: auth.tenantId,
            resolutionStatus: TransactionAssetResolutionStatus.IGNORED,
          },
        }),
        prisma.transactionAssetAliasReview.count({
          where: {
            tenantId: auth.tenantId,
            status: AliasReviewStatus.PENDING,
          },
        }),
      ]);

    const groupedByKind = await prisma.transactionAssetCandidate.groupBy({
      by: ["assetKind"],
      where: { tenantId: auth.tenantId },
      _count: { _all: true },
    });

    return sendSuccess(res, {
      totalAssets,
      pendingAssets,
      resolvedAssets,
      blockedAssets,
      ignoredAssets,
      pendingAliasReviews: pendingReviews,
      byKind: groupedByKind.map((item) => ({
        kind: item.assetKind,
        count: item._count._all,
      })),
    });
  } catch (error) {
    console.error("Error fetching transaction asset overview:", error);
    return sendError(
      res,
      500,
      "Failed to fetch transaction asset overview",
      "INTERNAL_ERROR",
      error,
    );
  }
  },
);

router.get(
  "/platform/transactions/assets",
  requireCapability("governance.review"),
  async (req, res) => {
  try {
    const auth = getAuthContext(req);
    const page = parsePage(req.query.page, 1);
    const limit = Math.min(200, parsePage(req.query.limit, 20));
    const skip = (page - 1) * limit;
    const search = String(req.query.search ?? "").trim();
    const resolutionStatus = parseEnum(
      req.query.resolutionStatus,
      TransactionAssetResolutionStatus,
    );
    const assetKind = parseEnum(req.query.assetKind, TransactionAssetKind);

    const where = {
      tenantId: auth.tenantId,
      ...(resolutionStatus ? { resolutionStatus } : {}),
      ...(assetKind ? { assetKind } : {}),
      ...(search
        ? {
            OR: [
              { assetRawName: { contains: search, mode: "insensitive" as const } },
              {
                normalizedAssetName: {
                  contains: search.toLowerCase(),
                  mode: "insensitive" as const,
                },
              },
              { dealName: { contains: search, mode: "insensitive" as const } },
            ],
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      prisma.transactionAssetCandidate.findMany({
        where,
        include: {
          resolvedDrug: {
            select: { id: true, standardName: true },
          },
          transaction: {
            select: { id: true, announcedDate: true, description: true },
          },
        },
        orderBy: [{ updatedAt: "desc" }, { createdAt: "desc" }],
        skip,
        take: limit,
      }),
      prisma.transactionAssetCandidate.count({ where }),
    ]);

    return sendSuccess(res, {
      items: items.map((item) => {
        const quality =
          item.qualityMeta && typeof item.qualityMeta === "object"
            ? (item.qualityMeta as Record<string, unknown>)
            : buildTransactionAssetQualityMeta({
                assetName: item.assetRawName,
                normalizedAssetName: item.normalizedAssetName,
                assetKind: item.assetKind,
                resolutionStatus: item.resolutionStatus,
                matchedBy: item.matchedBy,
                confidence: item.confidence,
                source:
                  item.metadata && typeof item.metadata === "object"
                    ? String((item.metadata as Record<string, unknown>).source ?? "")
                    : undefined,
                updatedAt: item.updatedAt,
              });
        return {
          id: item.id,
          transactionId: item.transactionId,
          sourceRow: item.sourceRow,
          sourceFile: item.sourceFile ?? undefined,
          dealName: item.dealName ?? undefined,
          assetRawName: item.assetRawName,
          normalizedAssetName: item.normalizedAssetName,
          assetKind: item.assetKind,
          resolutionStatus: item.resolutionStatus,
          resolvedDrug: item.resolvedDrug ?? undefined,
          matchedBy: item.matchedBy ?? undefined,
          confidence: item.confidence ?? undefined,
          suggestions: item.suggestions ?? undefined,
          quality,
          updatedAt: toIso(item.updatedAt),
          transaction: item.transaction
            ? {
                id: item.transaction.id,
                announcedDate: toIso(item.transaction.announcedDate),
                description: item.transaction.description ?? undefined,
              }
            : undefined,
        };
      }),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch (error) {
    console.error("Error fetching transaction assets:", error);
    return sendError(
      res,
      500,
      "Failed to fetch transaction assets",
      "INTERNAL_ERROR",
      error,
    );
  }
  },
);

router.patch(
  "/platform/transactions/assets/:id",
  requireCapability("governance.review"),
  async (req, res) => {
  try {
    const auth = getAuthContext(req);
    const id = req.params.id;
    const resolutionStatus = parseEnum(
      req.body?.resolutionStatus,
      TransactionAssetResolutionStatus,
    );
    const resolvedDrugId = String(req.body?.resolvedDrugId ?? "").trim() || null;
    const note = String(req.body?.note ?? "").trim();

    const existing = await prisma.transactionAssetCandidate.findFirst({
      where: { id, tenantId: auth.tenantId },
    });
    if (!existing) {
      return sendError(res, 404, "Asset candidate not found", "NOT_FOUND");
    }

    if (
      resolutionStatus === TransactionAssetResolutionStatus.RESOLVED &&
      !resolvedDrugId
    ) {
      return sendError(
        res,
        400,
        "resolvedDrugId is required when resolutionStatus=RESOLVED",
        "VALIDATION_ERROR",
      );
    }

    let resolvedDrug = null as { id: string; standardName: string } | null;
    if (resolvedDrugId) {
      resolvedDrug = await prisma.drug.findFirst({
        where: { id: resolvedDrugId, tenantId: auth.tenantId },
        select: { id: true, standardName: true },
      });
      if (!resolvedDrug) {
        return sendError(res, 400, "Invalid resolvedDrugId", "VALIDATION_ERROR");
      }
    }

    const metadata =
      existing.metadata && typeof existing.metadata === "object"
        ? (existing.metadata as Record<string, unknown>)
        : {};
    if (note) metadata.manualNote = note;

    const nextStatus =
      resolutionStatus ??
      (resolvedDrug ? TransactionAssetResolutionStatus.RESOLVED : existing.resolutionStatus);

    const quality = buildTransactionAssetQualityMeta({
      assetName: existing.assetRawName,
      normalizedAssetName: existing.normalizedAssetName,
      assetKind: existing.assetKind,
      resolutionStatus: nextStatus,
      matchedBy: resolvedDrug ? "manual_review" : existing.matchedBy,
      confidence: resolvedDrug ? 1 : existing.confidence,
      source: String(metadata.source ?? "transactions_import"),
      updatedAt: new Date(),
    });

    const updated = await prisma.transactionAssetCandidate.update({
      where: { id: existing.id },
      data: {
        resolutionStatus: nextStatus,
        resolvedDrugId: resolvedDrug?.id ?? existing.resolvedDrugId,
        matchedBy: resolvedDrug ? "manual_review" : existing.matchedBy,
        confidence: resolvedDrug ? 1 : existing.confidence,
        qualityMeta: JSON.parse(
          JSON.stringify(quality),
        ) as Prisma.InputJsonValue,
        metadata: JSON.parse(JSON.stringify(metadata)) as Prisma.InputJsonValue,
      },
      include: {
        resolvedDrug: { select: { id: true, standardName: true } },
      },
    });

    return sendSuccess(res, {
      id: updated.id,
      resolutionStatus: updated.resolutionStatus,
      resolvedDrug: updated.resolvedDrug ?? undefined,
      quality: updated.qualityMeta,
      updatedAt: toIso(updated.updatedAt),
    });
  } catch (error) {
    console.error("Error updating transaction asset:", error);
    return sendError(
      res,
      500,
      "Failed to update transaction asset",
      "INTERNAL_ERROR",
      error,
    );
  }
  },
);

router.get(
  "/platform/transactions/assets/alias-reviews",
  requireCapability("governance.review"),
  async (req, res) => {
  try {
    const auth = getAuthContext(req);
    const page = parsePage(req.query.page, 1);
    const limit = Math.min(200, parsePage(req.query.limit, 20));
    const skip = (page - 1) * limit;
    const search = String(req.query.search ?? "").trim();
    const status = parseEnum(req.query.status, AliasReviewStatus);

    const where = {
      tenantId: auth.tenantId,
      ...(status ? { status } : {}),
      ...(search
        ? {
            OR: [
              { aliasRaw: { contains: search, mode: "insensitive" as const } },
              {
                canonicalDrugName: {
                  contains: search,
                  mode: "insensitive" as const,
                },
              },
            ],
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      prisma.transactionAssetAliasReview.findMany({
        where,
        include: {
          canonicalDrug: { select: { id: true, standardName: true } },
        },
        orderBy: [{ updatedAt: "desc" }, { createdAt: "desc" }],
        skip,
        take: limit,
      }),
      prisma.transactionAssetAliasReview.count({ where }),
    ]);

    return sendSuccess(res, {
      items: items.map((item) => ({
        id: item.id,
        aliasRaw: item.aliasRaw,
        normalizedAlias: item.normalizedAlias,
        assetKind: item.assetKind ?? undefined,
        status: item.status,
        canonicalDrugId: item.canonicalDrugId ?? undefined,
        canonicalDrugName: item.canonicalDrugName ?? undefined,
        canonicalDrug: item.canonicalDrug ?? undefined,
        source: item.source ?? undefined,
        confidence: item.confidence ?? undefined,
        usage: item.usage,
        notes: item.notes ?? undefined,
        lastSeenAt: toIso(item.lastSeenAt),
        reviewedBy: item.reviewedBy ?? undefined,
        reviewedAt: toIso(item.reviewedAt),
        createdAt: toIso(item.createdAt),
        updatedAt: toIso(item.updatedAt),
      })),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch (error) {
    console.error("Error fetching alias reviews:", error);
    return sendError(
      res,
      500,
      "Failed to fetch alias reviews",
      "INTERNAL_ERROR",
      error,
    );
  }
  },
);

router.patch(
  "/platform/transactions/assets/alias-reviews/:id",
  requireCapability("governance.review"),
  async (req, res) => {
  try {
    const auth = getAuthContext(req);
    const id = req.params.id;
    const status = parseEnum(req.body?.status, AliasReviewStatus);
    const canonicalDrugId = String(req.body?.canonicalDrugId ?? "").trim() || null;
    const canonicalDrugName = String(req.body?.canonicalDrugName ?? "").trim() || null;
    const notes = String(req.body?.notes ?? "").trim() || null;
    const reviewedBy = String(req.body?.reviewedBy ?? "").trim() || "manual_reviewer";

    if (!status) {
      return sendError(res, 400, "status is required", "VALIDATION_ERROR");
    }

    const existing = await prisma.transactionAssetAliasReview.findFirst({
      where: { id, tenantId: auth.tenantId },
    });
    if (!existing) {
      return sendError(res, 404, "Alias review not found", "NOT_FOUND");
    }

    let resolvedDrugId = canonicalDrugId ?? existing.canonicalDrugId;
    let resolvedDrugName = canonicalDrugName ?? existing.canonicalDrugName;

    if (resolvedDrugId) {
      const drug = await prisma.drug.findFirst({
        where: { id: resolvedDrugId, tenantId: auth.tenantId },
        select: { id: true, standardName: true },
      });
      if (!drug) {
        return sendError(res, 400, "Invalid canonicalDrugId", "VALIDATION_ERROR");
      }
      resolvedDrugId = drug.id;
      resolvedDrugName = drug.standardName;
    } else if (resolvedDrugName) {
      const drug = await prisma.drug.findFirst({
        where: {
          tenantId: auth.tenantId,
          standardName: { equals: resolvedDrugName, mode: "insensitive" },
        },
        select: { id: true, standardName: true },
      });
      if (drug) {
        resolvedDrugId = drug.id;
        resolvedDrugName = drug.standardName;
      }
    }

    if (
      status === AliasReviewStatus.APPROVED &&
      !resolvedDrugId &&
      !resolvedDrugName
    ) {
      return sendError(
        res,
        400,
        "Approved rule requires canonicalDrugId or canonicalDrugName",
        "VALIDATION_ERROR",
      );
    }

    const reviewedAt = new Date();
    const updated = await prisma.transactionAssetAliasReview.update({
      where: { id: existing.id },
      data: {
        status,
        canonicalDrugId: resolvedDrugId,
        canonicalDrugName: resolvedDrugName,
        notes,
        reviewedBy,
        reviewedAt,
      },
      include: {
        canonicalDrug: { select: { id: true, standardName: true } },
      },
    });

    if (status === AliasReviewStatus.BLOCKED) {
      await prisma.transactionAssetCandidate.updateMany({
        where: {
          tenantId: auth.tenantId,
          normalizedAssetName: existing.normalizedAlias,
          resolutionStatus: TransactionAssetResolutionStatus.PENDING,
        },
        data: {
          resolutionStatus: TransactionAssetResolutionStatus.BLOCKED,
          matchedBy: "alias_review_blocked",
          confidence: null,
        },
      });
    } else if (status === AliasReviewStatus.APPROVED && resolvedDrugId) {
      await prisma.transactionAssetCandidate.updateMany({
        where: {
          tenantId: auth.tenantId,
          normalizedAssetName: existing.normalizedAlias,
          resolutionStatus: { in: [TransactionAssetResolutionStatus.PENDING, TransactionAssetResolutionStatus.BLOCKED] },
        },
        data: {
          resolutionStatus: TransactionAssetResolutionStatus.RESOLVED,
          resolvedDrugId,
          matchedBy: "alias_review_approved",
          confidence: 1,
        },
      });
    }

    return sendSuccess(res, {
      id: updated.id,
      status: updated.status,
      canonicalDrugId: updated.canonicalDrugId ?? undefined,
      canonicalDrugName: updated.canonicalDrugName ?? undefined,
      canonicalDrug: updated.canonicalDrug ?? undefined,
      reviewedBy: updated.reviewedBy ?? undefined,
      reviewedAt: toIso(updated.reviewedAt),
    });
  } catch (error) {
    console.error("Error reviewing alias:", error);
    return sendError(
      res,
      500,
      "Failed to review alias",
      "INTERNAL_ERROR",
      error,
    );
  }
  },
);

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
