import { Prisma } from "@prisma/client";
import prisma from "../../db/prisma";

export type NotificationChannel = "email" | "webhook" | "websocket" | "sms";
export type NotificationPriority = "low" | "normal" | "high" | "urgent";

export interface NotificationPayload {
  id?: string;
  tenantId: string;
  userId?: string;
  title: string;
  message: string;
  priority: NotificationPriority;
  channels: NotificationChannel[];
  metadata?: Record<string, unknown>;
  scheduledAt?: Date;
  expiresAt?: Date;
}

export interface NotificationRule {
  id: string;
  tenantId: string;
  name: string;
  description?: string;
  eventType: string;
  conditions: Record<string, unknown>;
  actions: {
    channels: NotificationChannel[];
    template?: string;
    webhookUrl?: string;
    emailRecipients?: string[];
  };
  enabled: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface NotificationRuleCreateInput {
  name: string;
  description?: string;
  eventType: string;
  conditions?: Record<string, unknown>;
  actions: {
    channels: NotificationChannel[];
    template?: string;
    webhookUrl?: string;
    emailRecipients?: string[];
  };
  enabled: boolean;
}

export interface NotificationLog {
  id: string;
  tenantId: string;
  notificationId: string;
  channel: NotificationChannel;
  status: "pending" | "sent" | "failed";
  error?: string;
  sentAt?: Date;
  createdAt: Date;
}

type StoredNotification = {
  id: string;
  tenantId: string;
  userId?: string;
  title: string;
  message: string;
  priority: NotificationPriority;
  channels: NotificationChannel[];
  metadata?: Record<string, unknown>;
  scheduledAt?: Date;
  expiresAt?: Date;
  status: "pending" | "sent";
  readAt?: Date;
  createdAt: Date;
  updatedAt: Date;
};

const EVENT_TYPES = [
  "company.score.updated",
  "hotspot.trending",
  "article.new",
  "analysis.completed",
  "valuation.completed",
  "data.import.completed",
  "system.alert",
  "user.mention",
];

const DEFAULT_PRIORITY: NotificationPriority = "normal";

const asJsonObject = (
  value: Record<string, unknown> | undefined,
): Prisma.InputJsonValue | undefined =>
  value ? (value as Prisma.InputJsonValue) : undefined;

const asJsonArray = (value: unknown): NotificationChannel[] => {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is NotificationChannel =>
    ["email", "webhook", "websocket", "sms"].includes(String(item)),
  );
};

const asRecord = (value: unknown): Record<string, unknown> => {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  return value as Record<string, unknown>;
};

const mapStoredNotification = (value: {
  id: string;
  tenantId: string;
  userId: string | null;
  title: string;
  message: string;
  priority: string;
  channels: unknown;
  metadata: unknown;
  scheduledAt: Date | null;
  expiresAt: Date | null;
  status: string;
  readAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}): StoredNotification => ({
  id: value.id,
  tenantId: value.tenantId,
  userId: value.userId ?? undefined,
  title: value.title,
  message: value.message,
  priority: (value.priority as NotificationPriority) ?? DEFAULT_PRIORITY,
  channels: asJsonArray(value.channels),
  metadata: asRecord(value.metadata),
  scheduledAt: value.scheduledAt ?? undefined,
  expiresAt: value.expiresAt ?? undefined,
  status: value.status === "sent" ? "sent" : "pending",
  readAt: value.readAt ?? undefined,
  createdAt: value.createdAt,
  updatedAt: value.updatedAt,
});

const mapRule = (value: {
  id: string;
  tenantId: string;
  name: string;
  description: string | null;
  eventType: string;
  conditions: unknown;
  actions: unknown;
  enabled: boolean;
  createdAt: Date;
  updatedAt: Date;
}): NotificationRule => ({
  id: value.id,
  tenantId: value.tenantId,
  name: value.name,
  description: value.description ?? undefined,
  eventType: value.eventType,
  conditions: asRecord(value.conditions),
  actions: {
    channels: asJsonArray(asRecord(value.actions).channels),
    template: String(asRecord(value.actions).template ?? "") || undefined,
    webhookUrl: String(asRecord(value.actions).webhookUrl ?? "") || undefined,
    emailRecipients: Array.isArray(asRecord(value.actions).emailRecipients)
      ? (asRecord(value.actions).emailRecipients as string[])
      : undefined,
  },
  enabled: value.enabled,
  createdAt: value.createdAt,
  updatedAt: value.updatedAt,
});

