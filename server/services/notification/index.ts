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
  metadata?: Record<string, any>;
  scheduledAt?: Date;
  expiresAt?: Date;
}

export interface NotificationRule {
  id: string;
  tenantId: string;
  name: string;
  description?: string;
  eventType: string;
  conditions: Record<string, any>;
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

export class NotificationService {
  private tenantId: string;

  constructor(tenantId: string) {
    this.tenantId = tenantId;
  }

  async sendNotification(payload: Omit<NotificationPayload, "id" | "tenantId">): Promise<string> {
    const notification = await prisma.notification.create({
      data: {
        tenantId: this.tenantId,
        userId: payload.userId || null,
        title: payload.title,
        message: payload.message,
        priority: payload.priority || DEFAULT_PRIORITY,
        metadata: payload.metadata as any,
        scheduledAt: payload.scheduledAt,
        expiresAt: payload.expiresAt,
        status: "pending",
      },
    });

    for (const channel of payload.channels) {
      try {
        await this.sendViaChannel(notification.id, channel, payload);
        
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

  async createRule(rule: Omit<NotificationRule, "id" | "createdAt" | "updatedAt">): Promise<NotificationRule> {
    const created = await prisma.notificationRule.create({
      data: {
        tenantId: this.tenantId,
        name: rule.name,
        description: rule.description,
        eventType: rule.eventType,
        conditions: rule.conditions as any,
        actions: rule.actions as any,
        enabled: rule.enabled,
      },
    });

    return created as any;
  }

  async updateRule(ruleId: string, updates: Partial<NotificationRule>): Promise<NotificationRule> {
    const updated = await prisma.notificationRule.update({
      where: { id: ruleId, tenantId: this.tenantId },
      data: {
        name: updates.name,
        description: updates.description,
        conditions: updates.conditions as any,
        actions: updates.actions as any,
        enabled: updates.enabled,
      },
    });

    return updated as any;
  }

  async deleteRule(ruleId: string): Promise<void> {
    await prisma.notificationRule.delete({
      where: { id: ruleId, tenantId: this.tenantId },
    });
  }

  async listRules(): Promise<NotificationRule[]> {
    const rules = await prisma.notificationRule.findMany({
      where: { tenantId: this.tenantId },
      orderBy: { createdAt: "desc" },
    });

    return rules as any[];
  }

  async getNotificationHistory(limit: number = 50, offset: number = 0): Promise<any[]> {
    const notifications = await prisma.notification.findMany({
      where: { tenantId: this.tenantId },
      orderBy: { createdAt: "desc" },
      take: limit,
      skip: offset,
    });

    return notifications;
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
    await prisma.notification.update({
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

  async triggerEvent(eventType: string, eventData: Record<string, any>): Promise<void> {
    const rules = await prisma.notificationRule.findMany({
      where: {
        tenantId: this.tenantId,
        eventType,
        enabled: true,
      },
    });

    for (const rule of rules) {
      if (this.evaluateConditions(rule.conditions as any, eventData)) {
        const template = rule.actions.template || "{{message}}";
        const message = this.applyTemplate(template, eventData);

        await this.sendNotification({
          title: rule.name,
          message,
          priority: "normal",
          channels: rule.actions.channels,
          metadata: { eventType, eventData, ruleId: rule.id },
        });
      }
    }
  }

  listEventTypes(): string[] {
    return EVENT_TYPES;
  }

  private async sendViaChannel(
    notificationId: string,
    channel: NotificationChannel,
    payload: NotificationPayload
  ): Promise<void> {
    switch (channel) {
      case "websocket":
        await this.sendWebSocket(payload);
        break;
      case "webhook":
        await this.sendWebhook(payload, (payload.metadata as any)?.webhookUrl);
        break;
      case "email":
        await this.sendEmail(payload);
        break;
      case "sms":
        await this.sendSMS(payload);
        break;
    }
  }

  private async sendWebSocket(payload: NotificationPayload): Promise<void> {
    console.log(`[WebSocket] Sending notification: ${payload.title}`);
  }

  private async sendWebhook(payload: NotificationPayload, webhookUrl?: string): Promise<void> {
    if (!webhookUrl) {
      console.log(`[Webhook] No webhook URL configured, skipping`);
      return;
    }

    try {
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
    } catch (error) {
      console.error("[Webhook] Failed to send:", error);
      throw error;
    }
  }

  private async sendEmail(payload: NotificationPayload): Promise<void> {
    console.log(`[Email] Sending email: ${payload.title}`);
  }

  private async sendSMS(payload: NotificationPayload): Promise<void> {
    console.log(`[SMS] Sending SMS: ${payload.title}`);
  }

  private evaluateConditions(conditions: Record<string, any>, eventData: Record<string, any>): boolean {
    if (!conditions || Object.keys(conditions).length === 0) {
      return true;
    }

    for (const [key, expected] of Object.entries(conditions)) {
      const actual = eventData[key];
      
      if (typeof expected === "object" && expected !== null) {
        if (expected.$gt !== undefined && !(actual > expected.$gt)) return false;
        if (expected.$lt !== undefined && !(actual < expected.$lt)) return false;
        if (expected.$gte !== undefined && !(actual >= expected.$gte)) return false;
        if (expected.$lte !== undefined && !(actual <= expected.$lte)) return false;
        if (expected.$in !== undefined && !expected.$in.includes(actual)) return false;
        if (expected.$contains !== undefined && !String(actual).includes(expected.$contains)) return false;
      } else {
        if (actual !== expected) return false;
      }
    }

    return true;
  }

  private applyTemplate(template: string, data: Record<string, any>): string {
    return template.replace(/\{\{(\w+)\}\}/g, (_, key) => {
      return data[key] !== undefined ? String(data[key]) : "";
    });
  }
}

export const notificationService = {
  create: (tenantId: string) => new NotificationService(tenantId),
};
