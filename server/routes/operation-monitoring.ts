import { Response, Router } from "express";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import prisma from "../db/prisma";
import { getAuthContext } from "../auth";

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
  res.status(status).json({ success: false, error: { message, code, details } });

const MonitoringCompanyCreateSchema = z.object({
  companyId: z.string().uuid(),
  status: z.enum(["active", "paused", "archived"]).optional(),
  config: z.record(z.string(), z.unknown()).optional(),
});

const AlertRuleCreateSchema = z.object({
  name: z.string().min(1).max(128),
  severity: z.enum(["low", "medium", "high"]).optional(),
  conditions: z.record(z.string(), z.unknown()).default({}),
});

const AlertRuleUpdateSchema = AlertRuleCreateSchema.partial().extend({
  isActive: z.boolean().optional(),
});

const EventQuerySchema = z.object({
  severity: z.enum(["low", "medium", "high"]).optional(),
  companyId: z.string().uuid().optional(),
  days: z.coerce.number().int().min(1).max(365).default(30),
});

const ReportQuerySchema = z.object({
  monitoredCompanyId: z.string().uuid().optional(),
  companyId: z.string().uuid().optional(),
  status: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(200).default(50),
});

const ReportCreateSchema = z.object({
  monitoredCompanyId: z.string().uuid(),
  reportType: z.string().min(1).max(64).optional(),
});

router.get("/overview", async (req, res) => {
  const auth = getAuthContext(req);
  try {
    const [companyCount, activeAlerts, eventDistribution] = await Promise.all([
      prisma.monitoredCompany.count({
        where: { tenantId: auth.tenantId },
      }),
      prisma.alert.count({
        where: {
          tenantId: auth.tenantId,
          status: "open",
        },
      }),
      prisma.riskEvent.groupBy({
        by: ["severity"],
        where: {
          tenantId: auth.tenantId,
        },
        _count: { _all: true },
      }),
    ]);

    return sendSuccess(res, {
      monitoredCompanies: companyCount,
      activeAlerts,
      riskDistribution: eventDistribution.map((item) => ({
        severity: item.severity,
        count: item._count._all,
      })),
      generatedAt: new Date().toISOString(),
    });
  } catch (error) {
    return sendError(
      res,
      500,
      "获取监测总览失败",
      "MONITORING_OVERVIEW_FAILED",
      error instanceof Error ? error.message : String(error),
    );
  }
});

