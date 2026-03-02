import { Router, type Response } from "express";
import { randomBytes } from "node:crypto";
import { z } from "zod";
import prisma from "../db/prisma";
import { DEFAULT_TENANT_NAME, FOUNDER_EMAILS } from "../config";
import { hashApiKey } from "../utils/crypto";
import { hashPassword, verifyPassword } from "../utils/password";
import { resolveCapabilities } from "../auth-capabilities";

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

const RegisterSchema = z.object({
  email: z.string().email().max(320),
  password: z.string().min(8).max(128),
  name: z.string().min(1).max(128),
});

const LoginSchema = z.object({
  email: z.string().email().max(320),
  password: z.string().min(1).max(128),
});

const RefreshSchema = z.object({
  refreshToken: z.string().min(12),
});
const founderEmailSet = new Set(FOUNDER_EMAILS.map((email) => email.toLowerCase()));

const resolveDefaultTenant = async () => {
  if (DEFAULT_TENANT_NAME) {
    const byName = await prisma.tenant.findUnique({
      where: { name: DEFAULT_TENANT_NAME },
    });
    if (byName) return byName;
  }
  return prisma.tenant.findFirst({ orderBy: { createdAt: "asc" } });
};

const issueApiKey = async (args: {
  tenantId: string;
  role: "admin" | "analyst";
  name: string;
}) => {
  const rawKey = `bk_${randomBytes(24).toString("hex")}`;
  await prisma.apiKey.create({
    data: {
      tenantId: args.tenantId,
      role: args.role,
      name: args.name,
      keyHash: hashApiKey(rawKey),
      lastUsedAt: new Date(),
    },
  });
  return rawKey;
};

const ensureRole = async (
  tenantId: string,
  roleName: "admin" | "analyst",
) => {
  const existing = await prisma.role.findFirst({
    where: {
      tenantId,
      name: {
        equals: roleName,
        mode: "insensitive",
      },
    },
    select: { id: true },
  });
  if (existing) return existing.id;

  const created = await prisma.role.create({
    data: {
      tenantId,
      name: roleName,
      description:
        roleName === "admin"
          ? "Platform administrators"
          : "Platform analysts",
      permissions: {
        capabilities: resolveCapabilities(roleName),
      },
    },
    select: { id: true },
  });

  return created.id;
};

router.post("/register", async (req, res) => {
  const parsed = RegisterSchema.safeParse(req.body);
  if (!parsed.success) {
    return sendError(
      res,
      400,
      "Invalid register payload",
      "VALIDATION_ERROR",
      parsed.error.flatten(),
    );
  }

  const tenant = await resolveDefaultTenant();
  if (!tenant) {
    return sendError(
      res,
      500,
      "No tenant configured for registration",
      "TENANT_MISSING",
    );
  }

  const existing = await prisma.user.findUnique({
    where: { email: parsed.data.email },
    select: { id: true },
  });
  if (existing) {
    return sendError(res, 409, "Email already registered", "EMAIL_EXISTS");
  }

  const normalizedEmail = parsed.data.email.toLowerCase();
  const tenantUserCount = await prisma.user.count({
    where: { tenantId: tenant.id },
  });
  const shouldBeAdmin =
    founderEmailSet.has(normalizedEmail) || tenantUserCount === 0;
  const roleId = await ensureRole(tenant.id, shouldBeAdmin ? "admin" : "analyst");

  const created = await prisma.user.create({
    data: {
      tenantId: tenant.id,
      email: parsed.data.email,
      name: parsed.data.name,
      password: hashPassword(parsed.data.password),
      roleId,
      status: "active",
    },
    select: {
      id: true,
      name: true,
      email: true,
      createdAt: true,
    },
  });

  return sendSuccess(
    res,
    {
      user: {
        id: created.id,
        name: created.name,
        email: created.email,
        createdAt: created.createdAt.toISOString(),
      },
    },
    201,
  );
});

router.post("/login", async (req, res) => {
  const parsed = LoginSchema.safeParse(req.body);
  if (!parsed.success) {
    return sendError(
      res,
      400,
      "Invalid login payload",
      "VALIDATION_ERROR",
      parsed.error.flatten(),
    );
  }

  const user = await prisma.user.findUnique({
    where: { email: parsed.data.email },
    include: { role: { select: { name: true, permissions: true } } },
  });
  if (!user || user.status !== "active" || !user.password) {
    return sendError(res, 401, "Invalid credentials", "AUTH_INVALID");
  }

  if (!verifyPassword(parsed.data.password, user.password)) {
    return sendError(res, 401, "Invalid credentials", "AUTH_INVALID");
  }

  const resolvedRole: "admin" | "analyst" =
    user.role?.name?.toLowerCase() === "admin" ? "admin" : "analyst";
  const capabilities = resolveCapabilities(
    resolvedRole,
    user.role?.permissions ?? undefined,
  );
  const isSuperAdmin = founderEmailSet.has(user.email.toLowerCase());
  const accessToken = await issueApiKey({
    tenantId: user.tenantId,
    role: resolvedRole,
    name: `session:${user.id}:${Date.now()}`,
  });

  return sendSuccess(res, {
    accessToken,
    refreshToken: accessToken,
    tokenType: "Bearer",
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: resolvedRole,
      capabilities,
      tenantId: user.tenantId,
      isSuperAdmin,
    },
  });
});

router.post("/refresh-token", async (req, res) => {
  const parsed = RefreshSchema.safeParse(req.body);
  if (!parsed.success) {
    return sendError(
      res,
      400,
      "Invalid refresh payload",
      "VALIDATION_ERROR",
      parsed.error.flatten(),
    );
  }

  const existingKey = await prisma.apiKey.findUnique({
    where: { keyHash: hashApiKey(parsed.data.refreshToken) },
    select: {
      id: true,
      tenantId: true,
      role: true,
      revokedAt: true,
    },
  });

  if (!existingKey || existingKey.revokedAt) {
    return sendError(res, 401, "Invalid refresh token", "AUTH_INVALID");
  }

  const accessToken = await issueApiKey({
    tenantId: existingKey.tenantId,
    role: existingKey.role === "admin" ? "admin" : "analyst",
    name: `refresh:${existingKey.id}:${Date.now()}`,
  });

  return sendSuccess(res, {
    accessToken,
    refreshToken: accessToken,
    tokenType: "Bearer",
  });
});

export default router;
