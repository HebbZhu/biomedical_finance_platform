import express from "express";
import { z } from "zod";
import prisma from "../db/prisma";
import { getAuthContext } from "../auth";
import { sendSuccess, sendError } from "../utils/response";
import { ArticleCreateSchema } from "../../shared/schema";

const router = express.Router();

const toIso = (value: Date | null | undefined) =>
  value ? value.toISOString() : undefined;

const mapTag = (tag: any) => ({
  id: tag.id,
  tenantId: tag.tenantId,
  name: tag.name,
  description: tag.description ?? undefined,
  usageCount: tag.usageCount ?? 0,
  createdAt: toIso(tag.createdAt),
  updatedAt: toIso(tag.updatedAt),
});

const mapCategory = (category: any) => ({
  id: category.id,
  tenantId: category.tenantId,
  name: category.name,
  description: category.description ?? undefined,
  parentId: category.parentId ?? undefined,
  createdAt: toIso(category.createdAt),
  updatedAt: toIso(category.updatedAt),
});

const mapArticle = (article: any) => {
  const tags = Array.isArray(article.articleTags)
    ? article.articleTags.map((item: any) => mapTag(item.tag))
    : undefined;
  return {
    id: article.id,
    tenantId: article.tenantId,
    articleId: article.articleId ?? undefined,
    title: article.title,
    author: article.author ?? undefined,
    publishDate: toIso(article.publishDate),
    url: article.url,
    mpId: article.mpId ?? undefined,
    mpName: article.mpName ?? undefined,
    summary: article.summary ?? undefined,
    content: article.content ?? undefined,
    rawContent: article.rawContent ?? undefined,
    contentLength: article.contentLength ?? 0,
    wordCount: article.wordCount ?? 0,
    readCount: article.readCount ?? 0,
    likeCount: article.likeCount ?? 0,
    imageCount: article.imageCount ?? 0,
    categoryId: article.categoryId ?? undefined,
    status: article.status,
    contentHash: article.contentHash ?? undefined,
    sourceType: article.sourceType,
    sourceRef: article.sourceRef ?? undefined,
    category: article.category ? mapCategory(article.category) : undefined,
    tags,
    createdAt: toIso(article.createdAt),
    updatedAt: toIso(article.updatedAt),
  };
};

const ArticleCreatePayloadSchema = ArticleCreateSchema.omit({ tenantId: true });
const ArticleUpdatePayloadSchema = ArticleCreatePayloadSchema.partial().refine(
  (payload) => Object.keys(payload).length > 0,
  "At least one field is required",
);
const CategoryCreateSchema = z.object({
  name: z.string().min(1).max(128),
  description: z.string().max(1024).optional(),
});
const TagCreateSchema = z.object({
  name: z.string().min(1).max(128),
  description: z.string().max(1024).optional(),
});

router.get("/articles", async (req, res) => {
  try {
    const auth = getAuthContext(req);
    const { page = 1, limit = 20, categoryId, status, search } = req.query;
    const pageNum = Math.max(1, Number(page) || 1);
    const limitNum = Math.min(200, Math.max(1, Number(limit) || 20));
    const skip = (pageNum - 1) * limitNum;

    const where: any = { tenantId: auth.tenantId };
    if (categoryId) where.categoryId = categoryId;
    if (status) where.status = status;
    if (search) {
      where.OR = [
        { title: { contains: search as string, mode: "insensitive" } },
        { content: { contains: search as string, mode: "insensitive" } },
      ];
    }

    const [articles, total] = await Promise.all([
      prisma.article.findMany({
        where,
        include: {
          category: true,
          articleTags: {
            include: { tag: true },
          },
        },
        orderBy: { createdAt: "desc" },
        skip,
        take: limitNum,
      }),
      prisma.article.count({ where }),
    ]);

    sendSuccess(res, {
      articles: articles.map(mapArticle),
      pagination: {
        page: pageNum,
        limit: limitNum,
        total,
        totalPages: Math.ceil(total / limitNum),
      },
    });
  } catch (error) {
    console.error("Error fetching articles:", error);
    sendError(res, 500, "Failed to fetch articles", "INTERNAL_ERROR", error);
  }
});

