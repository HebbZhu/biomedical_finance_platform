import type { Request, Response } from "express";
import { PrismaClient } from "@prisma/client";
import type {
  CreateAlertRuleInput,
  CreateMonitoredCompanyInput,
  MonitoringFilter,
} from "./types";

const prisma = new PrismaClient();

const resolveTenantId = async (req: Request) => {
  const fromHeader = req.header("x-tenant-id")?.trim();
  if (fromHeader) return fromHeader;
  const tenant = await prisma.tenant.findFirst({
    orderBy: { createdAt: "asc" },
    select: { id: true },
  });
  if (!tenant) {
    throw new Error("No tenant configured");
  }
  return tenant.id;
};

const toRecord = (value: unknown): Record<string, unknown> | undefined => {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return undefined;
  }
  return value as Record<string, unknown>;
};

export const listMonitoredCompanies = async (req: Request, res: Response) => {
  try {
    const tenantId = await resolveTenantId(req);
    const status = typeof req.query.status === "string" ? req.query.status : "";
    const search = typeof req.query.search === "string" ? req.query.search : "";

    const rows = await prisma.monitoredCompany.findMany({
      where: {
        tenantId,
        status: status || undefined,
        company: search
          ? { name: { contains: search, mode: "insensitive" } }
          : undefined,
      },
      include: {
        company: true,
        _count: {
          select: { alerts: true, events: true, reports: true },
        },
      },
      orderBy: { updatedAt: "desc" },
    });

    return res.json({
      success: true,
      data: {
        items: rows,
        total: rows.length,
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      error: {
        message: error instanceof Error ? error.message : "Failed to load data",
        code: "MONITORING_COMPANIES_LIST_FAILED",
      },
    });
  }
};

export const createMonitoredCompany = async (req: Request, res: Response) => {
  try {
    const tenantId = await resolveTenantId(req);
    const payload = req.body as CreateMonitoredCompanyInput;

    if (!payload?.companyId) {
      return res.status(400).json({
        success: false,
        error: { message: "companyId is required", code: "VALIDATION_ERROR" },
      });
    }

    const company = await prisma.company.findFirst({
      where: { id: payload.companyId, tenantId },
      select: { id: true },
    });
    if (!company) {
      return res.status(404).json({
        success: false,
        error: { message: "企业不存在", code: "COMPANY_NOT_FOUND" },
      });
    }

    const item = await prisma.monitoredCompany.upsert({
      where: { companyId: payload.companyId },
      update: {
        status: payload.status ?? "active",
        config: payload.config ?? {},
      },
      create: {
        tenantId,
        companyId: payload.companyId,
        status: payload.status ?? "active",
        config: payload.config ?? {},
      },
      include: { company: true },
    });

    return res.status(201).json({ success: true, data: item });
  } catch (error) {
    return res.status(500).json({
      success: false,
      error: {
        message: error instanceof Error ? error.message : "Failed to create",
        code: "MONITORING_COMPANY_CREATE_FAILED",
      },
    });
  }
};

export const removeMonitoredCompany = async (req: Request, res: Response) => {
  try {
    const tenantId = await resolveTenantId(req);
    const { id } = req.params;

    const result = await prisma.monitoredCompany.deleteMany({
      where: { id, tenantId },
    });

    return res.json({
      success: true,
      data: { removed: result.count > 0 },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      error: {
        message: error instanceof Error ? error.message : "Failed to remove",
        code: "MONITORING_COMPANY_REMOVE_FAILED",
      },
    });
  }
};

export const listAlertRules = async (req: Request, res: Response) => {
  try {
    const tenantId = await resolveTenantId(req);
    const rows = await prisma.alertRule.findMany({
      where: { tenantId },
      orderBy: { updatedAt: "desc" },
    });
    return res.json({ success: true, data: { items: rows, total: rows.length } });
  } catch (error) {
    return res.status(500).json({
      success: false,
      error: {
        message: error instanceof Error ? error.message : "Failed to list rules",
        code: "ALERT_RULE_LIST_FAILED",
      },
    });
  }
};

export const createAlertRule = async (req: Request, res: Response) => {
  try {
    const tenantId = await resolveTenantId(req);
    const payload = req.body as CreateAlertRuleInput;
    if (!payload?.name) {
      return res.status(400).json({
        success: false,
        error: { message: "name is required", code: "VALIDATION_ERROR" },
      });
    }

    const row = await prisma.alertRule.create({
      data: {
        tenantId,
        name: payload.name,
        conditions: payload.conditions ?? {},
        severity: payload.severity ?? "medium",
      },
    });

    return res.status(201).json({ success: true, data: row });
  } catch (error) {
    return res.status(500).json({
      success: false,
      error: {
        message: error instanceof Error ? error.message : "Failed to create",
        code: "ALERT_RULE_CREATE_FAILED",
      },
    });
  }
};

export const updateAlertRule = async (req: Request, res: Response) => {
  try {
    const tenantId = await resolveTenantId(req);
    const { id } = req.params;
    const payload = req.body as Partial<CreateAlertRuleInput> & {
      isActive?: boolean;
    };

    const existing = await prisma.alertRule.findFirst({
      where: { id, tenantId },
      select: { id: true },
    });
    if (!existing) {
      return res.status(404).json({
        success: false,
        error: { message: "规则不存在", code: "NOT_FOUND" },
      });
    }

    const updated = await prisma.alertRule.update({
      where: { id },
      data: {
        name: payload.name,
        conditions: toRecord(payload.conditions),
        severity: payload.severity,
        isActive:
          typeof payload.isActive === "boolean" ? payload.isActive : undefined,
      },
    });

    return res.json({ success: true, data: updated });
  } catch (error) {
    return res.status(500).json({
      success: false,
      error: {
        message: error instanceof Error ? error.message : "Failed to update",
        code: "ALERT_RULE_UPDATE_FAILED",
      },
    });
  }
};

export const deleteAlertRule = async (req: Request, res: Response) => {
  try {
    const tenantId = await resolveTenantId(req);
    const { id } = req.params;
    const result = await prisma.alertRule.deleteMany({
      where: { id, tenantId },
    });
    return res.json({ success: true, data: { removed: result.count > 0 } });
  } catch (error) {
    return res.status(500).json({
      success: false,
      error: {
        message: error instanceof Error ? error.message : "Failed to delete",
        code: "ALERT_RULE_DELETE_FAILED",
      },
    });
  }
};

export const listRiskEvents = async (req: Request, res: Response) => {
  try {
    const tenantId = await resolveTenantId(req);
    const filters: MonitoringFilter = {
      severity:
        typeof req.query.severity === "string"
          ? (req.query.severity as MonitoringFilter["severity"])
          : undefined,
      companyId:
        typeof req.query.companyId === "string" ? req.query.companyId : undefined,
      days: Number(req.query.days ?? 30),
    };

    const days = Number.isFinite(filters.days) ? Math.max(1, filters.days ?? 30) : 30;
    const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

    const rows = await prisma.riskEvent.findMany({
      where: {
        tenantId,
        severity: filters.severity,
        companyId: filters.companyId,
        occurredAt: { gte: since },
      },
      include: {
        company: true,
      },
      orderBy: { occurredAt: "desc" },
      take: 200,
    });

    return res.json({ success: true, data: { items: rows, total: rows.length } });
  } catch (error) {
    return res.status(500).json({
      success: false,
      error: {
        message: error instanceof Error ? error.message : "Failed to load events",
        code: "RISK_EVENT_LIST_FAILED",
      },
    });
  }
};

export const generateReport = async (req: Request, res: Response) => {
  try {
    const tenantId = await resolveTenantId(req);
    const monitoredCompanyId = String(req.body?.monitoredCompanyId ?? "").trim();
    const reportType = String(req.body?.reportType ?? "summary").trim();

    if (!monitoredCompanyId) {
      return res.status(400).json({
        success: false,
        error: {
          message: "monitoredCompanyId is required",
          code: "VALIDATION_ERROR",
        },
      });
    }

    const created = await prisma.monitoringReport.create({
      data: {
        tenantId,
        monitoredCompanyId,
        reportType,
        status: "queued",
      },
    });

    return res.status(201).json({
      success: true,
      data: {
        reportId: created.id,
        status: created.status,
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      error: {
        message: error instanceof Error ? error.message : "Failed to queue report",
        code: "REPORT_CREATE_FAILED",
      },
    });
  }
};
