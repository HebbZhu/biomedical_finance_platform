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
import { mmrRerank, simpleEmbedding } from "./mmr";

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
  options?: {
    useMMR?: boolean;
    lambda?: number;
    topK?: number;
  };
}) => {
  const tokens = tokenize(args.message);
  const keyword = tokens[0] ?? args.message.trim();
  
  const useMMR = args.options?.useMMR ?? true;
  const lambda = args.options?.lambda ?? 0.5;
  const topK = args.options?.topK ?? 8;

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
    .filter((item) => item.score > 0);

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
    .filter((item) => item.score > 0);

  const allCitations = [...knowledgeCitations, ...snippetCitations];
  
  let finalCitations: typeof allCitations;
  
  if (useMMR && allCitations.length > topK) {
    const mmrCandidates = allCitations.map(item => ({
      id: item.citation.id,
      content: item.citation.excerpt || item.citation.title || "",
      score: item.score,
      category: item.citation.type,
    }));
    
    const reranked = mmrRerank(args.message, mmrCandidates, { topK, lambda });
    const rerankedIds = new Set(reranked.map(r => r.id));
    
    finalCitations = allCitations.filter(c => rerankedIds.has(c.citation.id));
  } else {
    finalCitations = allCitations.sort((a, b) => b.score - a.score).slice(0, topK);
  }

  return finalCitations.map((item) => item.citation);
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
  history?: Array<{ role: string; content: string }>;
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

  const messages: Array<{ role: string; content: string }> = [
    {
      role: "system",
      content: "你是生物医药领域的专业助手。请用简体中文回答用户问题，回答要准确、简洁、有条理。",
    },
  ];

  if (args.history && args.history.length > 0) {
    for (const msg of args.history) {
      messages.push({
        role: msg.role === "assistant" ? "assistant" : "user",
        content: msg.content,
      });
    }
  }

  messages.push({
    role: "user",
    content: args.message,
  });

  const response = await fetch(`${modelConfig.baseUrl}/chat/completions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${modelConfig.apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: modelConfig.model,
      temperature: 0.2,
      messages,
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

const MAX_CONTEXT_MESSAGES = 20;

const compressHistory = async (
  history: Array<{ role: string; content: string }>
): Promise<Array<{ role: string; content: string }>> => {
  if (history.length <= MAX_CONTEXT_MESSAGES) {
    return history;
  }

  const recentMessages = history.slice(-10);
  const olderMessages = history.slice(0, -10);
  
  const summaryPrompt = `请用50字以内总结以下对话的要点：
${olderMessages.map(m => `${m.role === "user" ? "用户" : "助手"}: ${m.content}`).join("\n")}`;

  const modelConfig = getChatModelConfig();
  if (!modelConfig) {
    return recentMessages;
  }

  try {
    const response = await fetch(`${modelConfig.baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${modelConfig.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: modelConfig.model,
        temperature: 0.3,
        messages: [
          { role: "system", content: "你是一个对话摘要助手，请简洁总结。" },
          { role: "user", content: summaryPrompt },
        ],
      }),
    });

    if (response.ok) {
      const data = await response.json();
      const summary = data?.choices?.[0]?.message?.content;
      if (summary) {
        return [
          { role: "system", content: `[之前对话摘要] ${summary}` },
          ...recentMessages,
        ];
      }
    }
  } catch (error) {
    console.error("上下文压缩失败:", error);
  }

  return recentMessages;
};

export const runKnowledgeAssistant = async (args: {
  tenantId: string;
  message: string;
  projectId?: string;
  history?: Array<{ role: string; content: string }>;
}) => {
  let processedHistory = args.history || [];
  if (processedHistory.length > MAX_CONTEXT_MESSAGES) {
    processedHistory = await compressHistory(processedHistory);
  }

  const citations = await retrieveKnowledgeCitations(args);
  
  let answer: string;
  let llmAnswer: string | null = null;
  
  try {
    llmAnswer = await askModelWithCitations({ 
      message: args.message, 
      citations,
      history: processedHistory,
    });
  } catch (error) {
    console.error("LLM调用失败:", error);
  }
  
  if (llmAnswer) {
    answer = llmAnswer;
  } else if (citations.length > 0) {
    answer = buildFallbackAnswer(args.message, citations);
  } else {
    answer = "抱歉，我现在无法回答您的问题。请稍后再试。";
  }
  
  return { answer, citations };
};
