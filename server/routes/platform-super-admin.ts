import { randomBytes } from "node:crypto";
import { Router } from "express";
import { z } from "zod";
import prisma from "../db/prisma";
import {
  getAuthContext,
  requireCapability,
  requireSuperAdmin,
} from "../auth";
import { sendError, sendSuccess } from "../utils/response";
import { hashApiKey } from "../utils/crypto";
import {
  applyRuntimeConfigOverrides,
  readRuntimeConfigOverrides,
  writeRuntimeConfigOverrides,
  type RuntimeConfigOverrides,
} from "../services/super-admin-config-store";

const router = Router();
router.use(requireCapability("platform.access"));
router.use(requireSuperAdmin);

const ListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).max(100000).default(1),
  limit: z.coerce.number().int().min(1).max(200).default(50),
  q: z.string().max(200).optional(),
  tenantId: z.string().min(1).max(128).optional(),
});

const ApiKeyQuerySchema = ListQuerySchema.extend({
  role: z.enum(["admin", "analyst"]).optional(),
  revoked: z.enum(["all", "active", "revoked"]).default("all"),
});

const SwitchTenantSchema = z.object({
  tenantId: z.string().min(1).max(128),
});

const ReissueApiKeySchema = z.object({
  name: z.string().min(1).max(128).optional(),
  revokeOld: z.boolean().default(true),
});

const SearchQuerySchema = z.object({
  q: z.string().min(1).max(200),
  tenantId: z.string().min(1).max(128).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(30),
});

const ConfigUpdateSchema = z.object({
  updates: z.record(
    z.string().min(1),
    z.union([z.string(), z.number(), z.boolean(), z.array(z.string())]),
  ),
  note: z.string().max(500).optional(),
});

const AuditLogQuerySchema = z.object({
  page: z.coerce.number().int().min(1).max(100000).default(1),
  limit: z.coerce.number().int().min(1).max(200).default(50),
  tenantId: z.string().min(1).max(128).optional(),
  action: z.string().max(120).optional(),
});

const SUPPORTED_RUNTIME_CONFIG_KEYS = {
  AUTH_REQUIRED: "boolean",
  DEFAULT_TENANT_NAME: "string",
  ANALYSIS_SOURCE_LIMIT: "number",
  ANALYSIS_MODEL_PROVIDERS: "csv-string-array",
  OPENAI_BASE_URL: "string",
  OPENAI_MODEL: "string",
  QWEN_BASE_URL: "string",
  QWEN_MODEL: "string",
  BOCHA_BASE_URL: "string",
  FOUNDER_EMAILS: "csv-string-array",
  CLINICALTRIALS_INGESTION_BASE_URL: "string",
  CLINICALTRIALS_INGESTION_TIMEOUT_MS: "number",
  STORAGE_SERVICE_BASE_URL: "string",
  STORAGE_SERVICE_TIMEOUT_MS: "number",
  OPENFDA_INGESTION_BASE_URL: "string",
  PUBMED_INGESTION_BASE_URL: "string",
  OPENTARGETS_INGESTION_BASE_URL: "string",
  CHEMBL_INGESTION_BASE_URL: "string",
  EPIDB_INGESTION_BASE_URL: "string",
  TIER1_INGESTION_TIMEOUT_MS: "number",
} as const;

type SupportedRuntimeConfigKey = keyof typeof SUPPORTED_RUNTIME_CONFIG_KEYS;

const maskDatabaseUrl = (raw?: string): string | undefined => {
  if (!raw) return undefined;
  try {
    const parsed = new URL(raw);
    if (parsed.password) parsed.password = "***";
    if (parsed.username) parsed.username = "***";
    return parsed.toString();
  } catch {
    return undefined;
  }
};

const parseCsvList = (input: string | string[]) => {
  const parts = Array.isArray(input) ? input : input.split(",");
  return parts
    .map((item) => String(item).trim())
    .filter((item) => item.length > 0);
};

