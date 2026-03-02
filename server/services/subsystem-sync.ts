import { Prisma } from "@prisma/client";
import prisma from "../db/prisma";
import { log } from "../observability/logger";
import { OpportunityScoreEngine } from "./opportunity-score";

type SyncTrigger = "bootstrap" | "scheduled" | "manual";

type SyncSummary = {
  tenantId: string;
  industryHotspots: number;
  techTracks: number;
  capitalFlowEvents: number;
  graphNodes: number;
  graphEdges: number;
  companyScores: number;
  monitoredCompanies: number;
  riskEvents: number;
  investmentProjects: number;
  durationMs: number;
};

const DEFAULT_TICK_MS = Number.parseInt(
  process.env.SUBSYSTEM_SYNC_TICK_MS ?? "300000",
  10,
);
const MIN_TICK_MS = 60_000;
const EFFECTIVE_TICK_MS =
  Number.isFinite(DEFAULT_TICK_MS) && DEFAULT_TICK_MS >= MIN_TICK_MS
    ? DEFAULT_TICK_MS
    : 300_000;

let syncTimer: NodeJS.Timeout | null = null;
let syncInProgress = false;

const classifyHotspotType = (title: string): string => {
  const text = title.toLowerCase();
  if (
    text.includes("政策") ||
    text.includes("审批") ||
    text.includes("医保") ||
    text.includes("监管")
  ) {
    return "政策热点";
  }
  if (
    text.includes("融资") ||
    text.includes("并购") ||
    text.includes("交易") ||
    text.includes("市场")
  ) {
    return "市场热点";
  }
  if (
    text.includes("临床") ||
    text.includes("技术") ||
    text.includes("靶点") ||
    text.includes("平台")
  ) {
    return "技术热点";
  }
  return "产业热点";
};

const normalizeTrend = (value: string | null | undefined): string => {
  if (!value) return "平稳";
  const text = value.toLowerCase();
  if (text.includes("rise") || text.includes("up") || text.includes("上")) {
    return "上升";
  }
  if (text.includes("declin") || text.includes("down") || text.includes("降")) {
    return "下降";
  }
  return "平稳";
};

const uniqueBy = <T, K>(rows: T[], key: (item: T) => K): T[] => {
  const seen = new Set<K>();
  const out: T[] = [];
  for (const row of rows) {
    const marker = key(row);
    if (seen.has(marker)) continue;
    seen.add(marker);
    out.push(row);
  }
  return out;
};

const sanitizeKeyword = (value: string) =>
  value
    .trim()
    .toLowerCase()
    .replace(/[\u0000-\u001f]/g, "")
    .replace(/[^\p{L}\p{N}\u4e00-\u9fff]+/gu, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);

const parseCriteria = (criteria: Prisma.JsonValue): Record<string, unknown> => {
  if (!criteria || typeof criteria !== "object" || Array.isArray(criteria)) {
    return {};
  }
  return criteria as Record<string, unknown>;
};

const asStringArray = (value: unknown): string[] =>
  Array.isArray(value)
    ? value.filter((item): item is string => typeof item === "string")
    : [];

const getRecentDateKey = () => {
  const now = new Date();
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, "0");
  const d = String(now.getUTCDate()).padStart(2, "0");
  return `${y}${m}${d}`;
};

