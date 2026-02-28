import { Router, Request, Response } from "express";
import { z } from "zod";
import { getAuthContext } from "../auth";
import { NotificationService } from "../services/notification";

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

const SendNotificationSchema = z.object({
  title: z.string().min(1).max(200),
  message: z.string().min(1),
  priority: z.enum(["low", "normal", "high", "urgent"]).default("normal"),
  channels: z.array(z.enum(["email", "webhook", "websocket", "sms"])).min(1),
  metadata: z.record(z.any()).optional(),
  scheduledAt: z.string().optional(),
  expiresAt: z.string().optional(),
});

const CreateRuleSchema = z.object({
  name: z.string().min(1).max(100),
  description: z.string().optional(),
  eventType: z.string(),
  conditions: z.record(z.any()).optional(),
  actions: z.object({
    channels: z.array(z.enum(["email", "webhook", "websocket", "sms"])),
    template: z.string().optional(),
    webhookUrl: z.string().optional(),
  }),
  enabled: z.boolean().default(true),
});

const NotificationQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(50),
  offset: z.coerce.number().int().min(0).default(0),
});

router.get("/health", (_req, res) => {
  return sendSuccess(res, { status: "ok", service: "notification" });
});

router.post("/notifications", async (req: Request, res: Response) => {
  const auth = getAuthContext(req);
  const parsed = SendNotificationSchema.safeParse(req.body);
  
  if (!parsed.success) {
    return sendError(
      res,
      400,
      "Invalid request body",
      "VALIDATION_ERROR",
      parsed.error.flatten()
    );
  }

  try {
    const service = new NotificationService(auth.tenantId);
    const notificationId = await service.sendNotification({
      title: parsed.data.title,
      message: parsed.data.message,
      priority: parsed.data.priority,
      channels: parsed.data.channels,
      metadata: parsed.data.metadata,
      scheduledAt: parsed.data.scheduledAt ? new Date(parsed.data.scheduledAt) : undefined,
      expiresAt: parsed.data.expiresAt ? new Date(parsed.data.expiresAt) : undefined,
    });

    return sendSuccess(res, { notificationId }, 201);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return sendError(res, 500, "Failed to send notification", "INTERNAL_ERROR", message);
  }
});

router.get("/notifications", async (req: Request, res: Response) => {
  const auth = getAuthContext(req);
  const parsed = NotificationQuerySchema.safeParse(req.query);
  
  if (!parsed.success) {
    return sendError(
      res,
      400,
      "Invalid query parameters",
      "VALIDATION_ERROR",
      parsed.error.flatten()
    );
  }

  try {
    const service = new NotificationService(auth.tenantId);
    const notifications = await service.getNotificationHistory(
      parsed.data.limit,
      parsed.data.offset
    );

    return sendSuccess(res, { notifications });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return sendError(res, 500, "Failed to get notifications", "INTERNAL_ERROR", message);
  }
});

router.get("/notifications/unread-count", async (req: Request, res: Response) => {
  const auth = getAuthContext(req);

  try {
    const service = new NotificationService(auth.tenantId);
    const count = await service.getUnreadCount();

    return sendSuccess(res, { count });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return sendError(res, 500, "Failed to get unread count", "INTERNAL_ERROR", message);
  }
});

router.post("/notifications/:id/read", async (req: Request, res: Response) => {
  const auth = getAuthContext(req);
  const { id } = req.params;

  try {
    const service = new NotificationService(auth.tenantId);
    await service.markAsRead(id);

    return sendSuccess(res, { success: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return sendError(res, 500, "Failed to mark as read", "INTERNAL_ERROR", message);
  }
});

router.post("/notifications/read-all", async (req: Request, res: Response) => {
  const auth = getAuthContext(req);

  try {
    const service = new NotificationService(auth.tenantId);
    await service.markAllAsRead();

    return sendSuccess(res, { success: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return sendError(res, 500, "Failed to mark all as read", "INTERNAL_ERROR", message);
  }
});

router.get("/rules", async (req: Request, res: Response) => {
  const auth = getAuthContext(req);

  try {
    const service = new NotificationService(auth.tenantId);
    const rules = await service.listRules();

    return sendSuccess(res, { rules });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return sendError(res, 500, "Failed to list rules", "INTERNAL_ERROR", message);
  }
});

router.post("/rules", async (req: Request, res: Response) => {
  const auth = getAuthContext(req);
  const parsed = CreateRuleSchema.safeParse(req.body);
  
  if (!parsed.success) {
    return sendError(
      res,
      400,
      "Invalid request body",
      "VALIDATION_ERROR",
      parsed.error.flatten()
    );
  }

  try {
    const service = new NotificationService(auth.tenantId);
    const rule = await service.createRule(parsed.data);

    return sendSuccess(res, { rule }, 201);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return sendError(res, 500, "Failed to create rule", "INTERNAL_ERROR", message);
  }
});

router.put("/rules/:id", async (req: Request, res: Response) => {
  const auth = getAuthContext(req);
  const { id } = req.params;
  const parsed = CreateRuleSchema.partial().safeParse(req.body);
  
  if (!parsed.success) {
    return sendError(
      res,
      400,
      "Invalid request body",
      "VALIDATION_ERROR",
      parsed.error.flatten()
    );
  }

  try {
    const service = new NotificationService(auth.tenantId);
    const rule = await service.updateRule(id, parsed.data);

    return sendSuccess(res, { rule });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return sendError(res, 500, "Failed to update rule", "INTERNAL_ERROR", message);
  }
});

router.delete("/rules/:id", async (req: Request, res: Response) => {
  const auth = getAuthContext(req);
  const { id } = req.params;

  try {
    const service = new NotificationService(auth.tenantId);
    await service.deleteRule(id);

    return sendSuccess(res, { success: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return sendError(res, 500, "Failed to delete rule", "INTERNAL_ERROR", message);
  }
});

router.get("/event-types", async (_req: Request, res: Response) => {
  try {
    const service = new NotificationService("");
    const eventTypes = service.listEventTypes();

    return sendSuccess(res, { eventTypes });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return sendError(res, 500, "Failed to get event types", "INTERNAL_ERROR", message);
  }
});

export default router;
