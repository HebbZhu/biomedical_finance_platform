import { Router, Response } from "express";
import { z } from "zod";
import {
  KnowledgeItemCreateSchema,
  KnowledgeStatusSchema,
  KnowledgeItemConfirmSchema,
  KnowledgeItemPublishSchema,
} from "../../shared/schema";
import prisma from "../db/prisma";
import { getAuthContext, requireRole } from "../auth";
import { mapKnowledgeItem } from "./routeMappers";
import { chatGateway } from "../services/chat-gateway";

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

const KnowledgeStatusUpdateSchema = z.object({
  actor: z.string().min(1),
});

router.get("/knowledge/items", async (req, res) => {
  const auth = getAuthContext(req);
  const status = req.query.status as string | undefined;
  const projectId = req.query.projectId as string | undefined;
  const q = String(req.query.q ?? "").trim();

  const allowedStatus = status
    ? KnowledgeStatusSchema.safeParse(status)
    : null;
  if (status && !allowedStatus?.success) {
    return sendError(res, 400, "Invalid status filter", "VALIDATION_ERROR");
  }

  const items = await prisma.knowledgeItem.findMany({
    where: {
      tenantId: auth.tenantId,
      status: status ?? undefined,
      projectId: projectId ?? undefined,
      OR: q
        ? [
            { title: { contains: q, mode: "insensitive" } },
            { content: { contains: q, mode: "insensitive" } },
            { summary: { contains: q, mode: "insensitive" } },
            { contributorName: { contains: q, mode: "insensitive" } },
          ]
        : undefined,
    },
    orderBy: { updatedAt: "desc" },
    take: 200,
  });

  return sendSuccess(res, items.map(mapKnowledgeItem));
});

router.post("/knowledge/items", async (req, res) => {
  const auth = getAuthContext(req);
  const parsed = KnowledgeItemCreateSchema.safeParse(req.body);
  if (!parsed.success) {
    return sendError(
      res,
      400,
      "Invalid knowledge item payload",
      "VALIDATION_ERROR",
      parsed.error.flatten(),
    );
  }

  const payload = parsed.data;
  if (payload.documentId) {
    const doc = await prisma.document.findFirst({
      where: { id: payload.documentId, tenantId: auth.tenantId },
      select: { id: true },
    });
    if (!doc)
      return sendError(res, 400, "Invalid documentId", "VALIDATION_ERROR");
  }
  if (payload.documentSnippetId) {
    const snippet = await prisma.documentSnippet.findFirst({
      where: { id: payload.documentSnippetId, tenantId: auth.tenantId },
      select: { id: true },
    });
    if (!snippet)
      return sendError(
        res,
        400,
        "Invalid documentSnippetId",
        "VALIDATION_ERROR",
      );
  }

  const created = await prisma.knowledgeItem.create({
    data: {
      tenantId: auth.tenantId,
      title: payload.title,
      content: payload.content,
      summary: payload.summary ?? null,
      status: "candidate",
      projectId: payload.projectId ?? null,
      sourceType: payload.sourceType,
      sourceRef: payload.sourceRef ?? null,
      tags: payload.tags ?? undefined,
      documentId: payload.documentId ?? null,
      documentSnippetId: payload.documentSnippetId ?? null,
      contributorName: payload.contributorName,
      createdBy: payload.createdBy ?? auth.keyName ?? null,
    },
  });

  return sendSuccess(res, mapKnowledgeItem(created), 201);
});

router.post(
  "/knowledge/items/:id/confirm",
  requireRole("admin"),
  async (req, res) => {
    const auth = getAuthContext(req);
    const parsed = KnowledgeItemConfirmSchema.safeParse(req.body);
    if (!parsed.success) {
      return sendError(
        res,
        400,
        "Invalid confirm payload",
        "VALIDATION_ERROR",
        parsed.error.flatten(),
      );
    }

    const existing = await prisma.knowledgeItem.findFirst({
      where: { id: req.params.id, tenantId: auth.tenantId },
    });
    if (!existing)
      return sendError(res, 404, "Knowledge item not found", "NOT_FOUND");
    if (existing.status === "published") {
      return sendError(
        res,
        409,
        "Published item cannot be re-confirmed",
        "INVALID_STATE",
      );
    }

    const updated = await prisma.knowledgeItem.update({
      where: { id: req.params.id },
      data: {
        status: "confirmed",
        confirmedBy: parsed.data.actor,
        confirmedAt: new Date(),
      },
    });

    return sendSuccess(res, mapKnowledgeItem(updated));
  },
);