async function syncIndustryStatus(tenantId: string) {
  const completedTasks = await prisma.dataCollectionTask.findMany({
    where: { tenantId, status: "completed" },
    include: {
      dataSource: { select: { id: true, type: true, name: true } },
    },
    orderBy: { updatedAt: "desc" },
    take: 30,
  });

  const legacyHotspots = await prisma.hotspot.findMany({
    where: { tenantId, status: "active" },
    orderBy: [{ trendScore: "desc" }, { updatedAt: "desc" }],
    take: 20,
  });

  const articles = await prisma.article.findMany({
    where: { tenantId },
    orderBy: { createdAt: "desc" },
    take: 40,
    select: { id: true, title: true, summary: true, createdAt: true },
  });

  const hotspotCandidates: Array<{
    id: string;
    title: string;
    type: string;
    score: number;
    trend: string;
    eventDate: Date;
    summary: string;
    details: Record<string, unknown>;
  }> = [];

  for (const task of completedTasks) {
    const processed = task.processedItems || 0;
    const failed = task.failedItems || 0;
    const score = Math.max(40, Math.min(95, 55 + processed * 0.6 - failed * 0.8));
    hotspotCandidates.push({
      id: `sync-task-hotspot-${task.id}`,
      title: `采集任务更新：${task.name}`,
      type: classifyHotspotType(task.dataSource?.type ?? "任务"),
      score: Number(score.toFixed(2)),
      trend: task.progress >= 80 ? "上升" : "平稳",
      eventDate: task.updatedAt,
      summary: `来源 ${task.dataSource?.name ?? "未知数据源"}，处理 ${processed} 条，失败 ${failed} 条`,
      details: {
        source: "data_collection_task",
        taskId: task.id,
        dataSourceId: task.dataSourceId,
        dataSourceType: task.dataSource?.type ?? null,
      },
    });
  }

  for (const item of legacyHotspots) {
    const score = item.trendScore ?? Math.min(95, 45 + item.sourceCount * 2.5);
    hotspotCandidates.push({
      id: `sync-legacy-hotspot-${item.id}`,
      title: item.title,
      type: classifyHotspotType(item.title),
      score: Number(score.toFixed(2)),
      trend: normalizeTrend(item.status),
      eventDate: item.lastSeenAt ?? item.updatedAt,
      summary: item.summary ?? "由既有热点识别模块同步",
      details: {
        source: "legacy_hotspot",
        legacyHotspotId: item.id,
        clusterId: item.clusterId,
      },
    });
  }

  if (hotspotCandidates.length === 0) {
    for (const article of articles.slice(0, 12)) {
      hotspotCandidates.push({
        id: `sync-article-hotspot-${article.id}`,
        title: article.title,
        type: classifyHotspotType(article.title),
        score: 58,
        trend: "平稳",
        eventDate: article.createdAt,
        summary: article.summary ?? "由文章标题自动聚合的基础热点",
        details: {
          source: "article_fallback",
          articleId: article.id,
        },
      });
    }
  }

  const distinctHotspots = uniqueBy(hotspotCandidates, (item) => item.id).slice(
    0,
    30,
  );

  for (const hotspot of distinctHotspots) {
    await prisma.industryHotspot.upsert({
      where: { id: hotspot.id },
      update: {
        tenantId,
        title: hotspot.title,
        type: hotspot.type,
        score: hotspot.score,
        trend: hotspot.trend,
        eventDate: hotspot.eventDate,
        summary: hotspot.summary,
        details: hotspot.details as Prisma.InputJsonValue,
      },
      create: {
        id: hotspot.id,
        tenantId,
        title: hotspot.title,
        type: hotspot.type,
        score: hotspot.score,
        trend: hotspot.trend,
        eventDate: hotspot.eventDate,
        summary: hotspot.summary,
        details: hotspot.details as Prisma.InputJsonValue,
      },
    });
  }

  const drugs = await prisma.drug.findMany({
    where: { tenantId },
    select: { id: true, drugType: true, targets: true, indications: true },
    take: 300,
  });

  const sourceTypeCounter = new Map<string, number>();
  for (const task of completedTasks) {
    const key = task.dataSource?.type?.trim() || "unknown";
    sourceTypeCounter.set(key, (sourceTypeCounter.get(key) ?? 0) + 1);
  }

  const trackCounter = new Map<string, number>();
  for (const drug of drugs) {
    const target = drug.targets[0]?.trim() || drug.drugType || "综合赛道";
    const key = target.slice(0, 64);
    trackCounter.set(key, (trackCounter.get(key) ?? 0) + 1);
  }

  for (const [sourceType, count] of sourceTypeCounter.entries()) {
    trackCounter.set(`数据采集/${sourceType}`, (trackCounter.get(`数据采集/${sourceType}`) ?? 0) + count);
  }

  const tracks = Array.from(trackCounter.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 15);

  for (const [name, count] of tracks) {
    const popularity = Number(Math.min(95, 52 + count * 7).toFixed(2));
    const stage =
      count >= 8 ? "成熟期" : count >= 4 ? "成长期" : "萌芽期";

    await prisma.techTrack.upsert({
      where: { tenantId_name: { tenantId, name } },
      update: {
        popularity,
        stage,
        description: "由采集任务与药物管线数据自动映射生成",
        metadata: {
          source: "subsystem_sync",
          count,
        },
      },
      create: {
        id: `sync-track-${sanitizeKeyword(name) || "track"}`,
        tenantId,
        name,
        popularity,
        stage,
        description: "由采集任务与药物管线数据自动映射生成",
        metadata: {
          source: "subsystem_sync",
          count,
        },
      },
    });
  }

  const transactions = await prisma.transaction.findMany({
    where: {
      tenantId,
      amount: { not: null },
      OR: [{ buyerId: { not: null } }, { sellerId: { not: null } }],
    },
    orderBy: { announcedDate: "desc" },
    take: 120,
  });

  for (const tx of transactions) {
    const companyId = tx.buyerId ?? tx.sellerId;
    if (!companyId || tx.amount == null) continue;

    await prisma.capitalFlowEvent.upsert({
      where: { id: `sync-capital-${tx.id}` },
      update: {
        tenantId,
        eventName: tx.description || `${tx.transactionType} 交易`,
        investor: tx.buyerId ? "交易买方" : "外部投资方",
        companyId,
        amount: tx.amount,
        currency: tx.currency || "USD",
        round: tx.transactionType,
        eventDate: tx.announcedDate,
        metadata: {
          source: "transaction",
          transactionId: tx.id,
        },
      },
      create: {
        id: `sync-capital-${tx.id}`,
        tenantId,
        eventName: tx.description || `${tx.transactionType} 交易`,
        investor: tx.buyerId ? "交易买方" : "外部投资方",
        companyId,
        amount: tx.amount,
        currency: tx.currency || "USD",
        round: tx.transactionType,
        eventDate: tx.announcedDate,
        metadata: {
          source: "transaction",
          transactionId: tx.id,
        },
      },
    });
  }

  return {
    hotspots: distinctHotspots.length,
    tracks: tracks.length,
    capitalEvents: transactions.length,
  };
}

