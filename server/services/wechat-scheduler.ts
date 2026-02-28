import crypto from "node:crypto";
import prisma from "../db/prisma";
import { log } from "../observability/logger";
import { WeChatSource } from "./wechat-source";

type WeChatSourceConfig = {
  ghid: string;
  apiUrl: string;
  apiKey: string;
  timeout?: number;
};

type DailyScheduleConfig = {
  frequency: "daily";
  hourUTC: number;
  minuteUTC: number;
  enabled: boolean;
  groupIds?: string[];
  lastRunDate?: string;
};

const TICK_MS = 60_000;
let timer: NodeJS.Timeout | null = null;
let running = false;

const isoDateUTC = (d: Date) => d.toISOString().slice(0, 10);

const clamp = (value: number, min: number, max: number) =>
  Math.max(min, Math.min(max, value));

const normalizeSchedule = (
  input: Partial<DailyScheduleConfig>,
): DailyScheduleConfig => ({
  frequency: "daily",
  hourUTC: clamp(Number(input.hourUTC ?? 2), 0, 23),
  minuteUTC: clamp(Number(input.minuteUTC ?? 0), 0, 59),
  enabled: input.enabled !== false,
  lastRunDate: input.lastRunDate,
});

export const shouldRunNow = (schedule: DailyScheduleConfig, now: Date) => {
  if (!schedule.enabled) return false;
  const hour = now.getUTCHours();
  const minute = now.getUTCMinutes();
  if (hour !== schedule.hourUTC || minute !== schedule.minuteUTC) return false;
  return schedule.lastRunDate !== isoDateUTC(now);
};

export const parseSchedule = (value: unknown): DailyScheduleConfig => {
  if (!value || typeof value !== "object") return normalizeSchedule({});
  return normalizeSchedule(value as Partial<DailyScheduleConfig>);
};

const parseSourceConfig = (value: unknown): WeChatSourceConfig | null => {
  if (!value || typeof value !== "object") return null;
  const c = value as Partial<WeChatSourceConfig>;
  if (!c.ghid || !c.apiUrl || !c.apiKey) return null;
  return {
    ghid: String(c.ghid),
    apiUrl: String(c.apiUrl),
    apiKey: String(c.apiKey),
    timeout: Number(c.timeout ?? 30),
  };
};

const maskApiKey = (raw: string) => {
  if (!raw) return "";
  if (raw.length <= 8) return "***";
  return `${raw.slice(0, 4)}***${raw.slice(-4)}`;
};

const normalizeErrorMessage = (error: unknown) => {
  if (typeof error === "string") return error;
  if (error && typeof error === "object" && "message" in error) {
    return String((error as { message?: unknown }).message ?? "unknown error");
  }
  return "unknown error";
};

const upsertArticles = async (tenantId: string, articles: any[]) => {
  let saved = 0;
  for (const article of articles) {
    const contentHash = article.content
      ? crypto.createHash("sha256").update(article.content).digest("hex")
      : null;

    const existing = await prisma.article.findFirst({
      where: {
        tenantId,
        url: article.url,
      },
    });

    if (existing) {
      await prisma.article.update({
        where: { id: existing.id },
        data: {
          title: article.title,
          author: article.author,
          summary: article.summary,
          content: article.content,
          contentHash,
          wordCount: article.word_count,
          readCount: article.read_count,
          likeCount: article.like_count,
          imageCount: article.image_count,
          mpId: article.ghid,
          mpName: article.source_name,
          publishDate: article.publish_time
            ? new Date(article.publish_time)
            : null,
          updatedAt: new Date(),
        },
      });
    } else {
      await prisma.article.create({
        data: {
          tenantId,
          title: article.title,
          author: article.author,
          summary: article.summary,
          content: article.content,
          contentHash,
          wordCount: article.word_count,
          readCount: article.read_count,
          likeCount: article.like_count,
          imageCount: article.image_count,
          url: article.url,
          mpId: article.ghid,
          mpName: article.source_name,
          publishDate: article.publish_time
            ? new Date(article.publish_time)
            : null,
          sourceType: "wechat",
          status: "pending",
        },
      });
    }
    saved += 1;
  }
  return saved;
};