router.get("/articles/:id", async (req, res) => {
  try {
    const auth = getAuthContext(req);
    const article = await prisma.article.findFirst({
      where: { id: req.params.id, tenantId: auth.tenantId },
      include: {
        category: true,
        articleTags: {
          include: { tag: true },
        },
      },
    });

    if (!article) {
      return sendError(res, 404, "Article not found", "NOT_FOUND");
    }

    sendSuccess(res, mapArticle(article));
  } catch (error) {
    console.error("Error fetching article:", error);
    sendError(res, 500, "Failed to fetch article", "INTERNAL_ERROR", error);
  }
});

router.post("/articles", async (req, res) => {
  try {
    const auth = getAuthContext(req);
    const parsed = ArticleCreatePayloadSchema.safeParse(req.body);
    if (!parsed.success) {
      return sendError(
        res,
        400,
        "Invalid article payload",
        "VALIDATION_ERROR",
        parsed.error.flatten(),
      );
    }
    const payload = parsed.data;

    const article = await prisma.article.create({
      data: {
        tenantId: auth.tenantId,
        articleId: payload.articleId ?? null,
        title: payload.title,
        author: payload.author ?? null,
        publishDate: payload.publishDate ? new Date(payload.publishDate) : null,
        url: payload.url,
        mpId: payload.mpId ?? null,
        mpName: payload.mpName ?? null,
        summary: payload.summary ?? null,
        content: payload.content ?? null,
        categoryId: payload.categoryId ?? null,
        sourceType: payload.sourceType ?? "manual",
        sourceRef: payload.sourceRef ?? null,
        status: payload.status ?? "draft",
        articleTags: payload.tagIds
          ? {
              create: payload.tagIds.map((tagId) => ({
                tagId,
                tenantId: auth.tenantId,
              })),
            }
          : undefined,
      },
      include: {
        category: true,
        articleTags: {
          include: { tag: true },
        },
      },
    });

    sendSuccess(res, mapArticle(article), 201);
  } catch (error) {
    console.error("Error creating article:", error);
    sendError(res, 500, "Failed to create article", "INTERNAL_ERROR", error);
  }
});

router.put("/articles/:id", async (req, res) => {
  try {
    const auth = getAuthContext(req);
    const parsed = ArticleUpdatePayloadSchema.safeParse(req.body);
    if (!parsed.success) {
      return sendError(
        res,
        400,
        "Invalid article payload",
        "VALIDATION_ERROR",
        parsed.error.flatten(),
      );
    }
    const payload = parsed.data;

    const existing = await prisma.article.findFirst({
      where: { id: req.params.id, tenantId: auth.tenantId },
    });

    if (!existing) {
      return sendError(res, 404, "Article not found", "NOT_FOUND");
    }

    const updateData: any = {};
    if (payload.articleId !== undefined)
      updateData.articleId = payload.articleId;
    if (payload.title !== undefined) updateData.title = payload.title;
    if (payload.author !== undefined) updateData.author = payload.author;
    if (payload.publishDate !== undefined) {
      updateData.publishDate = payload.publishDate
        ? new Date(payload.publishDate)
        : null;
    }
    if (payload.url !== undefined) updateData.url = payload.url;
    if (payload.mpId !== undefined) updateData.mpId = payload.mpId;
    if (payload.mpName !== undefined) updateData.mpName = payload.mpName;
    if (payload.summary !== undefined) updateData.summary = payload.summary;
    if (payload.content !== undefined) updateData.content = payload.content;
    if (payload.categoryId !== undefined)
      updateData.categoryId = payload.categoryId;
    if (payload.status !== undefined) updateData.status = payload.status;
    if (payload.sourceType !== undefined)
      updateData.sourceType = payload.sourceType;
    if (payload.sourceRef !== undefined)
      updateData.sourceRef = payload.sourceRef;

    if (payload.tagIds) {
      await prisma.articleTag.deleteMany({
        where: { articleId: req.params.id },
      });
      updateData.articleTags = {
        create: payload.tagIds.map((tagId) => ({
          tagId,
          tenantId: auth.tenantId,
        })),
      };
    }

    const article = await prisma.article.update({
      where: { id: req.params.id },
      data: updateData,
      include: {
        category: true,
        articleTags: {
          include: { tag: true },
        },
      },
    });

    sendSuccess(res, mapArticle(article));
  } catch (error) {
    console.error("Error updating article:", error);
    sendError(res, 500, "Failed to update article", "INTERNAL_ERROR", error);
  }
});

