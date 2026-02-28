import fs from "node:fs/promises";
import { PDFParse } from "pdf-parse";
import {
  AI302_API_KEY,
  AI302_BAICHUAN_MED_MODEL,
  AI302_BASE_URL,
  OPENAI_API_KEY,
  OPENAI_BASE_URL,
  OPENAI_MODEL,
  QWEN_API_KEY,
  QWEN_BASE_URL,
  QWEN_MODEL,
} from "../config";

const SNIPPET_KEYWORDS = [
  "phase",
  "success",
  "probability",
  "cost",
  "trial",
  "patient",
  "market share",
  "price",
  "discount rate",
  "tax",
  "opex",
  "临床",
  "成功率",
  "成本",
  "患者",
  "市场份额",
  "定价",
  "折现",
  "税率",
];

export type ExtractedSnippetDraft = {
  content: string;
  extractionMethod: "ai" | "manual";
  extractionModel?: string;
  extractionConfidence?: number;
};

type OpenAiCompatibleConfig = {
  provider: string;
  baseUrl: string;
  apiKey: string;
  model: string;
};

const parseJsonObjectLoose = (raw: string) => {
  const tryParse = (value: string) => JSON.parse(value);
  try {
    return tryParse(raw);
  } catch {
    // continue
  }

  const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced?.[1]) {
    try {
      return tryParse(fenced[1].trim());
    } catch {
      // continue
    }
  }

  const start = raw.indexOf("{");
  if (start < 0) {
    throw new Error("LLM response is not JSON");
  }

  let depth = 0;
  let inString = false;
  let escaped = false;
  let end = -1;
  for (let i = start; i < raw.length; i++) {
    const ch = raw[i];
    if (escaped) {
      escaped = false;
      continue;
    }
    if (ch === "\\") {
      escaped = true;
      continue;
    }
    if (ch === '"') {
      inString = !inString;
      continue;
    }
    if (inString) continue;
    if (ch === "{") depth += 1;
    if (ch === "}") {
      depth -= 1;
      if (depth === 0) {
        end = i;
        break;
      }
    }
  }

  if (end <= start) {
    throw new Error("LLM response is not JSON");
  }

  return tryParse(raw.slice(start, end + 1));
};

const normalizeText = (text: string) =>
  text
    .replace(/\r/g, "\n")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

const splitParagraphs = (text: string) => {
  const blocks = normalizeText(text)
    .split(/\n{2,}/)
    .map((item) => item.replace(/\n/g, " ").replace(/\s+/g, " ").trim())
    .filter((item) => item.length >= 60);
  return blocks;
};

const scoreParagraph = (paragraph: string) => {
  const lower = paragraph.toLowerCase();
  const keywordScore = SNIPPET_KEYWORDS.reduce(
    (sum, keyword) => sum + (lower.includes(keyword.toLowerCase()) ? 1 : 0),
    0,
  );
  const numberScore = (paragraph.match(/\d+(\.\d+)?/g) ?? []).length;
  const cappedLengthScore = Math.min(1, paragraph.length / 400);
  return keywordScore * 3 + numberScore + cappedLengthScore;
};

const heuristicExtractSnippets = (
  text: string,
  maxSnippets: number,
): ExtractedSnippetDraft[] => {
  const candidates = splitParagraphs(text)
    .map((content) => ({
      content,
      score: scoreParagraph(content),
    }))
    .filter((item) => item.score > 2)
    .sort((a, b) => b.score - a.score)
    .slice(0, maxSnippets);

  return candidates.map((item) => ({
    content: item.content,
    extractionMethod: "ai",
    extractionModel: "heuristic-fallback",
    extractionConfidence: Math.min(0.7, 0.35 + item.score / 20),
  }));
};