const parseRuntimeValue = (
  key: SupportedRuntimeConfigKey,
  value: unknown,
): string | number | boolean | string[] => {
  const expected = SUPPORTED_RUNTIME_CONFIG_KEYS[key];
  if (expected === "boolean") {
    if (typeof value === "boolean") return value;
    if (typeof value === "string") {
      if (value === "true") return true;
      if (value === "false") return false;
    }
    throw new Error(`Config ${key} expects boolean`);
  }
  if (expected === "number") {
    const parsed = Number(value);
    if (!Number.isFinite(parsed)) {
      throw new Error(`Config ${key} expects number`);
    }
    return parsed;
  }
  if (expected === "csv-string-array") {
    if (typeof value === "string" || Array.isArray(value)) {
      return parseCsvList(value as string | string[]);
    }
    throw new Error(`Config ${key} expects csv string or string[]`);
  }
  if (typeof value !== "string") {
    throw new Error(`Config ${key} expects string`);
  }
  return value;
};

const runtimeSnapshot = () => ({
  runtime: {
    nodeEnv: process.env.NODE_ENV ?? "development",
    authRequired: process.env.AUTH_REQUIRED === "true",
    defaultTenantName: process.env.DEFAULT_TENANT_NAME ?? "Default Tenant",
    founderEmails: parseCsvList(process.env.FOUNDER_EMAILS ?? ""),
  },
  modelProviders: {
    providers: parseCsvList(
      process.env.ANALYSIS_MODEL_PROVIDERS ??
        "openai,302_baichuan_med,302_wisedag,qwen,rule_based",
    ),
    openai: {
      baseUrl: process.env.OPENAI_BASE_URL ?? "https://api.openai.com/v1",
      model: process.env.OPENAI_MODEL ?? "gpt-4.1-mini",
    },
    qwen: {
      baseUrl:
        process.env.QWEN_BASE_URL ??
        "https://dashscope.aliyuncs.com/compatible-mode/v1",
      model: process.env.QWEN_MODEL ?? "qwen3-max",
    },
    bocha: {
      baseUrl: process.env.BOCHA_BASE_URL ?? "https://api.bochaai.com/v1/web-search",
    },
  },
  infra: {
    databaseUrlMasked: maskDatabaseUrl(process.env.DATABASE_URL),
    rabbitMqUrlSet: Boolean(process.env.RABBITMQ_URL),
    uploadDir: process.env.UPLOAD_DIR ?? "./uploads",
    port: process.env.PORT ?? "8000",
    clinicaltrialsIngestionBaseUrl:
      process.env.CLINICALTRIALS_INGESTION_BASE_URL ?? "http://localhost:8010",
    clinicaltrialsIngestionTimeoutMs:
      process.env.CLINICALTRIALS_INGESTION_TIMEOUT_MS ?? "30000",
    storageServiceBaseUrl:
      process.env.STORAGE_SERVICE_BASE_URL ?? "http://localhost:8011",
    storageServiceTimeoutMs:
      process.env.STORAGE_SERVICE_TIMEOUT_MS ?? "30000",
    openfdaIngestionBaseUrl:
      process.env.OPENFDA_INGESTION_BASE_URL ?? "http://localhost:8012",
    pubmedIngestionBaseUrl:
      process.env.PUBMED_INGESTION_BASE_URL ?? "http://localhost:8013",
    opentargetsIngestionBaseUrl:
      process.env.OPENTARGETS_INGESTION_BASE_URL ?? "http://localhost:8014",
    chemblIngestionBaseUrl:
      process.env.CHEMBL_INGESTION_BASE_URL ?? "http://localhost:8015",
    epidbIngestionBaseUrl:
      process.env.EPIDB_INGESTION_BASE_URL ?? "http://localhost:8016",
    tier1IngestionTimeoutMs:
      process.env.TIER1_INGESTION_TIMEOUT_MS ?? "30000",
  },
});

const writeAuditEvent = async (args: {
  tenantId: string;
  actorName?: string | null;
  action: string;
  metadata?: Record<string, unknown>;
}) => {
  await prisma.analyticsEvent.create({
    data: {
      tenantId: args.tenantId,
      eventType: "super_admin_action",
      actorName: args.actorName ?? null,
      metadata: {
        action: args.action,
        ...(args.metadata ?? {}),
      } as any,
    },
  });
};

