import { Router, Response } from "express";
import { z } from "zod";
import { randomBytes } from "node:crypto";
import prisma from "../db/prisma";
import { getAuthContext, requireRole } from "../auth";
import { hashApiKey } from "../utils/crypto";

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
  res
    .status(status)
    .json({ success: false, error: { message, code, details } });

const toIso = (d?: Date | null) => (d ? d.toISOString() : undefined);

const AdminApiKeyCreateSchema = z.object({
  name: z.string().min(1),
  role: z.enum(["admin", "analyst"]).default("analyst"),
  key: z.string().min(12).optional(),
});

router.get("/admin/api-keys", requireRole("admin"), async (req, res) => {
  const auth = getAuthContext(req);
  const keys = await prisma.apiKey.findMany({
    where: { tenantId: auth.tenantId },
    orderBy: { createdAt: "desc" },
  });

  return sendSuccess(
    res,
    keys.map((k) => ({
      id: k.id,
      name: k.name,
      role: k.role,
      last_used_at: toIso(k.lastUsedAt),
      revoked_at: toIso(k.revokedAt),
      created_at: k.createdAt.toISOString(),
    })),
  );
});

router.post("/admin/api-keys", requireRole("admin"), async (req, res) => {
  const auth = getAuthContext(req);
  const parsed = AdminApiKeyCreateSchema.safeParse(req.body);
  if (!parsed.success) {
    return sendError(
      res,
      400,
      "Invalid API key payload",
      "VALIDATION_ERROR",
      parsed.error.flatten(),
    );
  }

  const rawKey = parsed.data.key ?? `bk_${randomBytes(24).toString("hex")}`;
  const keyHash = hashApiKey(rawKey);
  const existing = await prisma.apiKey.findUnique({ where: { keyHash } });
  if (existing) {
    return sendError(res, 409, "API key already exists", "KEY_EXISTS");
  }

  const created = await prisma.apiKey.create({
    data: {
      tenantId: auth.tenantId,
      name: parsed.data.name,
      role: parsed.data.role,
      keyHash,
    },
  });

  return sendSuccess(
    res,
    {
      id: created.id,
      name: created.name,
      role: created.role,
      api_key: rawKey,
      created_at: created.createdAt.toISOString(),
    },
    201,
  );
});

router.post(
  "/admin/api-keys/:id/revoke",
  requireRole("admin"),
  async (req, res) => {
    const auth = getAuthContext(req);
    const existing = await prisma.apiKey.findFirst({
      where: { id: req.params.id, tenantId: auth.tenantId },
    });

    if (!existing) {
      return sendError(res, 404, "API key not found", "NOT_FOUND");
    }

    const updated = await prisma.apiKey.update({
      where: { id: existing.id },
      data: { revokedAt: new Date() },
    });

    return sendSuccess(res, {
      id: updated.id,
      revoked_at: toIso(updated.revokedAt),
    });
  },
);

router.delete(
  "/admin/api-keys/:id",
  requireRole("admin"),
  async (req, res) => {
    const auth = getAuthContext(req);
    const existing = await prisma.apiKey.findFirst({
      where: { id: req.params.id, tenantId: auth.tenantId },
    });

    if (!existing) {
      return sendError(res, 404, "API key not found", "NOT_FOUND");
    }

    await prisma.apiKey.delete({
      where: { id: existing.id },
    });

    return sendSuccess(res, { deleted: true });
  },
);

export default router;