async function syncIndustryGraph(tenantId: string) {
  const companies = await prisma.company.findMany({
    where: { tenantId },
    select: {
      id: true,
      name: true,
      industry: true,
      region: true,
      stockCode: true,
    },
    take: 120,
  });

  const drugs = await prisma.drug.findMany({
    where: { tenantId },
    select: {
      id: true,
      standardName: true,
      drugType: true,
      companyId: true,
      targets: true,
    },
    take: 200,
  });

  const trials = await prisma.clinicalTrial.findMany({
    where: { tenantId },
    select: {
      id: true,
      indication: true,
      phase: true,
      status: true,
      sponsorId: true,
      drugId: true,
    },
    take: 200,
  });

  const nodeIdByCompanyId = new Map<string, string>();
  const nodeIdByDrugId = new Map<string, string>();
  const nodeIdByTrialId = new Map<string, string>();
  let nodeCount = 0;
  let edgeCount = 0;

  for (const company of companies) {
    const node = await prisma.graphNode.upsert({
      where: {
        tenantId_type_name: {
          tenantId,
          type: "Company",
          name: company.name,
        },
      },
      update: {
        properties: {
          companyId: company.id,
          industry: company.industry,
          region: company.region,
          stockCode: company.stockCode,
          source: "subsystem_sync",
        },
      },
      create: {
        id: `sync-graph-company-${company.id}`,
        tenantId,
        type: "Company",
        name: company.name,
        properties: {
          companyId: company.id,
          industry: company.industry,
          region: company.region,
          stockCode: company.stockCode,
          source: "subsystem_sync",
        },
      },
    });
    nodeIdByCompanyId.set(company.id, node.id);
    nodeCount += 1;
  }

  for (const drug of drugs) {
    const node = await prisma.graphNode.upsert({
      where: {
        tenantId_type_name: {
          tenantId,
          type: "Drug",
          name: drug.standardName,
        },
      },
      update: {
        properties: {
          drugId: drug.id,
          drugType: drug.drugType,
          targets: drug.targets,
          source: "subsystem_sync",
        },
      },
      create: {
        id: `sync-graph-drug-${drug.id}`,
        tenantId,
        type: "Drug",
        name: drug.standardName,
        properties: {
          drugId: drug.id,
          drugType: drug.drugType,
          targets: drug.targets,
          source: "subsystem_sync",
        },
      },
    });
    nodeIdByDrugId.set(drug.id, node.id);
    nodeCount += 1;

    const companyNodeId = nodeIdByCompanyId.get(drug.companyId);
    if (companyNodeId) {
      await prisma.graphEdge.upsert({
        where: {
          tenantId_sourceId_targetId_type: {
            tenantId,
            sourceId: companyNodeId,
            targetId: node.id,
            type: "Develops",
          },
        },
        update: {
          properties: {
            source: "subsystem_sync",
          },
        },
        create: {
          id: `sync-edge-develops-${drug.id}`,
          tenantId,
          sourceId: companyNodeId,
          targetId: node.id,
          type: "Develops",
          properties: {
            source: "subsystem_sync",
          },
        },
      });
      edgeCount += 1;
    }
  }

  for (const trial of trials) {
    const trialName = `${trial.phase} | ${trial.indication} | ${trial.id.slice(0, 8)}`;
    const node = await prisma.graphNode.upsert({
      where: {
        tenantId_type_name: {
          tenantId,
          type: "ClinicalTrial",
          name: trialName,
        },
      },
      update: {
        properties: {
          trialId: trial.id,
          phase: trial.phase,
          status: trial.status,
          indication: trial.indication,
          source: "subsystem_sync",
        },
      },
      create: {
        id: `sync-graph-trial-${trial.id}`,
        tenantId,
        type: "ClinicalTrial",
        name: trialName,
        properties: {
          trialId: trial.id,
          phase: trial.phase,
          status: trial.status,
          indication: trial.indication,
          source: "subsystem_sync",
        },
      },
    });
    nodeIdByTrialId.set(trial.id, node.id);
    nodeCount += 1;

    const sponsorNodeId = nodeIdByCompanyId.get(trial.sponsorId);
    const drugNodeId = nodeIdByDrugId.get(trial.drugId);

    if (sponsorNodeId) {
      await prisma.graphEdge.upsert({
        where: {
          tenantId_sourceId_targetId_type: {
            tenantId,
            sourceId: sponsorNodeId,
            targetId: node.id,
            type: "Sponsors",
          },
        },
        update: { properties: { source: "subsystem_sync" } },
        create: {
          id: `sync-edge-sponsors-${trial.id}`,
          tenantId,
          sourceId: sponsorNodeId,
          targetId: node.id,
          type: "Sponsors",
          properties: { source: "subsystem_sync" },
        },
      });
      edgeCount += 1;
    }

    if (drugNodeId) {
      await prisma.graphEdge.upsert({
        where: {
          tenantId_sourceId_targetId_type: {
            tenantId,
            sourceId: drugNodeId,
            targetId: node.id,
            type: "EvaluatedIn",
          },
        },
        update: { properties: { source: "subsystem_sync" } },
        create: {
          id: `sync-edge-trial-${trial.id}`,
          tenantId,
          sourceId: drugNodeId,
          targetId: node.id,
          type: "EvaluatedIn",
          properties: { source: "subsystem_sync" },
        },
      });
      edgeCount += 1;
    }
  }

  const transactions = await prisma.transaction.findMany({
    where: { tenantId, buyerId: { not: null }, sellerId: { not: null } },
    select: {
      id: true,
      buyerId: true,
      sellerId: true,
      amount: true,
      currency: true,
      announcedDate: true,
      transactionType: true,
    },
    take: 120,
  });

  for (const tx of transactions) {
    if (!tx.buyerId || !tx.sellerId) continue;
    const buyerNodeId = nodeIdByCompanyId.get(tx.buyerId);
    const sellerNodeId = nodeIdByCompanyId.get(tx.sellerId);
    if (!buyerNodeId || !sellerNodeId) continue;

    await prisma.graphEdge.upsert({
      where: {
        tenantId_sourceId_targetId_type: {
          tenantId,
          sourceId: buyerNodeId,
          targetId: sellerNodeId,
          type: "InvestsIn",
        },
      },
      update: {
        properties: {
          transactionId: tx.id,
          amount: tx.amount,
          currency: tx.currency,
          announcedDate: tx.announcedDate.toISOString(),
          transactionType: tx.transactionType,
          source: "subsystem_sync",
        },
      },
      create: {
        id: `sync-edge-invest-${tx.id}`,
        tenantId,
        sourceId: buyerNodeId,
        targetId: sellerNodeId,
        type: "InvestsIn",
        properties: {
          transactionId: tx.id,
          amount: tx.amount,
          currency: tx.currency,
          announcedDate: tx.announcedDate.toISOString(),
          transactionType: tx.transactionType,
          source: "subsystem_sync",
        },
      },
    });
    edgeCount += 1;
  }

  return { nodeCount, edgeCount };
}

