import type { Request, Response, NextFunction } from "express";
import { createHash } from "node:crypto";
import prisma from "./db/prisma";
import {
  AUTH_REQUIRED,
  DEFAULT_TENANT_NAME,
  FOUNDER_EMAILS,
} from "./config";
import { log } from "./observability/logger";
import { resolveCapabilities, type AuthCapability } from "./auth-capabilities";

export type AuthContext = {
  tenantId: string;
  apiKeyId: string | null;
  role: "admin" | "analyst";
  capabilities: AuthCapability[];
  keyName?: string;
  userId?: string;
  userEmail?: string;
  isSuperAdmin: boolean;
};

const hashKey = (key: string) => createHash("sha256").update(key).digest("hex");
const founderEmailSet = new Set(FOUNDER_EMAILS.map((email) => email.toLowerCase()));

const extractSessionUserId = (keyName?: string | null): string | null => {
  if (!keyName) return null;
  // key names are issued as: session:<userId>:<timestamp> or refresh:<apiKeyId>:<timestamp>
  const parts = keyName.split(":");
  if (parts.length < 3 || parts[0] !== "session") return null;
  const userId = parts[1]?.trim();
  return userId || null;
};

const getApiKeyFromRequest = (req: Request) => {
  const headerKey = req.header("x-api-key");
  if (headerKey) return headerKey.trim();
  const auth = req.header("authorization");
  if (!auth) return null;
  const match = auth.match(/^Bearer\s+(.+)$/i);
  return match ? match[1].trim() : null;
};

const attachAuth = (req: Request, ctx: AuthContext) => {
  (req as Request & { auth?: AuthContext }).auth = ctx;
};

const resolveDefaultTenant = async () => {
  if (DEFAULT_TENANT_NAME) {
    const byName = await prisma.tenant.findUnique({
      where: { name: DEFAULT_TENANT_NAME },
    });
    if (byName) return byName;
  }
  return prisma.tenant.findFirst({ orderBy: { createdAt: "asc" } });
};