router.post(
  "/knowledge/items/:id/publish",
  requireRole("admin"),
  async (req, res) => {
    const auth = getAuthContext(req);
    const parsed = KnowledgeItemPublishSchema.safeParse(req.body);
    if (!parsed.success) {
      return sendError(
        res,
        400,
        "Invalid publish payload",
        "VALIDATION_ERROR",
        parsed.error.flatten(),
      );
    }

    const existing = await prisma.knowledgeItem.findFirst({
      where: { id: req.params.id, tenantId: auth.tenantId },
    });
    if (!existing)
      return sendError(res, 404, "Knowledge item not found", "NOT_FOUND");

    const updated = await prisma.knowledgeItem.update({
      where: { id: req.params.id },
      data: {
        status: "published",
        publishedBy: parsed.data.actor,
        publishedAt: new Date(),
      },
    });

    return sendSuccess(res, mapKnowledgeItem(updated));
  },
);

router.get("/knowledge/chat/sessions", async (req, res) => {
  const auth = getAuthContext(req);
  const sessions = await prisma.knowledgeChatSession.findMany({
    where: { tenantId: auth.tenantId },
    orderBy: { updatedAt: "desc" },
    take: 50,
  });

  return sendSuccess(
    res,
    sessions.map((s) => ({
      id: s.id,
      title: s.title,
      createdAt: s.createdAt.toISOString(),
      updatedAt: s.updatedAt.toISOString(),
    })),
  );
});

router.get("/knowledge/chat/sessions/:id/messages", async (req, res) => {
  const auth = getAuthContext(req);
  const { id } = req.params;

  const session = await prisma.knowledgeChatSession.findFirst({
    where: { id, tenantId: auth.tenantId },
  });

  if (!session) {
    return sendError(res, 404, "Session not found", "NOT_FOUND");
  }

  const messages = await prisma.knowledgeChatMessage.findMany({
    where: { sessionId: id },
    orderBy: { createdAt: "asc" },
  });

  return sendSuccess(
    res,
    messages.map((m) => ({
      id: m.id,
      role: m.role,
      content: m.content,
      createdAt: m.createdAt.toISOString(),
    })),
  );
});

router.post("/knowledge/chat", async (req, res) => {
  const auth = getAuthContext(req);
  const { message, sessionId } = req.body;

  if (!message) {
    return sendError(res, 400, "Message is required", "MISSING_FIELD");
  }

  let targetSessionId = sessionId;

  if (!targetSessionId) {
    const session = await prisma.knowledgeChatSession.create({
      data: {
        tenantId: auth.tenantId,
        title: message.slice(0, 50) + (message.length > 50 ? "..." : ""),
      },
    });
    targetSessionId = session.id;
  }

  await prisma.knowledgeChatMessage.create({
    data: {
      tenantId: auth.tenantId,
      sessionId: targetSessionId,
      role: "user",
      content: message,
    },
  });

  let assistantResponse = "抱歉，我现在无法回答您的问题。请稍后再试。";

  try {
    const agentResponse = await chatGateway.create(auth.tenantId).processRequest({
      type: "knowledge",
      input: { query: message },
    });
    
    if (agentResponse?.output?.answer) {
      assistantResponse = agentResponse.output.answer;
    }
  } catch (error) {
    console.error("Chat Gateway Error:", error);
  }

  await prisma.knowledgeChatMessage.create({
    data: {
      tenantId: auth.tenantId,
      sessionId: targetSessionId,
      role: "assistant",
      content: assistantResponse,
    },
  });

  await prisma.knowledgeChatSession.update({
    where: { id: targetSessionId },
    data: { updatedAt: new Date() },
  });

  return sendSuccess(res, { sessionId: targetSessionId, message: assistantResponse });
});

export default router;