async function syncCompanyScores(tenantId: string) {
  const companies = await prisma.company.findMany({
    where: { tenantId },
    select: { id: true },
    take: 200,
  });
  if (companies.length === 0) return 0;

  const rule = await prisma.companyScoringRule.upsert({
    where: {
      tenantId_name_version: {
        tenantId,
        name: "AUTO-SYNC-RULE",
        version: 1,
      },
    },
    update: {
      isActive: true,
      description: "定时任务自动重算评分规则",
      config: {
        source: "OpportunityScoreEngine",
      },
    },
    create: {
      id: `sync-score-rule-${tenantId}`,
      tenantId,
      name: "AUTO-SYNC-RULE",
      version: 1,
      isActive: true,
      description: "定时任务自动重算评分规则",
      config: {
        source: "OpportunityScoreEngine",
      },
    },
  });

  const engine = new OpportunityScoreEngine(tenantId);
  const scoreResult = await engine.calculateBatchScores(
    companies.map((company) => company.id),
  );

  for (const score of scoreResult.scores) {
    await prisma.companyScore.upsert({
      where: { id: `auto-score-${score.companyId}` },
      update: {
        tenantId,
        companyId: score.companyId,
        ruleId: rule.id,
        totalScore: score.totalScore,
        dimensionScores: score.dimensions as unknown as Prisma.InputJsonValue,
        rank: score.rank ?? null,
        percentile: score.percentile ?? null,
        generatedAt: new Date(),
      },
      create: {
        id: `auto-score-${score.companyId}`,
        tenantId,
        companyId: score.companyId,
        ruleId: rule.id,
        totalScore: score.totalScore,
        dimensionScores: score.dimensions as unknown as Prisma.InputJsonValue,
        rank: score.rank ?? null,
        percentile: score.percentile ?? null,
      },
    });
  }

  return scoreResult.scores.length;
}