const toApiKeyResponse = (row: {
  id: string;
  name: string;
  role: string;
  keyHash: string;
  lastUsedAt: Date | null;
  revokedAt: Date | null;
  createdAt: Date;
  tenant: { id: string; name: string };
}) => ({
  id: row.id,
  name: row.name,
  role: row.role,
  keyHashPrefix: row.keyHash.slice(0, 16),
  lastUsedAt: row.lastUsedAt?.toISOString(),
  revokedAt: row.revokedAt?.toISOString(),
  createdAt: row.createdAt.toISOString(),
  tenant: row.tenant,
});

router.get("/platform/super-admin/overview", async (_req, res) => {
  try {
    const [
      tenantTotal,
      activeTenantTotal,
      userTotal,
      apiKeyTotal,
      activeApiKeyTotal,
      documentTotal,
      knowledgeSessionTotal,
      valuationTaskTotal,
      analysisTaskTotal,
      tenantRows,
    ] = await Promise.all([
      prisma.tenant.count(),
      prisma.tenant.count({ where: { status: "active" } }),
      prisma.user.count(),
      prisma.apiKey.count(),
      prisma.apiKey.count({ where: { revokedAt: null } }),
      prisma.document.count(),
      prisma.knowledgeChatSession.count(),
      prisma.valuationTask.count(),
      prisma.analysisTask.count(),
      prisma.tenant.findMany({
        orderBy: { createdAt: "desc" },
        take: 20,
        select: {
          id: true,
          name: true,
          status: true,
          createdAt: true,
          _count: {
            select: {
              users: true,
              apiKeys: true,
              documents: true,
              knowledgeChatSessions: true,
            },
          },
        },
      }),
    ]);

    return sendSuccess(res, {
      totals: {
        tenantTotal,
        activeTenantTotal,
        userTotal,
        apiKeyTotal,
        activeApiKeyTotal,
        documentTotal,
        knowledgeSessionTotal,
        valuationTaskTotal,
        analysisTaskTotal,
      },
      latestTenants: tenantRows.map((row) => ({
        id: row.id,
        name: row.name,
        status: row.status,
        createdAt: row.createdAt.toISOString(),
        counts: row._count,
      })),
    });
  } catch (error) {
    return sendError(
      res,
      500,
      "Failed to load super admin overview",
      "INTERNAL_ERROR",
      error,
    );
  }
});

router.get("/platform/super-admin/tenants", async (req, res) => {
  try {
    const parsed = ListQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      return sendError(
        res,
        400,
        "Invalid tenants query",
        "VALIDATION_ERROR",
        parsed.error.flatten(),
      );
    }

    const { page, limit, q } = parsed.data;
    const where = q
      ? {
          OR: [
            { name: { contains: q, mode: "insensitive" as const } },
            { id: { equals: q } },
          ],
        }
      : {};

    const [total, rows] = await Promise.all([
      prisma.tenant.count({ where }),
      prisma.tenant.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * limit,
        take: limit,
        select: {
          id: true,
          name: true,
          status: true,
          createdAt: true,
          updatedAt: true,
          _count: {
            select: {
              users: true,
              apiKeys: true,
              documents: true,
              knowledgeChatSessions: true,
            },
          },
        },
      }),
    ]);

    return sendSuccess(res, {
      tenants: rows.map((row) => ({
        id: row.id,
        name: row.name,
        status: row.status,
        createdAt: row.createdAt.toISOString(),
        updatedAt: row.updatedAt.toISOString(),
        counts: row._count,
      })),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch (error) {
    return sendError(
      res,
      500,
      "Failed to list tenants",
      "INTERNAL_ERROR",
      error,
    );
  }
});