export const authenticate = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  if (!AUTH_REQUIRED) {
    const apiKey = getApiKeyFromRequest(req);
    if (apiKey) {
      const keyHash = hashKey(apiKey);
      const key = await prisma.apiKey.findUnique({
        where: { keyHash },
      });

      if (key && !key.revokedAt) {
        const tenant = await prisma.tenant.findUnique({
          where: { id: key.tenantId },
        });
        if (tenant && tenant.status === "active") {
          const resolvedRole: "admin" | "analyst" =
            key.role === "admin" ? "admin" : "analyst";
          const sessionUserId = extractSessionUserId(key.name);
          const user =
            sessionUserId == null
              ? null
              : await prisma.user.findUnique({
                  where: { id: sessionUserId },
                  select: { id: true, email: true },
                });
          const normalizedEmail = user?.email?.toLowerCase();
          const isSuperAdmin = normalizedEmail
            ? founderEmailSet.has(normalizedEmail)
            : false;
          const tenantHint = req.header("x-tenant-id")?.trim();
          let effectiveTenantId = key.tenantId;
          if (
            isSuperAdmin &&
            tenantHint &&
            tenantHint.length > 0 &&
            tenantHint !== key.tenantId
          ) {
            const requestedTenant = await prisma.tenant.findUnique({
              where: { id: tenantHint },
              select: { id: true, status: true },
            });
            if (!requestedTenant) {
              return res.status(400).json({
                success: false,
                error: { message: "Invalid tenant id", code: "INVALID_TENANT" },
              });
            }
            if (requestedTenant.status !== "active") {
              return res.status(403).json({
                success: false,
                error: { message: "Tenant inactive", code: "TENANT_INACTIVE" },
              });
            }
            effectiveTenantId = requestedTenant.id;
          }
          const roleConfig = await prisma.role.findFirst({
            where: {
              tenantId: effectiveTenantId,
              name: {
                equals: resolvedRole,
                mode: "insensitive",
              },
            },
            select: { permissions: true },
          });

          attachAuth(req, {
            tenantId: effectiveTenantId,
            apiKeyId: key.id,
            role: resolvedRole,
            capabilities: resolveCapabilities(
              resolvedRole,
              roleConfig?.permissions,
            ),
            keyName: key.name,
            userId: user?.id ?? undefined,
            userEmail: user?.email ?? undefined,
            isSuperAdmin,
          });
          return next();
        }
      }
    }

    const tenantHint = req.header("x-tenant-id");
    if (tenantHint) {
      const tenant = await prisma.tenant.findUnique({
        where: { id: tenantHint },
      });
      if (!tenant) {
        return res.status(400).json({
          success: false,
          error: { message: "Invalid tenant id", code: "INVALID_TENANT" },
        });
      }
      attachAuth(req, {
        tenantId: tenant.id,
        apiKeyId: null,
        role: "admin",
        capabilities: resolveCapabilities("admin"),
        isSuperAdmin: false,
      });
      return next();
    }

    const tenant = await resolveDefaultTenant();
    if (!tenant) {
      return res.status(500).json({
        success: false,
        error: { message: "No tenant configured", code: "TENANT_MISSING" },
      });
    }

    log("warn", "auth_bypass", { tenantId: tenant.id });
    attachAuth(req, {
      tenantId: tenant.id,
      apiKeyId: null,
      role: "admin",
      capabilities: resolveCapabilities("admin"),
      isSuperAdmin: false,
    });
    return next();
  }

  const apiKey = getApiKeyFromRequest(req);
  if (!apiKey) {
    return res.status(401).json({
      success: false,
      error: { message: "Missing API key", code: "AUTH_MISSING" },
    });
  }

  const keyHash = hashKey(apiKey);
  const key = await prisma.apiKey.findUnique({
    where: { keyHash },
  });

  if (!key || key.revokedAt) {
    return res.status(401).json({
      success: false,
      error: { message: "Invalid API key", code: "AUTH_INVALID" },
    });
  }

  const tenant = await prisma.tenant.findUnique({
    where: { id: key.tenantId },
  });
  if (!tenant || tenant.status !== "active") {
    return res.status(403).json({
      success: false,
      error: { message: "Tenant inactive", code: "TENANT_INACTIVE" },
    });
  }

  const resolvedRole: "admin" | "analyst" =
    key.role === "admin" ? "admin" : "analyst";
  const sessionUserId = extractSessionUserId(key.name);
  const user =
    sessionUserId == null
      ? null
      : await prisma.user.findUnique({
          where: { id: sessionUserId },
          select: { id: true, email: true },
        });
  const normalizedEmail = user?.email?.toLowerCase();
  const isSuperAdmin = normalizedEmail
    ? founderEmailSet.has(normalizedEmail)
    : false;
  const tenantHint = req.header("x-tenant-id")?.trim();
  let effectiveTenantId = key.tenantId;
  if (
    isSuperAdmin &&
    tenantHint &&
    tenantHint.length > 0 &&
    tenantHint !== key.tenantId
  ) {
    const requestedTenant = await prisma.tenant.findUnique({
      where: { id: tenantHint },
      select: { id: true, status: true },
    });
    if (!requestedTenant) {
      return res.status(400).json({
        success: false,
        error: { message: "Invalid tenant id", code: "INVALID_TENANT" },
      });
    }
    if (requestedTenant.status !== "active") {
      return res.status(403).json({
        success: false,
        error: { message: "Tenant inactive", code: "TENANT_INACTIVE" },
      });
    }
    effectiveTenantId = requestedTenant.id;
  }

  const roleConfig = await prisma.role.findFirst({
    where: {
      tenantId: effectiveTenantId,
      name: {
        equals: resolvedRole,
        mode: "insensitive",
      },
    },
    select: { permissions: true },
  });

  attachAuth(req, {
    tenantId: effectiveTenantId,
    apiKeyId: key.id,
    role: resolvedRole,
    capabilities: resolveCapabilities(resolvedRole, roleConfig?.permissions),
    keyName: key.name,
    userId: user?.id ?? undefined,
    userEmail: user?.email ?? undefined,
    isSuperAdmin,
  });

  const lastUsedAt = key.lastUsedAt?.getTime() ?? 0;
  const now = Date.now();
  if (now - lastUsedAt > 5 * 60 * 1000) {
    prisma.apiKey
      .update({
        where: { id: key.id },
        data: { lastUsedAt: new Date() },
      })
      .catch(() => {
        /* best effort */
      });
  }

  return next();
};

export const requireRole = (role: AuthContext["role"]) => {
  return (req: Request, res: Response, next: NextFunction) => {
    const auth = (req as Request & { auth?: AuthContext }).auth;
    if (!auth) {
      return res.status(401).json({
        success: false,
        error: { message: "Missing auth context", code: "AUTH_REQUIRED" },
      });
    }
    if (!auth.isSuperAdmin && auth.role !== role) {
      return res.status(403).json({
        success: false,
        error: { message: "Insufficient permissions", code: "FORBIDDEN" },
      });
    }
    return next();
  };
};

export const requireCapability = (capability: AuthCapability) => {
  return (req: Request, res: Response, next: NextFunction) => {
    const auth = (req as Request & { auth?: AuthContext }).auth;
    if (!auth) {
      return res.status(401).json({
        success: false,
        error: { message: "Missing auth context", code: "AUTH_REQUIRED" },
      });
    }
    if (!auth.isSuperAdmin && !auth.capabilities.includes(capability)) {
      return res.status(403).json({
        success: false,
        error: {
          message: `Missing required capability: ${capability}`,
          code: "FORBIDDEN_CAPABILITY",
        },
      });
    }
    return next();
  };
};

export const requireSuperAdmin = (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const auth = (req as Request & { auth?: AuthContext }).auth;
  if (!auth) {
    return res.status(401).json({
      success: false,
      error: { message: "Missing auth context", code: "AUTH_REQUIRED" },
    });
  }
  if (!auth.isSuperAdmin) {
    return res.status(403).json({
      success: false,
      error: {
        message: "Super admin permission required",
        code: "FORBIDDEN_SUPER_ADMIN",
      },
    });
  }
  return next();
};

export const getAuthContext = (req: Request): AuthContext => {
  const auth = (req as Request & { auth?: AuthContext }).auth;
  if (!auth) {
    throw new Error("Missing auth context");
  }
  return auth;
};