async function syncOperationMonitoring(tenantId: string) {
  const topScoredCompanies = await prisma.companyScore.findMany({
    where: { tenantId },
    orderBy: [{ generatedAt: "desc" }, { totalScore: "desc" }],
    include: {
      company: {
        select: {
          id: true,
          name: true,
        },
      },
    },
    take: 6,
  });

  const monitoredCompanies = [];
  for (const row of topScoredCompanies) {
    const monitored = await prisma.monitoredCompany.upsert({
      where: { companyId: row.company.id },
      update: {
        tenantId,
        status: "active",
        config: {
          source: "subsystem_sync",
          autoManaged: true,
        },
      },
      create: {
        id: `auto-monitor-${row.company.id}`,
        tenantId,
        companyId: row.company.id,
        status: "active",
        config: {
          source: "subsystem_sync",
          autoManaged: true,
        },
      },
    });
    monitoredCompanies.push({ monitored, score: row.totalScore, companyName: row.company.name });
  }

  const defaultRules = [
    {
      id: `auto-alert-rule-medium-${tenantId}`,
      name: "评分回落预警",
      severity: "medium",
      conditions: { metric: "totalScore", operator: "<", threshold: 72 },
    },
    {
      id: `auto-alert-rule-high-${tenantId}`,
      name: "高风险评分预警",
      severity: "high",
      conditions: { metric: "totalScore", operator: "<", threshold: 65 },
    },
  ] as const;

  const ruleIds = new Map<string, string>();
  for (const rule of defaultRules) {
    const saved = await prisma.alertRule.upsert({
      where: { id: rule.id },
      update: {
        tenantId,
        name: rule.name,
        severity: rule.severity,
        isActive: true,
        conditions: rule.conditions,
      },
      create: {
        id: rule.id,
        tenantId,
        name: rule.name,
        severity: rule.severity,
        isActive: true,
        conditions: rule.conditions,
      },
    });
    ruleIds.set(rule.severity, saved.id);
  }

  const dateKey = getRecentDateKey();
  let createdEvents = 0;
  for (const item of monitoredCompanies) {
    const severity = item.score < 65 ? "high" : item.score < 75 ? "medium" : "low";
    const eventId = `auto-risk-${item.monitored.companyId}-${dateKey}`;
    const riskEvent = await prisma.riskEvent.upsert({
      where: { id: eventId },
      update: {
        tenantId,
        monitoredCompanyId: item.monitored.id,
        companyId: item.monitored.companyId,
        type: "score_watch",
        title: `${item.companyName} 风险评分监测`,
        severity,
        description: `自动任务检测到企业评分为 ${item.score.toFixed(2)}。`,
        occurredAt: new Date(),
        metadata: { source: "subsystem_sync", score: item.score },
      },
      create: {
        id: eventId,
        tenantId,
        monitoredCompanyId: item.monitored.id,
        companyId: item.monitored.companyId,
        type: "score_watch",
        title: `${item.companyName} 风险评分监测`,
        severity,
        description: `自动任务检测到企业评分为 ${item.score.toFixed(2)}。`,
        occurredAt: new Date(),
        metadata: { source: "subsystem_sync", score: item.score },
      },
    });
    createdEvents += riskEvent.id ? 1 : 0;

    const ruleId = ruleIds.get(severity === "high" ? "high" : "medium");
    if (!ruleId) continue;

    await prisma.alert.upsert({
      where: { id: `auto-alert-${item.monitored.companyId}-${dateKey}` },
      update: {
        tenantId,
        monitoredCompanyId: item.monitored.id,
        ruleId,
        status: "open",
        triggeredAt: new Date(),
        payload: {
          source: "subsystem_sync",
          riskEventId: riskEvent.id,
          score: item.score,
        },
      },
      create: {
        id: `auto-alert-${item.monitored.companyId}-${dateKey}`,
        tenantId,
        monitoredCompanyId: item.monitored.id,
        ruleId,
        status: "open",
        triggeredAt: new Date(),
        payload: {
          source: "subsystem_sync",
          riskEventId: riskEvent.id,
          score: item.score,
        },
      },
    });
  }

  return {
    monitoredCompanies: monitoredCompanies.length,
    events: createdEvents,
  };
}