router.post("/platform/super-admin/switch-tenant", async (req, res) => {
  try {
    const auth = getAuthContext(req);
    const parsed = SwitchTenantSchema.safeParse(req.body);
    if (!parsed.success) {
      return sendError(
        res,
        400,
        "Invalid tenant switch payload",
        "VALIDATION_ERROR",
        parsed.error.flatten(),
      );
    }

    const tenant = await prisma.tenant.findUnique({
      where: { id: parsed.data.tenantId },
      select: {
        id: true,
        name: true,
        status: true,
        _count: {
          select: {
            users: true,
            apiKeys: true,
            documents: true,
            knowledgeChatSessions: true,
          },
        },
      },
    });
    if (!tenant) {
      return sendError(res, 404, "Tenant not found", "NOT_FOUND");
    }
    if (tenant.status !== "active") {
      return sendError(res, 403, "Tenant inactive", "TENANT_INACTIVE");
    }

    await writeAuditEvent({
      tenantId: tenant.id,
      actorName: auth.userEmail ?? auth.keyName,
      action: "switch_tenant_context",
      metadata: {
        sourceTenantId: auth.tenantId,
        targetTenantId: tenant.id,
      },
    });

    return sendSuccess(res, {
      status: "ok",
      tenant: {
        id: tenant.id,
        name: tenant.name,
        status: tenant.status,
        counts: tenant._count,
      },
      contextHeader: {
        key: "x-tenant-id",
        value: tenant.id,
      },
      message:
        "Tenant context switched. Subsequent platform requests can use x-tenant-id to scope data.",
    });
  } catch (error) {
    return sendError(
      res,
      500,
      "Failed to switch tenant context",
      "INTERNAL_ERROR",
      error,
    );
  }
});

router.get("/platform/super-admin/users", async (req, res) => {
  try {
    const parsed = ListQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      return sendError(
        res,
        400,
        "Invalid users query",
        "VALIDATION_ERROR",
        parsed.error.flatten(),
      );
    }

    const { page, limit, q, tenantId } = parsed.data;
    const where = {
      tenantId: tenantId ?? undefined,
      OR: q
        ? [
            { email: { contains: q, mode: "insensitive" as const } },
            { name: { contains: q, mode: "insensitive" as const } },
          ]
        : undefined,
    };

    const founderSet = new Set(
      parseCsvList(process.env.FOUNDER_EMAILS ?? "").map((email) =>
        email.toLowerCase(),
      ),
    );

    const [total, rows] = await Promise.all([
      prisma.user.count({ where }),
      prisma.user.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * limit,
        take: limit,
        select: {
          id: true,
          name: true,
          email: true,
          status: true,
          createdAt: true,
          tenant: { select: { id: true, name: true, status: true } },
          role: { select: { id: true, name: true } },
        },
      }),
    ]);

    return sendSuccess(res, {
      users: rows.map((row) => ({
        id: row.id,
        name: row.name,
        email: row.email,
        status: row.status,
        createdAt: row.createdAt.toISOString(),
        tenant: row.tenant,
        role: row.role ?? undefined,
        isFounder: founderSet.has(row.email.toLowerCase()),
      })),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch (error) {
    return sendError(
      res,
      500,
      "Failed to list users",
      "INTERNAL_ERROR",
      error,
    );
  }
});

router.get("/platform/super-admin/search", async (req, res) => {
  try {
    const parsed = SearchQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      return sendError(
        res,
        400,
        "Invalid search query",
        "VALIDATION_ERROR",
        parsed.error.flatten(),
      );
    }
    const { q, tenantId, limit } = parsed.data;
    const whereTenant = tenantId ?? undefined;

    const [companies, drugs, trials, transactions] = await Promise.all([
      prisma.company.findMany({
        where: {
          tenantId: whereTenant,
          OR: [{ name: { contains: q, mode: "insensitive" } }],
        },
        take: limit,
        select: { id: true, tenantId: true, name: true },
      }),
      prisma.drug.findMany({
        where: {
          tenantId: whereTenant,
          OR: [
            { standardName: { contains: q, mode: "insensitive" } },
            { aliases: { has: q } },
          ],
        },
        take: limit,
        select: { id: true, tenantId: true, standardName: true, aliases: true },
      }),
      prisma.clinicalTrial.findMany({
        where: {
          tenantId: whereTenant,
          OR: [{ indication: { contains: q, mode: "insensitive" } }],
        },
        take: limit,
        select: { id: true, tenantId: true, indication: true, phase: true },
      }),
      prisma.transaction.findMany({
        where: {
          tenantId: whereTenant,
          OR: [{ description: { contains: q, mode: "insensitive" } }],
        },
        take: limit,
        select: { id: true, tenantId: true, description: true, transactionType: true },
      }),
    ]);

    return sendSuccess(res, {
      query: q,
      tenantId: tenantId ?? null,
      results: {
        companies: companies.map((item) => ({
          id: item.id,
          tenantId: item.tenantId,
          label: item.name,
        })),
        drugs: drugs.map((item) => ({
          id: item.id,
          tenantId: item.tenantId,
          label: item.standardName,
          aliases: item.aliases,
        })),
        clinicalTrials: trials.map((item) => ({
          id: item.id,
          tenantId: item.tenantId,
          label: item.indication || item.id,
          phase: item.phase,
        })),
        transactions: transactions.map((item) => ({
          id: item.id,
          tenantId: item.tenantId,
          label: item.description || item.transactionType,
        })),
      },
    });
  } catch (error) {
    return sendError(
      res,
      500,
      "Failed to search cross-tenant data",
      "INTERNAL_ERROR",
      error,
    );
  }
});

