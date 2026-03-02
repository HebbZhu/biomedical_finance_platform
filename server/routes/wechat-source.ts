import express from "express";
import prisma from "../db/prisma";
import { getAuthContext, requireCapability } from "../auth";
import { sendSuccess, sendError } from "../utils/response";
import { WeChatSource } from "../services/wechat-source";
import { log } from "../observability/logger";
import { runDomainGovernanceAgent } from "../services/governance";
import { AccuracyMode } from "../services/governance/types";

const router = express.Router();
router.use(requireCapability("scheduler.manage"));

router.post(["/wechat-source/fetch", "/platform/wechat-source/fetch"], async (req, res) => {
  try {
    const auth = getAuthContext(req);
    const { sourceId, ghid, apiUrl, apiKey } = req.body;
    const mode: AccuracyMode =
      req.query.mode === "disclosure" ? "disclosure" : "research";

    if (!sourceId || !ghid || !apiUrl || !apiKey) {
      return sendError(
        res,
        400,
        "Missing required fields: sourceId, ghid, apiUrl, apiKey",
        "BAD_REQUEST",
      );
    }

    const governance = runDomainGovernanceAgent({
      domain: "wechat_ingestion",
      mode,
      payload: { sourceId, ghid, apiUrl },
      provenance: {
        sourceType: "wechat",
        sourceRef: String(sourceId),
        sourceUrl: String(apiUrl),
        capturedAt: new Date().toISOString(),
        extractorVersion: "wechat_source_v1",
      },
    });

    if (mode === "disclosure" && governance.decision !== "auto_pass") {
      return sendError(
        res,
        412,
        "Quality gate failed for disclosure mode",
        "QUALITY_GATE_BLOCKED",
        {
          governance,
        },
      );
    }

    const source = new WeChatSource(sourceId, "WeChat Source", {
      ghid,
      apiUrl,
      apiKey,
      timeout: 30,
    });

    const result = await source.fetch();

    if (result.success && result.data.length > 0) {
      for (const article of result.data) {
        const contentHash = article.content
          ? require("crypto")
              .createHash("sha256")
              .update(article.content)
              .digest("hex")
          : null;

        const existing = await prisma.article.findFirst({
          where: {
            tenantId: auth.tenantId,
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
              tenantId: auth.tenantId,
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
      }
    }

    sendSuccess(res, {
      result,
      tenantId: auth.tenantId,
      governance,
    });
  } catch (error) {
    log("error", "wechat_source_fetch_failed", { error });
    sendError(
      res,
      500,
      "Failed to fetch WeChat articles",
      "INTERNAL_ERROR",
      error,
    );
  }
});

router.post(
  ["/wechat-source/article-detail", "/platform/wechat-source/article-detail"],
  async (req, res) => {
  try {
    const auth = getAuthContext(req);
    const { sourceId, articleUrl, ghid, apiUrl, apiKey } = req.body;
    const mode: AccuracyMode =
      req.query.mode === "disclosure" ? "disclosure" : "research";

    if (!sourceId || !articleUrl || !ghid || !apiUrl || !apiKey) {
      return sendError(
        res,
        400,
        "Missing required fields: sourceId, articleUrl, ghid, apiUrl, apiKey",
        "BAD_REQUEST",
      );
    }

    const governance = runDomainGovernanceAgent({
      domain: "wechat_ingestion",
      mode,
      payload: { sourceId, articleUrl, ghid, apiUrl },
      provenance: {
        sourceType: "wechat",
        sourceRef: String(sourceId),
        sourceUrl: String(articleUrl),
        capturedAt: new Date().toISOString(),
        extractorVersion: "wechat_source_v1",
      },
    });

    if (mode === "disclosure" && governance.decision !== "auto_pass") {
      return sendError(
        res,
        412,
        "Quality gate failed for disclosure mode",
        "QUALITY_GATE_BLOCKED",
        {
          governance,
        },
      );
    }

    const source = new WeChatSource(sourceId, "WeChat Source", {
      ghid,
      apiUrl,
      apiKey,
      timeout: 30,
    });

    const result = await source.getArticleDetail(articleUrl);

    if (result.success && result.data) {
      const article = result.data;
      const contentHash = article.content
        ? require("crypto")
            .createHash("sha256")
            .update(article.content)
            .digest("hex")
        : null;

      const existing = await prisma.article.findFirst({
        where: {
          tenantId: auth.tenantId,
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
            rawContent: article.full_text,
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
            tenantId: auth.tenantId,
            title: article.title,
            author: article.author,
            summary: article.summary,
            content: article.content,
            rawContent: article.full_text,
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
    }

    sendSuccess(res, {
      result,
      tenantId: auth.tenantId,
      governance,
    });
  } catch (error) {
    log("error", "wechat_source_article_detail_failed", { error });
    sendError(
      res,
      500,
      "Failed to fetch article detail",
      "INTERNAL_ERROR",
      error,
    );
  }
});

router.post(
  ["/wechat-source/health-check", "/platform/wechat-source/health-check"],
  async (req, res) => {
  try {
    const auth = getAuthContext(req);
    const { sourceId, ghid, apiUrl, apiKey } = req.body;

    if (!sourceId || !apiUrl || !apiKey) {
      return sendError(
        res,
        400,
        "Missing required fields: sourceId, apiUrl, apiKey",
        "BAD_REQUEST",
      );
    }

    const source = new WeChatSource(sourceId, "WeChat Source", {
      ghid: ghid || "",
      apiUrl,
      apiKey,
      timeout: 30,
    });

    const result = await source.checkHealth();

    sendSuccess(res, {
      result,
      tenantId: auth.tenantId,
      governance: runDomainGovernanceAgent({
        domain: "wechat_ingestion",
        mode: "research",
        payload: { sourceId, apiUrl },
        provenance: {
          sourceType: "wechat",
          sourceRef: String(sourceId),
          sourceUrl: String(apiUrl),
          capturedAt: new Date().toISOString(),
          extractorVersion: "wechat_source_v1",
        },
      }),
    });
  } catch (error) {
    log("error", "wechat_source_health_check_failed", { error });
    sendError(
      res,
      500,
      "Failed to check WeChat source health",
      "INTERNAL_ERROR",
      error,
    );
  }
});

export default router;
