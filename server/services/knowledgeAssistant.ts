import prisma from "../db/prisma";
import {
  AI302_API_KEY,
  AI302_BASE_URL,
  AI302_WISEDIAG_MODEL,
  OPENAI_API_KEY,
  OPENAI_BASE_URL,
  OPENAI_MODEL,
  QWEN_API_KEY,
  QWEN_BASE_URL,
  QWEN_MODEL,
} from "../config";

export type KnowledgeCitation = {
  type: "knowledge" | "snippet";
  id: string;
  title?: string;
  excerpt?: string;
  sourceRef?: string;
};

type ChatModelConfig = {
  provider: string;
  baseUrl: string;
  apiKey: string;
  model: string;
};

const normalizeBaseUrl = (baseUrl: string) => baseUrl.replace(/\/+$/, "");

const getChatModelConfig = (): ChatModelConfig | null => {
  if (OPENAI_API_KEY) {
    return {
      provider: "openai",
      baseUrl: normalizeBaseUrl(OPENAI_BASE_URL),
      apiKey: OPENAI_API_KEY,
      model: OPENAI_MODEL,
    };
  }
  if (QWEN_API_KEY) {
    return {
      provider: "qwen",
      baseUrl: normalizeBaseUrl(QWEN_BASE_URL),
      apiKey: QWEN_API_KEY,
      model: QWEN_MODEL,
    };
  }
  if (AI302_API_KEY) {
    return {
      provider: "302",
      baseUrl: normalizeBaseUrl(AI302_BASE_URL),
      apiKey: AI302_API_KEY,
      model: AI302_WISEDIAG_MODEL,
    };
  }
  return null;
};

const tokenize = (text: string) =>
  Array.from(
    new Set(
      text
        .toLowerCase()
        .replace(/[^a-z0-9\u4e00-\u9fa5\s]+/gi, " ")
        .split(/\s+/)
        .map((item) => item.trim())
        .filter((item) => item.length >= 2),
    ),
  ).slice(0, 24);

const scoreByTokens = (text: string, tokens: string[]) => {
  if (!text) return 0;
  const lower = text.toLowerCase();
  let score = 0;
  for (const token of tokens) {
    if (lower.includes(token)) {
      score += 1;
    }
  }
  return score;
};

const trimExcerpt = (text: string, max = 260) => {
  const cleaned = text.replace(/\s+/g, " ").trim();
  if (cleaned.length <= max) return cleaned;
  return `${cleaned.slice(0, max)}...`;
};

export const retrieveKnowledgeCitations = async (args: {
  tenantId: string;
  message: string;
  projectId?: string;
}) => {
  const tokens = tokenize(args.message);
  const keyword = tokens[0] ?? args.message.trim();

  const knowledgeRows = await prisma.knowledgeItem.findMany({
    where: {
      tenantId: args.tenantId,
      status: { in: ["confirmed", "published"] },
      projectId: args.projectId ?? undefined,
      OR: keyword
        ? [
            { title: { contains: keyword, mode: "insensitive" } },
            { content: { contains: keyword, mode: "insensitive" } },
            { summary: { contains: keyword, mode: "insensitive" } },
          ]
        : undefined,
    },
    orderBy: { updatedAt: "desc" },
    take: 80,
  });

  const snippetRows = await prisma.documentSnippet.findMany({
    where: {
      tenantId: args.tenantId,
      reviewStatus: "approved",
      OR: keyword
        ? [{ content: { contains: keyword, mode: "insensitive" } }]
        : undefined,
    },
    include: {
      document: {
        select: {
          id: true,
          title: true,
          sourceRef: true,
        },
      },
    },
    orderBy: { createdAt: "desc" },
    take: 80,
  });

  const knowledgeCitations = knowledgeRows
    .map((row) => {
      const score =
        scoreByTokens(
          `${row.title} ${row.content} ${row.summary ?? ""}`,
          tokens,
        ) + (row.status === "published" ? 0.2 : 0);
      return {
        score,
        citation: {
          type: "knowledge" as const,
          id: row.id,
          title: row.title,
          excerpt: trimExcerpt(row.summary || row.content),
          sourceRef: row.sourceRef ?? undefined,
        },
      };
    })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 5)
    .map((item) => item.citation);

  const snippetCitations = snippetRows
    .map((row) => {
      const score = scoreByTokens(row.content, tokens);
      return {
        score,
        citation: {
          type: "snippet" as const,
          id: row.id,
          title: row.document?.title || "未命名文献",
          excerpt: trimExcerpt(row.content),
          sourceRef: row.document?.sourceRef ?? undefined,
        },
      };
    })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 5)
    .map((item) => item.citation);

  return [...knowledgeCitations, ...snippetCitations].slice(0, 8);
};

const buildFallbackAnswer = (
  message: string,
  citations: KnowledgeCitation[],
) => {
  if (citations.length === 0) {
    return `我在当前知识库里没有找到与“${message}”高度相关的已确认内容。你可以先进行文献检索或上传PDF后再试。`;
  }
  const lines = citations.slice(0, 4).map((item, index) => {
    const source = item.sourceRef ? `（来源: ${item.sourceRef}）` : "";
    return `${index + 1}. ${item.title || "参考条目"}：${item.excerpt || ""}${source}`;
  });
  return `基于当前知识库，我整理了以下参考信息：\n${lines.join("\n")}\n\n如果你认为其中某条信息有价值，可以一键加入知识候选并走确认/发布流程。`;
};

const askModelWithCitations = async (args: {
  message: string;
  citations: KnowledgeCitation[];
}) => {
  const modelConfig = getChatModelConfig();
  if (!modelConfig) return null;

  const context = args.citations.map((item, index) => ({
    index: index + 1,
    type: item.type,
    title: item.title,
    excerpt: item.excerpt,
    source_ref: item.sourceRef,
  }));

  const response = await fetch(`${modelConfig.baseUrl}/chat/completions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${modelConfig.apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: modelConfig.model,
      temperature: 0.2,
      messages: [
        {
          role: "system",
          content:
            "你是生物医药估值知识助手。只可基于给定证据回答，不得臆造。回答用中文，尽量结构化且简洁。",
        },
        {
          role: "user",
          content: JSON.stringify({
            task: "answer_from_curated_knowledge",
            question: args.message,
            evidence: context,
            rules: [
              "如果证据不足，明确写“证据不足”。",
              "结尾给出“证据编号”列表，例如 [1][3]。",
              "不要输出JSON。",
            ],
          }),
        },
      ],
    }),
  });

  if (!response.ok) {
    return null;
  }

  const payload = (await response.json()) as any;
  const content = payload?.choices?.[0]?.message?.content;
  if (typeof content !== "string" || !content.trim()) {
    return null;
  }
  return content.trim();
};

export const runKnowledgeAssistant = async (args: {
  tenantId: string;
  message: string;
  projectId?: string;
}) => {
  const citations = await retrieveKnowledgeCitations(args);
  const llmAnswer =
    citations.length > 0
      ? await askModelWithCitations({ message: args.message, citations })
      : null;
  const answer = llmAnswer ?? buildFallbackAnswer(args.message, citations);
  return { answer, citations };
};