export class NotificationService {
  private tenantId: string;

  constructor(tenantId: string) {
    this.tenantId = tenantId;
  }

  async sendNotification(
    payload: Omit<NotificationPayload, "id" | "tenantId">,
  ): Promise<string> {
    const notification = await prisma.notification.create({
      data: {
        tenantId: this.tenantId,
        userId: payload.userId ?? null,
        title: payload.title,
        message: payload.message,
        priority: payload.priority || DEFAULT_PRIORITY,
        channels: payload.channels as unknown as Prisma.InputJsonValue,
        metadata: asJsonObject(payload.metadata),
        scheduledAt: payload.scheduledAt ?? null,
        expiresAt: payload.expiresAt ?? null,
        status: "pending",
      },
      select: { id: true },
    });

    for (const channel of payload.channels) {
      try {
        await this.sendViaChannel(channel, payload);
        await prisma.notificationLog.create({
          data: {
            tenantId: this.tenantId,
            notificationId: notification.id,
            channel,
            status: "sent",
            sentAt: new Date(),
          },
        });
      } catch (error) {
        await prisma.notificationLog.create({
          data: {
            tenantId: this.tenantId,
            notificationId: notification.id,
            channel,
            status: "failed",
            error: error instanceof Error ? error.message : "Unknown error",
          },
        });
      }
    }

    await prisma.notification.update({
      where: { id: notification.id },
      data: { status: "sent" },
    });

    return notification.id;
  }

  async createRule(
    rule: NotificationRuleCreateInput,
  ): Promise<NotificationRule> {
    const created = await prisma.notificationRule.create({
      data: {
        tenantId: this.tenantId,
        name: rule.name,
        description: rule.description ?? null,
        eventType: rule.eventType,
        conditions: asJsonObject(rule.conditions) ?? ({} as Prisma.InputJsonValue),
        actions: rule.actions as unknown as Prisma.InputJsonValue,
        enabled: rule.enabled,
      },
    });
    return mapRule(created);
  }

  async updateRule(
    ruleId: string,
    updates: Partial<Omit<NotificationRule, "id" | "tenantId" | "createdAt">>,
  ): Promise<NotificationRule> {
    const existing = await prisma.notificationRule.findFirst({
      where: { id: ruleId, tenantId: this.tenantId },
    });
    if (!existing) {
      throw new Error("Notification rule not found");
    }

    const updated = await prisma.notificationRule.update({
      where: { id: existing.id },
      data: {
        name: updates.name ?? undefined,
        description: updates.description ?? undefined,
        eventType: updates.eventType ?? undefined,
        conditions: updates.conditions
          ? (updates.conditions as Prisma.InputJsonValue)
          : undefined,
        actions: updates.actions
          ? (updates.actions as unknown as Prisma.InputJsonValue)
          : undefined,
        enabled: updates.enabled ?? undefined,
      },
    });

    return mapRule(updated);
  }

  async deleteRule(ruleId: string): Promise<void> {
    await prisma.notificationRule.deleteMany({
      where: { id: ruleId, tenantId: this.tenantId },
    });
  }

  async listRules(): Promise<NotificationRule[]> {
    const rules = await prisma.notificationRule.findMany({
      where: { tenantId: this.tenantId },
      orderBy: { createdAt: "desc" },
    });
    return rules.map(mapRule);
  }

  async getNotificationHistory(
    limit = 50,
    offset = 0,
  ): Promise<StoredNotification[]> {
    const notifications = await prisma.notification.findMany({
      where: { tenantId: this.tenantId },
      orderBy: { createdAt: "desc" },
      skip: offset,
      take: limit,
    });

    return notifications.map(mapStoredNotification);
  }

  async getUnreadCount(): Promise<number> {
    return prisma.notification.count({
      where: {
        tenantId: this.tenantId,
        status: "sent",
        readAt: null,
      },
    });
  }

  async markAsRead(notificationId: string): Promise<void> {
    await prisma.notification.updateMany({
      where: { id: notificationId, tenantId: this.tenantId },
      data: { readAt: new Date() },
    });
  }

  async markAllAsRead(): Promise<void> {
    await prisma.notification.updateMany({
      where: { tenantId: this.tenantId, readAt: null },
      data: { readAt: new Date() },
    });
  }