router.get("/platform/super-admin/api-keys", async (req, res) => {
  try {
    const parsed = ApiKeyQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      return sendError(
        res,
        400,
        "Invalid api key query",
        "VALIDATION_ERROR",
        parsed.error.flatten(),
      );
    }

    const { page, limit, q, tenantId, role, revoked } = parsed.data;
    const where = {
      tenantId: tenantId ?? undefined,
      role: role ?? undefined,
      revokedAt:
        revoked === "active"
          ? null
          : revoked === "revoked"
            ? { not: null }
            : undefined,
      OR: q
        ? [
            { name: { contains: q, mode: "insensitive" as const } },
            { id: { equals: q } },
          ]
        : undefined,
    };

    const [total, rows] = await Promise.all([
      prisma.apiKey.count({ where }),
      prisma.apiKey.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * limit,
        take: limit,
        select: {
          id: true,
          name: true,
          role: true,
          keyHash: true,
          lastUsedAt: true,
          revokedAt: true,
          createdAt: true,
          tenant: { select: { id: true, name: true } },
        },
      }),
    ]);

    return sendSuccess(res, {
      apiKeys: rows.map(toApiKeyResponse),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch (error) {
    return sendError(
      res,
      500,
      "Failed to list api keys",
      "INTERNAL_ERROR",
      error,
    );
  }
});

router.post("/platform/super-admin/api-keys/:id/revoke", async (req, res) => {
  try {
    const auth = getAuthContext(req);
    const existing = await prisma.apiKey.findUnique({
      where: { id: req.params.id },
      include: { tenant: { select: { id: true, name: true } } },
    });
    if (!existing) {
      return sendError(res, 404, "API key not found", "NOT_FOUND");
    }

    const updated = existing.revokedAt
      ? existing
      : await prisma.apiKey.update({
          where: { id: existing.id },
          data: { revokedAt: new Date() },
          include: { tenant: { select: { id: true, name: true } } },
        });

    await writeAuditEvent({
      tenantId: updated.tenantId,
      actorName: auth.userEmail ?? auth.keyName,
      action: "api_key_revoke",
      metadata: {
        keyId: updated.id,
        keyName: updated.name,
      },
    });

    return sendSuccess(res, {
      apiKey: toApiKeyResponse(updated),
    });
  } catch (error) {
    return sendError(
      res,
      500,
      "Failed to revoke api key",
      "INTERNAL_ERROR",
      error,
    );
  }
});