router.get("/companies", async (req, res) => {
  const auth = getAuthContext(req);
  const search = String(req.query.search ?? "").trim();
  const status = String(req.query.status ?? "").trim();

  try {
    const rows = await prisma.monitoredCompany.findMany({
      where: {
        tenantId: auth.tenantId,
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
      take: 200,
    });

    return sendSuccess(res, {
      items: rows,
      total: rows.length,
    });
  } catch (error) {
    return sendError(
      res,
      500,
      "获取监测企业列表失败",
      "MONITORING_COMPANY_LIST_FAILED",
      error instanceof Error ? error.message : String(error),
    );
  }
});

router.post("/companies", async (req, res) => {
  const auth = getAuthContext(req);
  const parsed = MonitoringCompanyCreateSchema.safeParse(req.body);
  if (!parsed.success) {
    return sendError(
      res,
      400,
      "请求参数不合法",
      "VALIDATION_ERROR",
      parsed.error.flatten(),
    );
  }

  try {
    const company = await prisma.company.findFirst({
      where: {
        id: parsed.data.companyId,
        tenantId: auth.tenantId,
      },
      select: { id: true },
    });
    if (!company) {
      return sendError(res, 404, "企业不存在", "COMPANY_NOT_FOUND");
    }

    const row = await prisma.monitoredCompany.upsert({
      where: { companyId: parsed.data.companyId },
      update: {
        status: parsed.data.status ?? "active",
        config: (parsed.data.config ?? {}) as Prisma.InputJsonValue,
      },
      create: {
        tenantId: auth.tenantId,
        companyId: parsed.data.companyId,
        status: parsed.data.status ?? "active",
        config: (parsed.data.config ?? {}) as Prisma.InputJsonValue,
      },
      include: {
        company: true,
      },
    });

    return sendSuccess(res, row, 201);
  } catch (error) {
    return sendError(
      res,
      500,
      "创建监测企业失败",
      "MONITORING_COMPANY_CREATE_FAILED",
      error instanceof Error ? error.message : String(error),
    );
  }
});

router.delete("/companies/:id", async (req, res) => {
  const auth = getAuthContext(req);

  try {
    const result = await prisma.monitoredCompany.deleteMany({
      where: {
        id: req.params.id,
        tenantId: auth.tenantId,
      },
    });
    return sendSuccess(res, { removed: result.count > 0 });
  } catch (error) {
    return sendError(
      res,
      500,
      "移除监测企业失败",
      "MONITORING_COMPANY_DELETE_FAILED",
      error instanceof Error ? error.message : String(error),
    );
  }
});

router.get("/alerts", async (req, res) => {
  const auth = getAuthContext(req);

  try {
    const rows = await prisma.alertRule.findMany({
      where: { tenantId: auth.tenantId },
      orderBy: { updatedAt: "desc" },
    });
    return sendSuccess(res, { items: rows, total: rows.length });
  } catch (error) {
    return sendError(
      res,
      500,
      "获取预警规则失败",
      "ALERT_RULE_LIST_FAILED",
      error instanceof Error ? error.message : String(error),
    );
  }
});

router.post("/alerts", async (req, res) => {
  const auth = getAuthContext(req);
  const parsed = AlertRuleCreateSchema.safeParse(req.body);
  if (!parsed.success) {
    return sendError(
      res,
      400,
      "请求参数不合法",
      "VALIDATION_ERROR",
      parsed.error.flatten(),
    );
  }

  try {
    const row = await prisma.alertRule.create({
      data: {
        tenantId: auth.tenantId,
        name: parsed.data.name,
        severity: parsed.data.severity ?? "medium",
        conditions: parsed.data.conditions as Prisma.InputJsonValue,
      },
    });
    return sendSuccess(res, row, 201);
  } catch (error) {
    return sendError(
      res,
      500,
      "创建预警规则失败",
      "ALERT_RULE_CREATE_FAILED",
      error instanceof Error ? error.message : String(error),
    );
  }
});

router.patch("/alerts/:id", async (req, res) => {
  const auth = getAuthContext(req);
  const parsed = AlertRuleUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    return sendError(
      res,
      400,
      "请求参数不合法",
      "VALIDATION_ERROR",
      parsed.error.flatten(),
    );
  }

  try {
    const existing = await prisma.alertRule.findFirst({
      where: { id: req.params.id, tenantId: auth.tenantId },
      select: { id: true },
    });
    if (!existing) {
      return sendError(res, 404, "规则不存在", "NOT_FOUND");
    }

    const row = await prisma.alertRule.update({
      where: { id: req.params.id },
      data: {
        name: parsed.data.name,
        severity: parsed.data.severity,
        conditions: parsed.data.conditions as Prisma.InputJsonValue | undefined,
        isActive: parsed.data.isActive,
      },
    });
    return sendSuccess(res, row);
  } catch (error) {
    return sendError(
      res,
      500,
      "更新预警规则失败",
      "ALERT_RULE_UPDATE_FAILED",
      error instanceof Error ? error.message : String(error),
    );
  }
});

router.delete("/alerts/:id", async (req, res) => {
  const auth = getAuthContext(req);

  try {
    const result = await prisma.alertRule.deleteMany({
      where: { id: req.params.id, tenantId: auth.tenantId },
    });
    return sendSuccess(res, { removed: result.count > 0 });
  } catch (error) {
    return sendError(
      res,
      500,
      "删除预警规则失败",
      "ALERT_RULE_DELETE_FAILED",
      error instanceof Error ? error.message : String(error),
    );
  }
});

router.get("/events", async (req, res) => {
  const auth = getAuthContext(req);
  const parsed = EventQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    return sendError(
      res,
      400,
      "查询参数不合法",
      "VALIDATION_ERROR",
      parsed.error.flatten(),
    );
  }

  try {
    const since = new Date(
      Date.now() - parsed.data.days * 24 * 60 * 60 * 1000,
    );
    const rows = await prisma.riskEvent.findMany({
      where: {
        tenantId: auth.tenantId,
        severity: parsed.data.severity,
        companyId: parsed.data.companyId,
        occurredAt: { gte: since },
      },
      include: {
        company: {
          select: { id: true, name: true, industry: true, region: true },
        },
      },
      orderBy: { occurredAt: "desc" },
      take: 500,
    });

    return sendSuccess(res, {
      items: rows,
      total: rows.length,
      days: parsed.data.days,
    });
  } catch (error) {
    return sendError(
      res,
      500,
      "获取风险事件失败",
      "RISK_EVENT_LIST_FAILED",
      error instanceof Error ? error.message : String(error),
    );
  }
});

