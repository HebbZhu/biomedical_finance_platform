import axios from "axios";
import prisma from "../db/prisma";
import { log } from "../observability/logger";
import { AI302_API_KEY, AI302_BASE_URL } from "../config";

const WECHAT_ARTICLE_LIST_URL = `${AI302_BASE_URL}/tools/wechat_mp/web/fetch_mp_article_list`;
const WECHAT_ARTICLE_DETAIL_URL = `${AI302_BASE_URL}/tools/wechat_mp/web/fetch_mp_article_detail_json`;

interface WeChatArticleListItem {
  Title: string;
  ContentUrl: string;
  Digest: string;
  CoverImgUrl: string;
  Author: string;
  send_time: number;
  IsOriginal: number;
  IsPaySubscribe: number;
  SourceUrl: string;
  ItemIndex: number;
}

interface WeChatArticleListResponse {
  code: number;
  message: string;
  data?: {
    list: WeChatArticleListItem[];
  };
}

interface WeChatArticleDetailResponse {
  code: number;
  message: string;
  data?: {
    author: string;
    content: {
      article: {
        full_text: string;
        sections: Array<{ title: string; text: string }>;
        summary: string;
      };
      images: Array<{
        src: string;
        alt: string;
        position: number;
      }>;
    };
  };
}

const extractBizFromUrl = (contentUrl: string): string | null => {
  const match = contentUrl.match(/__biz=([^&]+)/);
  return match ? match[1] : null;
};

export const crawlWeChatGroup = async (args: {
  tenantId: string;
  groupId: string;
  actor?: string;
}) => {
  const group = await prisma.weChatGroup.findFirst({
    where: { id: args.groupId, tenantId: args.tenantId },
  });

  if (!group) {
    throw new Error("Group not found");
  }

  if (!group.ghids || group.ghids.length === 0) {
    throw new Error("No GHIDs in group");
  }

  if (!AI302_API_KEY) {
    throw new Error("302.AI API key not configured");
  }

  const headers = {
    Authorization: `Bearer ${AI302_API_KEY}`,
    "Content-Type": "application/json",
  };

  const results = {
    totalGhids: group.ghids.length,
    processedGhids: 0,
    totalArticles: 0,
    savedArticles: 0,
    errors: [] as string[],
  };

  for (const ghid of group.ghids) {
    try {
      const delay = 2 + Math.random() * 3;
      await new Promise((resolve) => setTimeout(resolve, delay * 1000));

      const listResponse = await axios.get<WeChatArticleListResponse>(
        WECHAT_ARTICLE_LIST_URL,
        {
          headers,
          params: { ghid, offset: "", limit: 20 },
          timeout: 60000,
        },
      );

      if (listResponse.data.code !== 200) {
        results.errors.push(`GHID ${ghid}: ${listResponse.data.message}`);
        continue;
      }

      const articleList = listResponse.data.data?.list || [];
      results.totalArticles += articleList.length;

      for (const article of articleList) {
        try {
          const detailDelay = 1 + Math.random() * 2;
          await new Promise((resolve) =>
            setTimeout(resolve, detailDelay * 1000),
          );

          const detailResponse = await axios.get<WeChatArticleDetailResponse>(
            WECHAT_ARTICLE_DETAIL_URL,
            {
              headers,
              params: { content_url: article.ContentUrl },
              timeout: 60000,
            },
          );

          const fullText =
            detailResponse.data.data?.content?.article?.full_text || "";
          const sections =
            detailResponse.data.data?.content?.article?.sections || [];
          const images = detailResponse.data.data?.content?.images || [];

          const biz = extractBizFromUrl(article.ContentUrl);

          await prisma.weChatArticle.upsert({
            where: {
              tenantId_contentUrl: {
                tenantId: args.tenantId,
                contentUrl: article.ContentUrl,
              },
            },
            create: {
              tenantId: args.tenantId,
              groupId: group.id,
              ghid,
              biz,
              title: article.Title,
              digest: article.Digest,
              contentUrl: article.ContentUrl,
              coverImageUrl: article.CoverImgUrl,
              author: article.Author || detailResponse.data.data?.author || "",
              publishTime: new Date(article.send_time * 1000),
              isOriginal: article.IsOriginal === 1,
              isPaid: article.IsPaySubscribe === 1,
              sourceUrl: article.SourceUrl,
              fullText,
              sections: sections as any,
              images: images as any,
              createTime: article.send_time,
              itemIndex: article.ItemIndex,
            },
            update: {
              title: article.Title,
              digest: article.Digest,
              coverImageUrl: article.CoverImgUrl,
              author: article.Author || detailResponse.data.data?.author || "",
              publishTime: new Date(article.send_time * 1000),
              isOriginal: article.IsOriginal === 1,
              isPaid: article.IsPaySubscribe === 1,
              sourceUrl: article.SourceUrl,
              fullText,
              sections: sections as any,
              images: images as any,
            },
          });

          results.savedArticles++;
        } catch (detailError: any) {
          results.errors.push(
            `Article ${article.Title}: ${detailError.message || "unknown error"}`,
          );
        }
      }

      results.processedGhids++;
    } catch (listError: any) {
      results.errors.push(`GHID ${ghid}: ${listError.message || "unknown error"}`);
    }
  }

  await prisma.weChatGroup.update({
    where: { id: group.id },
    data: { updatedAt: new Date() },
  });

  log("info", "wechat_crawl_completed", {
    groupId: group.id,
    groupName: group.name,
    ...results,
  });

  return results;
};

export const listWeChatArticles = async (args: {
  tenantId: string;
  groupId?: string;
  ghid?: string;
  limit?: number;
  offset?: number;
}) => {
  const where: any = { tenantId: args.tenantId };
  
  if (args.groupId) {
    where.groupId = args.groupId;
  }
  if (args.ghid) {
    where.ghid = args.ghid;
  }

  const [articles, total] = await Promise.all([
    prisma.weChatArticle.findMany({
      where,
      orderBy: { publishTime: "desc" },
      take: args.limit || 50,
      skip: args.offset || 0,
    }),
    prisma.weChatArticle.count({ where }),
  ]);

  return { articles, total };
};