router.delete("/articles/:id", async (req, res) => {
  try {
    const auth = getAuthContext(req);
    const existing = await prisma.article.findFirst({
      where: { id: req.params.id, tenantId: auth.tenantId },
    });

    if (!existing) {
      return sendError(res, 404, "Article not found", "NOT_FOUND");
    }

    await prisma.articleTag.deleteMany({
      where: { articleId: req.params.id },
    });
    await prisma.article.delete({ where: { id: req.params.id } });

    sendSuccess(res, null);
  } catch (error) {
    console.error("Error deleting article:", error);
    sendError(res, 500, "Failed to delete article", "INTERNAL_ERROR", error);
  }
});

router.get("/categories", async (req, res) => {
  try {
    const auth = getAuthContext(req);
    const categories = await prisma.category.findMany({
      where: { tenantId: auth.tenantId },
      orderBy: { name: "asc" },
    });

    sendSuccess(res, categories.map(mapCategory));
  } catch (error) {
    console.error("Error fetching categories:", error);
    sendError(res, 500, "Failed to fetch categories", "INTERNAL_ERROR", error);
  }
});

router.post("/categories", async (req, res) => {
  try {
    const auth = getAuthContext(req);
    const parsed = CategoryCreateSchema.safeParse(req.body);
    if (!parsed.success) {
      return sendError(
        res,
        400,
        "Invalid category payload",
        "VALIDATION_ERROR",
        parsed.error.flatten(),
      );
    }
    const { name, description } = parsed.data;

    const category = await prisma.category.create({
      data: {
        tenantId: auth.tenantId,
        name,
        description: description ?? null,
      },
    });

    sendSuccess(res, mapCategory(category), 201);
  } catch (error) {
    console.error("Error creating category:", error);
    sendError(res, 500, "Failed to create category", "INTERNAL_ERROR", error);
  }
});

router.get("/tags", async (req, res) => {
  try {
    const auth = getAuthContext(req);
    const tags = await prisma.tag.findMany({
      where: { tenantId: auth.tenantId },
      orderBy: { name: "asc" },
    });

    sendSuccess(res, tags.map(mapTag));
  } catch (error) {
    console.error("Error fetching tags:", error);
    sendError(res, 500, "Failed to fetch tags", "INTERNAL_ERROR", error);
  }
});

router.post("/tags", async (req, res) => {
  try {
    const auth = getAuthContext(req);
    const parsed = TagCreateSchema.safeParse(req.body);
    if (!parsed.success) {
      return sendError(
        res,
        400,
        "Invalid tag payload",
        "VALIDATION_ERROR",
        parsed.error.flatten(),
      );
    }
    const { name, description } = parsed.data;

    const tag = await prisma.tag.create({
      data: {
        tenantId: auth.tenantId,
        name,
        description: description ?? null,
      },
    });

    sendSuccess(res, mapTag(tag), 201);
  } catch (error) {
    console.error("Error creating tag:", error);
    sendError(res, 500, "Failed to create tag", "INTERNAL_ERROR", error);
  }
});

export default router;