  async triggerEvent(
    eventType: string,
    eventData: Record<string, unknown>,
  ): Promise<void> {
    const rules = await prisma.notificationRule.findMany({
      where: { tenantId: this.tenantId, eventType, enabled: true },
      orderBy: { createdAt: "desc" },
    });

    for (const rule of rules) {
      const conditions = asRecord(rule.conditions);
      if (!this.evaluateConditions(conditions, eventData)) {
        continue;
      }

      const actions = asRecord(rule.actions);
      const channels = asJsonArray(actions.channels);
      const template = String(actions.template ?? "{{message}}");
      const message = this.applyTemplate(template, eventData);

      await this.sendNotification({
        title: rule.name,
        message,
        priority: "normal",
        channels,
        metadata: {
          eventType,
          eventData,
          ruleId: rule.id,
          webhookUrl: String(actions.webhookUrl ?? "") || undefined,
        },
      });
    }
  }

  listEventTypes(): string[] {
    return EVENT_TYPES;
  }

  private async sendViaChannel(
    channel: NotificationChannel,
    payload: Omit<NotificationPayload, "id" | "tenantId">,
  ): Promise<void> {
    switch (channel) {
      case "websocket":
        await this.sendWebSocket(payload);
        return;
      case "webhook":
        await this.sendWebhook(
          payload,
          payload.metadata?.webhookUrl as string | undefined,
        );
        return;
      case "email":
        await this.sendEmail(payload);
        return;
      case "sms":
        await this.sendSMS(payload);
        return;
    }
  }

  private async sendWebSocket(
    payload: Omit<NotificationPayload, "id" | "tenantId">,
  ): Promise<void> {
    console.log(`[WebSocket] Sending notification: ${payload.title}`);
  }

  private async sendWebhook(
    payload: Omit<NotificationPayload, "id" | "tenantId">,
    webhookUrl?: string,
  ): Promise<void> {
    if (!webhookUrl) {
      console.log("[Webhook] No webhook URL configured, skipping");
      return;
    }

    const response = await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: payload.title,
        message: payload.message,
        priority: payload.priority,
        metadata: payload.metadata,
        timestamp: new Date().toISOString(),
      }),
    });

    if (!response.ok) {
      throw new Error(`Webhook returned ${response.status}`);
    }
  }

  private async sendEmail(
    payload: Omit<NotificationPayload, "id" | "tenantId">,
  ): Promise<void> {
    console.log(`[Email] Sending email: ${payload.title}`);
  }

  private async sendSMS(
    payload: Omit<NotificationPayload, "id" | "tenantId">,
  ): Promise<void> {
    console.log(`[SMS] Sending SMS: ${payload.title}`);
  }

  private evaluateConditions(
    conditions: Record<string, unknown>,
    eventData: Record<string, unknown>,
  ): boolean {
    if (!conditions || Object.keys(conditions).length === 0) {
      return true;
    }

    for (const [key, expected] of Object.entries(conditions)) {
      const actual = eventData[key];

      if (typeof expected === "object" && expected !== null) {
        const expectedObj = expected as {
          $gt?: number;
          $lt?: number;
          $gte?: number;
          $lte?: number;
          $in?: unknown[];
          $contains?: string;
        };

        if (expectedObj.$gt !== undefined && !(Number(actual) > expectedObj.$gt)) return false;
        if (expectedObj.$lt !== undefined && !(Number(actual) < expectedObj.$lt)) return false;
        if (expectedObj.$gte !== undefined && !(Number(actual) >= expectedObj.$gte)) return false;
        if (expectedObj.$lte !== undefined && !(Number(actual) <= expectedObj.$lte)) return false;
        if (expectedObj.$in !== undefined && !expectedObj.$in.includes(actual)) return false;
        if (
          expectedObj.$contains !== undefined &&
          !String(actual ?? "").includes(expectedObj.$contains)
        ) {
          return false;
        }
      } else if (actual !== expected) {
        return false;
      }
    }

    return true;
  }

  private applyTemplate(template: string, data: Record<string, unknown>): string {
    return template.replace(/\{\{(\w+)\}\}/g, (_, key: string) => {
      const value = data[key];
      return value !== undefined ? String(value) : "";
    });
  }
}

export const notificationService = {
  create: (tenantId: string) => new NotificationService(tenantId),
};
