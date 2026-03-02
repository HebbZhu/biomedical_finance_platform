import express, { Request, Response } from "express";
import { z } from "zod";
import prisma from "../db/prisma";
import { getAuthContext, requireCapability } from "../auth";
import { sendError, sendSuccess } from "../utils/response";
import { crawlWeChatGroup, listWeChatArticles } from "../services/wechat-crawler";

const router = express.Router();
router.use(requireCapability("scheduler.manage"));

const CreateGroupSchema = z.object({
  name: z.string().min(1),
  description: z.string().optional(),
  ghids: z.array(z.string()).min(1),
  sortOrder: z.number().int().optional(),
  enabled: z.boolean().optional(),
});

const UpdateGroupSchema = z.object({
  name: z.string().min(1).optional(),
  description: z.string().optional(),
  ghids: z.array(z.string()).min(1).optional(),
  sortOrder: z.number().int().optional(),
  enabled: z.boolean().optional(),
});

const CrawlGroupSchema = z.object({
  groupId: z.string(),
});

router.get(["/wechat-groups", "/platform/wechat-groups"], async (req: Request, res: Response) => {
  try {
    const auth = getAuthContext(req);
    const groups = await prisma.weChatGroup.findMany({
      where: { tenantId: auth.tenantId },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
    });
    return sendSuccess(res, groups);
  } catch (error) {
    return sendError(res, 500, "Failed to list groups", "INTERNAL_ERROR", error);
  }
});

router.post(["/wechat-groups", "/platform/wechat-groups"], async (req: Request, res: Response) => {
  try {
    const auth = getAuthContext(req);
    const parsed = CreateGroupSchema.safeParse(req.body);
    if (!parsed.success) {
      return sendError(
        res,
        400,
        "Invalid group data",
        "VALIDATION_ERROR",
        parsed.error.flatten()
      );
    }

    const existing = await prisma.weChatGroup.findFirst({
      where: { tenantId: auth.tenantId, name: parsed.data.name },
    });
    if (existing) {
      return sendError(res, 409, "Group name already exists", "DUPLICATE_GROUP_NAME");
    }

    const group = await prisma.weChatGroup.create({
      data: {
        tenantId: auth.tenantId,
        name: parsed.data.name,
        description: parsed.data.description,
        ghids: parsed.data.ghids,
        sortOrder: parsed.data.sortOrder ?? 0,
        enabled: parsed.data.enabled ?? true,
        createdBy: auth.keyName ?? "system",
      },
    });

    return sendSuccess(res, group, 201);
  } catch (error) {
    return sendError(res, 500, "Failed to create group", "INTERNAL_ERROR", error);
  }
});

router.put(["/wechat-groups/:groupId", "/platform/wechat-groups/:groupId"], async (req: Request, res: Response) => {
  try {
    const auth = getAuthContext(req);
    const { groupId } = req.params;
    const parsed = UpdateGroupSchema.safeParse(req.body);
    if (!parsed.success) {
      return sendError(
        res,
        400,
        "Invalid group data",
        "VALIDATION_ERROR",
        parsed.error.flatten()
      );
    }

    const group = await prisma.weChatGroup.findFirst({
      where: { id: groupId, tenantId: auth.tenantId },
    });
    if (!group) {
      return sendError(res, 404, "Group not found", "NOT_FOUND");
    }

    if (parsed.data.name && parsed.data.name !== group.name) {
      const existing = await prisma.weChatGroup.findFirst({
        where: { tenantId: auth.tenantId, name: parsed.data.name },
      });
      if (existing) {
        return sendError(res, 409, "Group name already exists", "DUPLICATE_GROUP_NAME");
      }
    }

    const updated = await prisma.weChatGroup.update({
      where: { id: groupId },
      data: parsed.data,
    });

    return sendSuccess(res, updated);
  } catch (error) {
    return sendError(res, 500, "Failed to update group", "INTERNAL_ERROR", error);
  }
});

router.delete(["/wechat-groups/:groupId", "/platform/wechat-groups/:groupId"], async (req: Request, res: Response) => {
  try {
    const auth = getAuthContext(req);
    const { groupId } = req.params;

    const group = await prisma.weChatGroup.findFirst({
      where: { id: groupId, tenantId: auth.tenantId },
    });
    if (!group) {
      return sendError(res, 404, "Group not found", "NOT_FOUND");
    }

    await prisma.weChatGroup.delete({
      where: { id: groupId },
    });

    return sendSuccess(res, { success: true });
  } catch (error) {
    return sendError(res, 500, "Failed to delete group", "INTERNAL_ERROR", error);
  }
});

router.post(["/wechat-groups/:groupId/crawl", "/platform/wechat-groups/:groupId/crawl"], async (req: Request, res: Response) => {
  try {
    const auth = getAuthContext(req);
    const { groupId } = req.params;

    const group = await prisma.weChatGroup.findFirst({
      where: { id: groupId, tenantId: auth.tenantId },
    });
    if (!group) {
      return sendError(res, 404, "Group not found", "NOT_FOUND");
    }

    const result = await crawlWeChatGroup({
      tenantId: auth.tenantId,
      groupId: group.id,
      actor: auth.keyName,
    });

    return sendSuccess(res, result);
  } catch (error) {
    return sendError(res, 500, "Crawl failed", "INTERNAL_ERROR", error);
  }
});

router.get(["/wechat-articles", "/platform/wechat-articles"], async (req: Request, res: Response) => {
  try {
    const auth = getAuthContext(req);
    const { groupId, ghid, limit, offset } = req.query;

    const result = await listWeChatArticles({
      tenantId: auth.tenantId,
      groupId: groupId as string | undefined,
      ghid: ghid as string | undefined,
      limit: limit ? parseInt(limit as string) : 50,
      offset: offset ? parseInt(offset as string) : 0,
    });

    return sendSuccess(res, result);
  } catch (error) {
    return sendError(res, 500, "Failed to list articles", "INTERNAL_ERROR", error);
  }
});

router.get(["/wechat-groups/:groupId/articles", "/platform/wechat-groups/:groupId/articles"], async (req: Request, res: Response) => {
  try {
    const auth = getAuthContext(req);
    const { groupId } = req.params;
    const { limit, offset } = req.query;

    const group = await prisma.weChatGroup.findFirst({
      where: { id: groupId, tenantId: auth.tenantId },
    });
    if (!group) {
      return sendError(res, 404, "Group not found", "NOT_FOUND");
    }

    const result = await listWeChatArticles({
      tenantId: auth.tenantId,
      groupId,
      limit: limit ? parseInt(limit as string) : 50,
      offset: offset ? parseInt(offset as string) : 0,
    });

    return sendSuccess(res, result);
  } catch (error) {
    return sendError(res, 500, "Failed to list articles", "INTERNAL_ERROR", error);
  }
});

export default router;