const getModelConfig = (): OpenAiCompatibleConfig | null => {
  if (OPENAI_API_KEY) {
    return {
      provider: "openai",
      baseUrl: OPENAI_BASE_URL.replace(/\/+$/, ""),
      apiKey: OPENAI_API_KEY,
      model: OPENAI_MODEL,
    };
  }

  if (QWEN_API_KEY) {
    return {
      provider: "qwen",
      baseUrl: QWEN_BASE_URL.replace(/\/+$/, ""),
      apiKey: QWEN_API_KEY,
      model: QWEN_MODEL,
    };
  }

  if (AI302_API_KEY) {
    return {
      provider: "302_baichuan_med",
      baseUrl: AI302_BASE_URL.replace(/\/+$/, ""),
      apiKey: AI302_API_KEY,
      model: AI302_BAICHUAN_MED_MODEL,
    };
  }

  return null;
};

const callSnippetModel = async (args: {
  modelConfig: OpenAiCompatibleConfig;
  documentTitle: string;
  documentText: string;
  maxSnippets: number;
}) => {
  const prompt = {
    task: "extract_valuation_evidence_snippets",
    document_title: args.documentTitle,
    instructions: [
      "Select the most valuation-relevant evidence paragraphs from the document.",
      "Quote the original text directly, do not paraphrase.",
      "Prefer passages with numeric evidence (probability, cost, duration, patients, price, market share).",
      "Return JSON only.",
    ],
    output_schema: {
      snippets: [
        {
          quote: "string",
          confidence: "number(0..1)",
          rationale: "string",
        },
      ],
    },
    max_snippets: args.maxSnippets,
    source_text: args.documentText.slice(0, 16000),
  };

  const response = await fetch(`${args.modelConfig.baseUrl}/chat/completions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${args.modelConfig.apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: args.modelConfig.model,
      temperature: 0.1,
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content:
            "You extract evidence snippets for biotech valuation. Return one JSON object only.",
        },
        {
          role: "user",
          content: JSON.stringify(prompt),
        },
      ],
    }),
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(
      `${args.modelConfig.provider} snippet extraction failed: ${response.status} ${text}`,
    );
  }

  const payload = (await response.json()) as any;
  const content = payload?.choices?.[0]?.message?.content;
  if (typeof content !== "string" || !content.trim()) {
    throw new Error("Snippet extraction returned empty content");
  }

  const parsed = parseJsonObjectLoose(content);
  const snippets = Array.isArray(parsed?.snippets) ? parsed.snippets : [];
  const normalizedSource = normalizeText(args.documentText);

  const accepted = snippets
    .map((item: any) => {
      const quote = String(item?.quote ?? "").trim();
      if (!quote || quote.length < 40) return null;
      if (!normalizedSource.includes(quote)) return null;
      const confidence = Number(item?.confidence ?? 0.5);
      return {
        content: quote,
        extractionMethod: "ai" as const,
        extractionModel: args.modelConfig.model,
        extractionConfidence: Number.isFinite(confidence)
          ? Math.max(0, Math.min(1, confidence))
          : 0.5,
      };
    })
    .filter(
      (item: ExtractedSnippetDraft | null): item is ExtractedSnippetDraft =>
        item != null,
    )
    .slice(0, args.maxSnippets);

  return accepted;
};

const readPdfText = async (storagePath: string) => {
  const buffer = await fs.readFile(storagePath);
  const parser = new PDFParse({ data: buffer });
  try {
    const parsed = await parser.getText();
    return normalizeText(parsed.text ?? "");
  } finally {
    await parser.destroy();
  }
};

export const extractEvidenceSnippetsFromPdf = async (args: {
  storagePath: string;
  documentTitle: string;
  maxSnippets: number;
}): Promise<ExtractedSnippetDraft[]> => {
  const text = await readPdfText(args.storagePath);
  if (!text) {
    return [];
  }

  const modelConfig = getModelConfig();
  if (modelConfig) {
    try {
      const aiSnippets = await callSnippetModel({
        modelConfig,
        documentTitle: args.documentTitle,
        documentText: text,
        maxSnippets: args.maxSnippets,
      });
      if (aiSnippets.length > 0) {
        return aiSnippets;
      }
    } catch {
      // Fallback to deterministic extraction if AI request fails.
    }
  }

  return heuristicExtractSnippets(text, args.maxSnippets);
};