const runOnce = async (args: {
  tenantId: string;
  dataSourceId: string;
  scheduleTaskId?: string;
  actor?: string;
  groupIds?: string[];
}) => {
  const source = await prisma.dataSource.findFirst({
    where: { id: args.dataSourceId, tenantId: args.tenantId, status: "active" },
  });
  if (!source) {
    throw new Error("Data source not found or inactive");
  }
  const sourceConfig = parseSourceConfig(source.config);
  if (!sourceConfig) {
    throw new Error("Invalid data source config: ghid/apiUrl/apiKey required");
  }

  const runTask = await prisma.dataCollectionTask.create({
    data: {
      tenantId: args.tenantId,
      dataSourceId: source.id,
      name: `Daily WeChat crawl ${new Date().toISOString()}`,
      type: "automatic",
      config: { trigger: args.scheduleTaskId ? "schedule" : "manual" } as any,
      status: "running",
      startedAt: new Date(),
      progress: 1,
      createdBy: args.actor ?? "system",
    },
  });

  try {
    const groupIds = args.groupIds;
    let ghidsToFetch: string[] = [];

    if (groupIds && groupIds.length > 0) {
      const groups = await prisma.weChatGroup.findMany({
        where: {
          id: { in: groupIds },
          enabled: true,
        },
        select: { ghids: true },
      });
      ghidsToFetch = groups.flatMap((g) => g.ghids || []);
    }

    let totalFetched = 0;
    let totalSaved = 0;
    let lastError: string | undefined;

    if (ghidsToFetch.length > 0) {
      for (const ghid of ghidsToFetch) {
        const accountConfig = { ...sourceConfig, ghid };
        const wechatSource = new WeChatSource(source.id, `${source.name}-${ghid}`, accountConfig);
        const fetchResult = await wechatSource.fetch();
        const fetched = Array.isArray(fetchResult.data) ? fetchResult.data : [];
        const saved = fetchResult.success ? await upsertArticles(args.tenantId, fetched) : 0;
        totalFetched += fetched.length;
        totalSaved += saved;
        if (!fetchResult.success) {
          lastError = normalizeErrorMessage(fetchResult.error ?? "fetch failed");
        }
      }
    } else {
      const wechatSource = new WeChatSource(source.id, source.name, sourceConfig);
      const fetchResult = await wechatSource.fetch();
      const fetched = Array.isArray(fetchResult.data) ? fetchResult.data : [];
      const saved = fetchResult.success ? await upsertArticles(args.tenantId, fetched) : 0;
      totalFetched = fetched.length;
      totalSaved = saved;
      if (!fetchResult.success) {
        lastError = normalizeErrorMessage(fetchResult.error ?? "fetch failed");
      }
    }

    await prisma.dataCollectionTask.update({
      where: { id: runTask.id },
      data: {
        status: lastError ? "failed" : "completed",
        completedAt: new Date(),
        progress: 100,
        totalItems: totalFetched,
        processedItems: totalSaved,
        failedItems: Math.max(0, totalFetched - totalSaved),
        errorMessage: lastError ?? null,
        resultSummary: {
          success: !lastError,
          sourceId: source.id,
          fetchedCount: totalFetched,
          savedCount: totalSaved,
          groupIds: groupIds,
        } as any,
      },
    });

    await prisma.dataSource.update({
      where: { id: source.id },
      data: {
        lastSyncAt: new Date(),
        lastSyncStatus: lastError ? "failed" : "completed",
      },
    });

    return {
      runTaskId: runTask.id,
      success: !lastError,
      fetchedCount: totalFetched,
      savedCount: totalSaved,
      error: lastError,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    await prisma.dataCollectionTask.update({
      where: { id: runTask.id },
      data: {
        status: "failed",
        completedAt: new Date(),
        progress: 100,
        errorMessage: message,
      },
    });
    await prisma.dataSource.update({
      where: { id: source.id },
      data: { lastSyncAt: new Date(), lastSyncStatus: "failed" },
    });
    throw error;
  }
};

const pollSchedules = async () => {
  if (running) return;
  running = true;
  try {
    const schedules = await prisma.dataCollectionTask.findMany({
      where: {
        type: "scheduled",
        status: "active",
      },
      include: { dataSource: true },
      orderBy: { updatedAt: "asc" },
      take: 200,
    });

    const now = new Date();
    for (const scheduleTask of schedules) {
      const schedule = parseSchedule(scheduleTask.schedule);
      if (!shouldRunNow(schedule, now)) continue;
      const sourceConfig = parseSourceConfig(scheduleTask.dataSource.config);
      const groupIds = schedule.groupIds;
      if (!sourceConfig) {
        await prisma.dataCollectionTask.update({
          where: { id: scheduleTask.id },
          data: {
            status: "paused",
            errorMessage: "Invalid source config",
          },
        });
        continue;
      }

      try {
        const runResult = await runOnce({
          tenantId: scheduleTask.tenantId,
          dataSourceId: scheduleTask.dataSourceId,
          scheduleTaskId: scheduleTask.id,
          groupIds,
        });
        await prisma.dataCollectionTask.update({
          where: { id: scheduleTask.id },
          data: {
            startedAt: now,
            completedAt: new Date(),
            progress: 100,
            totalItems: runResult.fetchedCount,
            processedItems: runResult.savedCount,
            failedItems: Math.max(
              0,
              runResult.fetchedCount - runResult.savedCount,
            ),
            status: runResult.success ? "active" : "active",
            errorMessage: runResult.error ?? null,
            schedule: {
              ...schedule,
              lastRunDate: isoDateUTC(now),
            } as any,
            resultSummary: {
              runTaskId: runResult.runTaskId,
              success: runResult.success,
              fetchedCount: runResult.fetchedCount,
              savedCount: runResult.savedCount,
              executedAt: new Date().toISOString(),
            } as any,
          },
        });
      } catch (error) {
        log.warn("wechat_schedule_run_failed", {
          scheduleTaskId: scheduleTask.id,
          error: error instanceof Error ? error.message : String(error),
        });
        await prisma.dataCollectionTask.update({
          where: { id: scheduleTask.id },
          data: {
            errorMessage:
              error instanceof Error ? error.message : String(error),
            schedule: {
              ...schedule,
              lastRunDate: isoDateUTC(now),
            } as any,
          },
        });
      }
    }
  } finally {
    running = false;
  }
};

export const bootstrapWeChatDailyScheduler = async () => {
  if (timer) return;
  timer = setInterval(() => {
    pollSchedules().catch((error) => {
      log.error("wechat_scheduler_poll_failed", {
        error: error instanceof Error ? error.message : String(error),
      });
    });
  }, TICK_MS);
  await pollSchedules();
  log.info("wechat_scheduler_started", { tickMs: TICK_MS });
};

export const stopWeChatDailyScheduler = () => {
  if (!timer) return;
  clearInterval(timer);
  timer = null;
  log.info("wechat_scheduler_stopped");
};

export const configureDailySchedule = async (args: {
  tenantId: string;
  name: string;
  ghid: string;
  apiUrl: string;
  apiKey: string;
  hourUTC: number;
  minuteUTC: number;
  enabled: boolean;
  groupIds?: string[];
  actor?: string;
  existingDataSourceId?: string;
}) => {
  const source =
    args.existingDataSourceId != null
      ? await prisma.dataSource.findFirst({
          where: { id: args.existingDataSourceId, tenantId: args.tenantId },
        })
      : null;

  const dataSource = source
    ? await prisma.dataSource.update({
        where: { id: source.id },
        data: {
          name: args.name,
          type: "wechat",
          status: "active",
          config: {
            ghid: args.ghid,
            apiUrl: args.apiUrl,
            apiKey: args.apiKey,
            timeout: 30,
          } as any,
          updatedAt: new Date(),
        },
      })
    : await prisma.dataSource.create({
        data: {
          tenantId: args.tenantId,
          name: args.name,
          type: "wechat",
          status: "active",
          config: {
            ghid: args.ghid,
            apiUrl: args.apiUrl,
            apiKey: args.apiKey,
            timeout: 30,
          } as any,
          createdBy: args.actor,
        },
      });

  const existingSchedule = await prisma.dataCollectionTask.findFirst({
    where: {
      tenantId: args.tenantId,
      dataSourceId: dataSource.id,
      type: "scheduled",
    },
    orderBy: { createdAt: "desc" },
  });

  const schedule = normalizeSchedule({
    hourUTC: args.hourUTC,
    minuteUTC: args.minuteUTC,
    enabled: args.enabled,
    groupIds: args.groupIds,
    lastRunDate:
      existingSchedule?.schedule &&
      typeof existingSchedule.schedule === "object"
        ? (existingSchedule.schedule as any)?.lastRunDate
        : undefined,
  });

  const scheduleTask = existingSchedule
    ? await prisma.dataCollectionTask.update({
        where: { id: existingSchedule.id },
        data: {
          name: `${args.name} daily schedule`,
          status: "active",
          type: "scheduled",
          schedule: schedule as any,
          config: { mode: "daily" } as any,
          createdBy: args.actor ?? existingSchedule.createdBy ?? "system",
          errorMessage: null,
        },
      })
    : await prisma.dataCollectionTask.create({
        data: {
          tenantId: args.tenantId,
          dataSourceId: dataSource.id,
          name: `${args.name} daily schedule`,
          type: "scheduled",
          config: { mode: "daily" } as any,
          schedule: schedule as any,
          status: "active",
          createdBy: args.actor ?? "system",
        },
      });

  return {
    dataSource: {
      id: dataSource.id,
      name: dataSource.name,
      type: dataSource.type,
      status: dataSource.status,
      config: {
        ghid: args.ghid,
        apiUrl: args.apiUrl,
        apiKeyMasked: maskApiKey(args.apiKey),
      },
    },
    scheduleTask: {
      id: scheduleTask.id,
      status: scheduleTask.status,
      schedule,
    },
  };
};

export const listDailySchedules = async (tenantId: string) => {
  const schedules = await prisma.dataCollectionTask.findMany({
    where: { tenantId, type: "scheduled" },
    include: { dataSource: true },
    orderBy: { updatedAt: "desc" },
    take: 100,
  });
  return schedules.map((item) => {
    const sourceConfig = parseSourceConfig(item.dataSource.config);
    const schedule = parseSchedule(item.schedule);
    return {
      scheduleTaskId: item.id,
      status: item.status,
      errorMessage: item.errorMessage,
      updatedAt: item.updatedAt.toISOString(),
      dataSource: {
        id: item.dataSource.id,
        name: item.dataSource.name,
        status: item.dataSource.status,
        type: item.dataSource.type,
        ghid: sourceConfig?.ghid,
        apiUrl: sourceConfig?.apiUrl,
        apiKeyMasked: sourceConfig?.apiKey
          ? maskApiKey(sourceConfig.apiKey)
          : undefined,
        lastSyncAt: item.dataSource.lastSyncAt?.toISOString(),
        lastSyncStatus: item.dataSource.lastSyncStatus,
      },
      schedule,
      groupIds: schedule.groupIds,
    };
  });
};

export const listScheduleRuns = async (tenantId: string, limit = 50) => {
  const runs = await prisma.dataCollectionTask.findMany({
    where: {
      tenantId,
      type: "automatic",
      dataSource: { type: "wechat" },
    },
    include: { dataSource: true },
    orderBy: { createdAt: "desc" },
    take: clamp(limit, 1, 200),
  });
  return runs.map((run) => ({
    runTaskId: run.id,
    dataSourceId: run.dataSourceId,
    dataSourceName: run.dataSource.name,
    status: run.status,
    progress: run.progress,
    totalItems: run.totalItems,
    processedItems: run.processedItems,
    failedItems: run.failedItems,
    errorMessage: run.errorMessage,
    resultSummary: run.resultSummary ?? undefined,
    startedAt: run.startedAt?.toISOString(),
    completedAt: run.completedAt?.toISOString(),
    createdAt: run.createdAt.toISOString(),
  }));
};

export const runScheduleNow = async (args: {
  tenantId: string;
  scheduleTaskId: string;
  actor?: string;
  groupIds?: string[];
}) => {
  const scheduleTask = await prisma.dataCollectionTask.findFirst({
    where: {
      id: args.scheduleTaskId,
      tenantId: args.tenantId,
      type: "scheduled",
    },
  });
  if (!scheduleTask) {
    throw new Error("Schedule task not found");
  }
  
  const schedule = parseSchedule(scheduleTask.schedule);
  const groupIds = args.groupIds ?? schedule.groupIds;
  
  return runOnce({
    tenantId: args.tenantId,
    dataSourceId: scheduleTask.dataSourceId,
    scheduleTaskId: scheduleTask.id,
    actor: args.actor,
    groupIds,
  });
};