const screeningScore = (
  company: {
    industry: string | null;
    region: string | null;
    businessScope: string | null;
  },
  criteria: Record<string, unknown>,
  companyScore: number | null,
) => {
  let score = 45;
  const industries = asStringArray(criteria.industries);
  const regions = asStringArray(criteria.regions);
  const keywords = asStringArray(criteria.keywords);

  if (
    industries.length > 0 &&
    company.industry &&
    industries.includes(company.industry)
  ) {
    score += 25;
  }
  if (regions.length > 0 && company.region && regions.includes(company.region)) {
    score += 15;
  }
  if (keywords.length > 0 && company.businessScope) {
    const text = company.businessScope.toLowerCase();
    if (keywords.some((k) => text.includes(k.toLowerCase()))) {
      score += 10;
    }
  }
  if (companyScore != null) {
    score += Math.min(20, companyScore * 0.2);
  }

  return Math.max(0, Math.min(100, Number(score.toFixed(2))));
};

async function syncInvestmentAttraction(tenantId: string) {
  const existingProfiles = await prisma.investmentProfile.findMany({
    where: { tenantId },
    orderBy: { updatedAt: "desc" },
    take: 20,
  });

  let profiles = existingProfiles;
  if (profiles.length === 0) {
    const created = await prisma.investmentProfile.create({
      data: {
        id: `auto-profile-${tenantId}`,
        tenantId,
        name: "自动招商画像",
        criteria: {
          industries: ["Biotechnology", "Pharmaceuticals"],
          regions: ["CN", "US"],
          keywords: ["肿瘤", "抗体", "免疫", "创新药"],
        },
        weights: {
          industryMatch: 0.4,
          regionMatch: 0.25,
          keywordMatch: 0.15,
          companyScore: 0.2,
        },
        createdBy: "system-auto",
      },
    });
    profiles = [created];
  }

  const companies = await prisma.company.findMany({
    where: { tenantId },
    select: {
      id: true,
      name: true,
      industry: true,
      region: true,
      businessScope: true,
    },
    take: 300,
  });

  const scoreRows = await prisma.companyScore.findMany({
    where: { tenantId },
    orderBy: { generatedAt: "desc" },
    select: {
      companyId: true,
      totalScore: true,
    },
    take: 500,
  });
  const scoreMap = new Map<string, number>();
  for (const row of scoreRows) {
    if (!scoreMap.has(row.companyId)) {
      scoreMap.set(row.companyId, row.totalScore);
    }
  }

  let createdOrUpdated = 0;
  for (const profile of profiles) {
    const criteria = parseCriteria(profile.criteria);
    const ranked = companies
      .map((company) => ({
        company,
        score: screeningScore(company, criteria, scoreMap.get(company.id) ?? null),
      }))
      .sort((a, b) => b.score - a.score)
      .slice(0, 8);

    for (const item of ranked) {
      const status =
        item.score >= 85
          ? "negotiating"
          : item.score >= 75
            ? "contacting"
            : "potential";
      await prisma.investmentProject.upsert({
        where: { id: `auto-project-${profile.id}-${item.company.id}` },
        update: {
          tenantId,
          name: `${item.company.name} 自动筛选项目`,
          companyId: item.company.id,
          profileId: profile.id,
          status,
          managerId: "system-auto",
          notes: {
            source: "subsystem_sync",
            screeningScore: item.score,
            screenedAt: new Date().toISOString(),
          },
        },
        create: {
          id: `auto-project-${profile.id}-${item.company.id}`,
          tenantId,
          name: `${item.company.name} 自动筛选项目`,
          companyId: item.company.id,
          profileId: profile.id,
          status,
          managerId: "system-auto",
          notes: {
            source: "subsystem_sync",
            screeningScore: item.score,
            screenedAt: new Date().toISOString(),
          },
        },
      });
      createdOrUpdated += 1;
    }
  }

  return createdOrUpdated;
}