router.post("/platform/super-admin/api-keys/:id/reissue", async (req, res) => {
  try {
    const auth = getAuthContext(req);
    const payloadParsed = ReissueApiKeySchema.safeParse(req.body ?? {});
    if (!payloadParsed.success) {
      return sendError(
        res,
        400,
        "Invalid reissue payload",
        "VALIDATION_ERROR",
        payloadParsed.error.flatten(),
      );
    }

    const existing = await prisma.apiKey.findUnique({
      where: { id: req.params.id },
      include: { tenant: { select: { id: true, name: true } } },
    });
    if (!existing) {
      return sendError(res, 404, "API key not found", "NOT_FOUND");
    }

    const rawKey = `bk_${randomBytes(24).toString("hex")}`;
    const keyHash = hashApiKey(rawKey);
    const newName =
      payloadParsed.data.name ??
      `${existing.name}-reissued-${Date.now().toString(36)}`;

    const created = await prisma.apiKey.create({
      data: {
        tenantId: existing.tenantId,
        name: newName,
        role: existing.role,
        keyHash,
      },
      include: { tenant: { select: { id: true, name: true } } },
    });

    if (payloadParsed.data.revokeOld && !existing.revokedAt) {
      await prisma.apiKey.update({
        where: { id: existing.id },
        data: { revokedAt: new Date() },
      });
    }

    await writeAuditEvent({
      tenantId: existing.tenantId,
      actorName: auth.userEmail ?? auth.keyName,
      action: "api_key_reissue",
      metadata: {
        oldKeyId: existing.id,
        newKeyId: created.id,
        oldKeyRevoked: payloadParsed.data.revokeOld,
      },
    });

    return sendSuccess(res, {
      apiKey: toApiKeyResponse(created),
      rawKey,
      oldKeyId: existing.id,
      oldKeyRevoked: payloadParsed.data.revokeOld,
    });
  } catch (error) {
    return sendError(
      res,
      500,
      "Failed to reissue api key",
      "INTERNAL_ERROR",
      error,
    );
  }
});

router.get("/platform/super-admin/config", (_req, res) => {
  return sendSuccess(res, {
    ...runtimeSnapshot(),
    overrides: readRuntimeConfigOverrides(),
    supportedKeys: Object.keys(SUPPORTED_RUNTIME_CONFIG_KEYS),
  });
});

router.patch("/platform/super-admin/config", async (req, res) => {
  try {
    const auth = getAuthContext(req);
    const parsed = ConfigUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      return sendError(
        res,
        400,
        "Invalid config update payload",
        "VALIDATION_ERROR",
        parsed.error.flatten(),
      );
    }

    const applied: RuntimeConfigOverrides = {};
    for (const [rawKey, value] of Object.entries(parsed.data.updates)) {
      if (!(rawKey in SUPPORTED_RUNTIME_CONFIG_KEYS)) {
        return sendError(
          res,
          400,
          `Unsupported config key: ${rawKey}`,
          "UNSUPPORTED_CONFIG_KEY",
        );
      }
      const key = rawKey as SupportedRuntimeConfigKey;
      applied[key] = parseRuntimeValue(key, value);
    }

    const current = readRuntimeConfigOverrides();
    const next = { ...current, ...applied };
    writeRuntimeConfigOverrides(next);
    applyRuntimeConfigOverrides(next);

    await writeAuditEvent({
      tenantId: auth.tenantId,
      actorName: auth.userEmail ?? auth.keyName,
      action: "runtime_config_update",
      metadata: {
        updates: applied,
        note: parsed.data.note ?? null,
      },
    });

    return sendSuccess(res, {
      applied,
      overrides: next,
      snapshot: runtimeSnapshot(),
    });
  } catch (error) {
    return sendError(
      res,
      500,
      "Failed to update runtime config",
      "INTERNAL_ERROR",
      error,
    );
  }
});

router.get("/platform/super-admin/audit-logs", async (req, res) => {
  try {
    const parsed = AuditLogQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      return sendError(
        res,
        400,
        "Invalid audit log query",
        "VALIDATION_ERROR",
        parsed.error.flatten(),
      );
    }

    const { page, limit, tenantId, action } = parsed.data;
    const where = {
      eventType: "super_admin_action",
      tenantId: tenantId ?? undefined,
    };
    const [total, rows] = await Promise.all([
      prisma.analyticsEvent.count({ where }),
      prisma.analyticsEvent.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * limit,
        take: limit * 3,
      }),
    ]);

    const filteredRows = action
      ? rows.filter(
          (item) =>
            (item.metadata as Record<string, unknown> | null)?.action === action,
        )
      : rows;

    return sendSuccess(res, {
      logs: filteredRows.slice(0, limit).map((item) => ({
        id: item.id,
        tenantId: item.tenantId,
        actorName: item.actorName ?? undefined,
        action:
          (item.metadata as Record<string, unknown> | null)?.action ??
          "unknown",
        metadata: item.metadata ?? {},
        createdAt: item.createdAt.toISOString(),
      })),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch (error) {
    return sendError(
      res,
      500,
      "Failed to list audit logs",
      "INTERNAL_ERROR",
      error,
    );
  }
});

export default router;