router.get("/reports", async (req, res) => {
  const auth = getAuthContext(req);
  const parsed = ReportQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    return sendError(
      res,
      400,
      "查询参数不合法",
      "VALIDATION_ERROR",
      parsed.error.flatten(),
    );
  }

  try {
    const rows = await prisma.monitoringReport.findMany({
      where: {
        tenantId: auth.tenantId,
        status: parsed.data.status?.trim() || undefined,
        monitoredCompanyId: parsed.data.monitoredCompanyId,
        monitoredCompany: parsed.data.companyId
          ? { companyId: parsed.data.companyId }
          : undefined,
      },
      include: {
        monitoredCompany: {
          include: {
            company: {
              select: { id: true, name: true, industry: true, region: true },
            },
          },
        },
      },
      orderBy: [{ createdAt: "desc" }],
      take: parsed.data.limit,
    });

    return sendSuccess(res, {
      items: rows,
      total: rows.length,
      generatedAt: new Date().toISOString(),
    });
  } catch (error) {
    return sendError(
      res,
      500,
      "获取监测报告列表失败",
      "MONITORING_REPORT_LIST_FAILED",
      error instanceof Error ? error.message : String(error),
    );
  }
});

router.post("/reports", async (req, res) => {
  const auth = getAuthContext(req);
  const parsed = ReportCreateSchema.safeParse(req.body);
  if (!parsed.success) {
    return sendError(
      res,
      400,
      "请求参数不合法",
      "VALIDATION_ERROR",
      parsed.error.flatten(),
    );
  }

  try {
    const monitored = await prisma.monitoredCompany.findFirst({
      where: {
        id: parsed.data.monitoredCompanyId,
        tenantId: auth.tenantId,
      },
      include: {
        company: {
          select: { id: true, name: true, industry: true, region: true },
        },
      },
    });
    if (!monitored) {
      return sendError(
        res,
        404,
        "监测企业不存在",
        "MONITORED_COMPANY_NOT_FOUND",
      );
    }

    const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const [events, alerts] = await Promise.all([
      prisma.riskEvent.findMany({
        where: {
          tenantId: auth.tenantId,
          monitoredCompanyId: monitored.id,
          occurredAt: { gte: since },
        },
        orderBy: { occurredAt: "desc" },
        take: 200,
      }),
      prisma.alert.findMany({
        where: {
          tenantId: auth.tenantId,
          monitoredCompanyId: monitored.id,
          status: "open",
        },
        include: {
          rule: true,
        },
        orderBy: { triggeredAt: "desc" },
        take: 200,
      }),
    ]);

    const severityCounter = { low: 0, medium: 0, high: 0 };
    for (const event of events) {
      if (event.severity === "high") severityCounter.high += 1;
      else if (event.severity === "medium") severityCounter.medium += 1;
      else severityCounter.low += 1;
    }

    const recommendations: string[] = [];
    if (severityCounter.high > 0) {
      recommendations.push("建议立即组织高风险专项复盘，并明确责任人与处置时限。");
    }
    if (alerts.length > 5) {
      recommendations.push("当前活跃预警较多，建议排查预警规则阈值并优化噪声告警。");
    }
    if (events.length === 0) {
      recommendations.push("近 30 天未发现风险事件，建议维持当前监测频次并持续观察。");
    }
    if (recommendations.length === 0) {
      recommendations.push("建议按周跟踪关键风险指标，关注事件等级变化趋势。");
    }

    const reportContent = {
      summary: {
        companyId: monitored.company.id,
        companyName: monitored.company.name,
        reportType: parsed.data.reportType ?? "summary",
        periodDays: 30,
        riskEventCount: events.length,
        highSeverityEventCount: severityCounter.high,
        openAlertCount: alerts.length,
      },
      riskBreakdown: [
        { severity: "high", count: severityCounter.high },
        { severity: "medium", count: severityCounter.medium },
        { severity: "low", count: severityCounter.low },
      ],
      latestEvents: events.slice(0, 10).map((event) => ({
        id: event.id,
        type: event.type,
        title: event.title,
        severity: event.severity,
        occurredAt: event.occurredAt.toISOString(),
      })),
      activeAlerts: alerts.slice(0, 10).map((alert) => ({
        id: alert.id,
        ruleName: alert.rule.name,
        severity: alert.rule.severity,
        triggeredAt: alert.triggeredAt.toISOString(),
      })),
      recommendations,
      generatedAt: new Date().toISOString(),
    };

    const created = await prisma.monitoringReport.create({
      data: {
        tenantId: auth.tenantId,
        monitoredCompanyId: monitored.id,
        reportType: parsed.data.reportType ?? "summary",
        status: "generated",
        generatedAt: new Date(),
        createdBy: auth.userEmail ?? auth.userId ?? "system",
        content: reportContent as Prisma.InputJsonValue,
      },
      include: {
        monitoredCompany: {
          include: {
            company: {
              select: { id: true, name: true, industry: true, region: true },
            },
          },
        },
      },
    });

    return sendSuccess(res, created, 201);
  } catch (error) {
    return sendError(
      res,
      500,
      "生成监测报告失败",
      "MONITORING_REPORT_CREATE_FAILED",
      error instanceof Error ? error.message : String(error),
    );
  }
});

export default router;