export async function runSubsystemSyncForTenant(
  tenantId: string,
  trigger: SyncTrigger,
): Promise<SyncSummary> {
  const startedAt = Date.now();

  const [industry, graph, scoreCount, monitoring, investmentProjects] =
    await Promise.all([
      syncIndustryStatus(tenantId),
      syncIndustryGraph(tenantId),
      syncCompanyScores(tenantId),
      syncOperationMonitoring(tenantId),
      syncInvestmentAttraction(tenantId),
    ]);

  const summary: SyncSummary = {
    tenantId,
    industryHotspots: industry.hotspots,
    techTracks: industry.tracks,
    capitalFlowEvents: industry.capitalEvents,
    graphNodes: graph.nodeCount,
    graphEdges: graph.edgeCount,
    companyScores: scoreCount,
    monitoredCompanies: monitoring.monitoredCompanies,
    riskEvents: monitoring.events,
    investmentProjects,
    durationMs: Date.now() - startedAt,
  };

  log.info("subsystem_sync_tenant_completed", {
    trigger,
    ...summary,
  });

  return summary;
}

export async function runSubsystemSyncForAllTenants(trigger: SyncTrigger) {
  const tenants = await prisma.tenant.findMany({
    where: { status: "active" },
    select: { id: true },
  });

  const summaries: SyncSummary[] = [];
  for (const tenant of tenants) {
    try {
      const summary = await runSubsystemSyncForTenant(tenant.id, trigger);
      summaries.push(summary);
    } catch (error) {
      log.error("subsystem_sync_tenant_failed", {
        trigger,
        tenantId: tenant.id,
        reason: error instanceof Error ? error.message : String(error),
      });
    }
  }

  return summaries;
}

export const bootstrapSubsystemSyncScheduler = async () => {
  if (syncTimer) return;

  await runSubsystemSyncForAllTenants("bootstrap");

  syncTimer = setInterval(() => {
    if (syncInProgress) {
      log.warn("subsystem_sync_skipped_due_to_inflight");
      return;
    }

    syncInProgress = true;
    runSubsystemSyncForAllTenants("scheduled")
      .catch((error) => {
        log.error("subsystem_sync_scheduled_failed", {
          reason: error instanceof Error ? error.message : String(error),
        });
      })
      .finally(() => {
        syncInProgress = false;
      });
  }, EFFECTIVE_TICK_MS);

  log.info("subsystem_sync_scheduler_started", {
    tickMs: EFFECTIVE_TICK_MS,
  });
};
