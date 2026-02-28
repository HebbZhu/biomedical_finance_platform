import {
  AI302_API_KEY,
  AI302_BAICHUAN_MED_MODEL,
  AI302_BASE_URL,
  AI302_WISEDIAG_MODEL,
  OPENAI_API_KEY,
  OPENAI_BASE_URL,
  OPENAI_MODEL,
  QWEN_API_KEY,
  QWEN_BASE_URL,
  QWEN_MODEL,
} from "../config";

import type { SourceMaterial } from "./types";

const truncate = (text: string, max: number) =>
  text.length <= max ? text : `${text.slice(0, max)}...`;

const normalizeBaseUrl = (baseUrl: string) => baseUrl.replace(/\/+$/, "");

export type ParamEvidence = {
  sourceRef: string;
  title: string;
  quote: string;
};

export type ParamExtraction = {
  provider: string;
  confidence: number;
  valueNumber: number;
  unit: string;
  evidence?: ParamEvidence;
  reasoning: string;
};

export interface ParamModelProvider {
  name: string;
  extract(args: {
    prompt: string;
    expectedUnit: string;
    materials: SourceMaterial[];
  }): Promise<ParamExtraction>;
}

const parseJsonObject = (raw: string) => {
  const tryParse = (value: string) => JSON.parse(value);
  try {
    return tryParse(raw);
  } catch {
    const fencedMatch = raw.match(/```(?:json)?\s*([\s\S]*?)```/i);
    if (fencedMatch?.[1]) {
      try {
        return tryParse(fencedMatch[1].trim());
      } catch {
        // fall through
      }
    }

    const start = raw.indexOf("{");
    if (start < 0) {
      throw new Error("Model response is not valid JSON");
    }

    let depth = 0;
    let inString = false;
    let escaped = false;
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
          return tryParse(raw.slice(start, i + 1));
        }
      }
    }

    throw new Error("Model response is not valid JSON");
  }
};

class RuleBasedParamModelProvider implements ParamModelProvider {
  name = "rule_based";

  async extract(args: {
    prompt: string;
    expectedUnit: string;
    materials: SourceMaterial[];
  }) {
    const reasoning =
      args.materials.length > 0
        ? "Insufficient structured evidence for numeric extraction; return 0."
        : "No sources; return 0.";

    return {
      provider: this.name,
      confidence: 0.25,
      valueNumber: 0,
      unit: args.expectedUnit,
      reasoning,
    } satisfies ParamExtraction;
  }
}

class OpenAICompatibleParamModelProvider implements ParamModelProvider {
  name: string;
  private baseUrl: string;
  private apiKey: string;
  private model: string;
  private supportsJsonMode: boolean;
  private temperature?: number;
  private maxSourceItems: number;
  private maxSourceChars: number;
  private includeSystemPrompt: boolean;

  constructor(args: {
    name: string;
    baseUrl: string;
    apiKey: string;
    model: string;
    supportsJsonMode: boolean;
    temperature?: number;
    maxSourceItems?: number;
    maxSourceChars?: number;
    includeSystemPrompt?: boolean;
  }) {
    this.name = args.name;
    this.baseUrl = normalizeBaseUrl(args.baseUrl);
    this.apiKey = args.apiKey;
    this.model = args.model;
    this.supportsJsonMode = args.supportsJsonMode;
    this.temperature = args.temperature;
    this.maxSourceItems = args.maxSourceItems ?? 8;
    this.maxSourceChars = args.maxSourceChars ?? 1800;
    this.includeSystemPrompt = args.includeSystemPrompt ?? true;
  }

  async extract(args: {
    prompt: string;
    expectedUnit: string;
    materials: SourceMaterial[];
  }) {
    const systemPrompt =
      "You extract a single numeric parameter. Return strict JSON only.";

    const userPayload = {
      prompt: args.prompt,
      expected_unit: args.expectedUnit,
      sources: args.materials.slice(0, this.maxSourceItems).map((material) => ({
        title: material.title,
        source: material.sourceRef,
        content: truncate(material.content, this.maxSourceChars),
      })),
    };

    const messages = this.includeSystemPrompt
      ? [
          { role: "system", content: systemPrompt },
          { role: "user", content: JSON.stringify(userPayload) },
        ]
      : [
          {
            role: "user",
            content: `${systemPrompt}\n\n${JSON.stringify(userPayload)}`,
          },
        ];

    const requestBody: any = {
      model: this.model,
      messages,
    };
    if (typeof this.temperature === "number") {
      requestBody.temperature = this.temperature;
    }
    if (this.supportsJsonMode) {
      requestBody.response_format = { type: "json_object" };
    }

    const sendRequest = async (body: any) => {
      const response = await fetch(`${this.baseUrl}/chat/completions`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
      });
      if (!response.ok) {
        const text = await response.text();
        const err = new Error(
          `${this.name} request failed: ${response.status} ${text}`,
        ) as Error & {
          status?: number;
        };
        err.status = response.status;
        throw err;
      }
      return (await response.json()) as any;
    };

    let payload: any;
    try {
      payload = await sendRequest(requestBody);
    } catch (error) {
      const status = (error as { status?: number })?.status;
      const shouldRetryCompact = this.name.startsWith("302_") && status === 400;
      if (!shouldRetryCompact) {
        throw error;
      }
      const compactPayload = {
        prompt: args.prompt,
        expected_unit: args.expectedUnit,
        sources: args.materials.slice(0, 2).map((material) => ({
          title: material.title,
          source: material.sourceRef,
          content: truncate(material.content, 600),
        })),
      };
      payload = await sendRequest({
        model: this.model,
        messages: this.includeSystemPrompt
          ? [
              { role: "system", content: systemPrompt },
              { role: "user", content: JSON.stringify(compactPayload) },
            ]
          : [
              {
                role: "user",
                content: `${systemPrompt}\n\n${JSON.stringify(compactPayload)}`,
              },
            ],
      });
    }

    const content = payload?.choices?.[0]?.message?.content;
    if (typeof content !== "string" || !content.trim()) {
      throw new Error(`${this.name} response content is empty`);
    }

    const parsed = parseJsonObject(content);

    const valueNumber = Number(parsed?.valueNumber ?? parsed?.value ?? 0);
    const confidence = Number(parsed?.confidence ?? 0);
    const unit = String(parsed?.unit ?? args.expectedUnit);
    const reasoning = String(parsed?.reasoning ?? "");

    const evidence = parsed?.evidence
      ? {
          sourceRef: String(parsed.evidence.sourceRef ?? ""),
          title: String(parsed.evidence.title ?? ""),
          quote: String(parsed.evidence.quote ?? ""),
        }
      : undefined;

    return {
      provider: this.name,
      valueNumber: Number.isFinite(valueNumber) ? valueNumber : 0,
      confidence: Number.isFinite(confidence)
        ? Math.max(0, Math.min(1, confidence))
        : 0,
      unit,
      evidence,
      reasoning,
    } satisfies ParamExtraction;
  }
}

export const getParamModelProviders = (
  providerNames: string[],
): ParamModelProvider[] => {
  const providers: ParamModelProvider[] = [];

  for (const name of providerNames) {
    if (name === "openai" && OPENAI_API_KEY) {
      providers.push(
        new OpenAICompatibleParamModelProvider({
          name: "openai",
          baseUrl: OPENAI_BASE_URL,
          apiKey: OPENAI_API_KEY,
          model: OPENAI_MODEL,
          supportsJsonMode: true,
          temperature: 0.1,
          maxSourceItems: 8,
          maxSourceChars: 1800,
        }),
      );
      continue;
    }
    if (name === "302_baichuan_med" && AI302_API_KEY && AI302_BASE_URL) {
      providers.push(
        new OpenAICompatibleParamModelProvider({
          name: "302_baichuan_med",
          baseUrl: AI302_BASE_URL,
          apiKey: AI302_API_KEY,
          model: AI302_BAICHUAN_MED_MODEL,
          supportsJsonMode: false,
          maxSourceItems: 5,
          maxSourceChars: 1200,
          includeSystemPrompt: false,
        }),
      );
      continue;
    }
    if (name === "302_wisediag" && AI302_API_KEY && AI302_BASE_URL) {
      providers.push(
        new OpenAICompatibleParamModelProvider({
          name: "302_wisediag",
          baseUrl: AI302_BASE_URL,
          apiKey: AI302_API_KEY,
          model: AI302_WISEDIAG_MODEL,
          supportsJsonMode: false,
          maxSourceItems: 3,
          maxSourceChars: 700,
          includeSystemPrompt: false,
        }),
      );
      continue;
    }
    if (name === "qwen" && QWEN_API_KEY && QWEN_BASE_URL) {
      providers.push(
        new OpenAICompatibleParamModelProvider({
          name: "qwen",
          baseUrl: QWEN_BASE_URL,
          apiKey: QWEN_API_KEY,
          model: QWEN_MODEL,
          supportsJsonMode: true,
          temperature: 0.1,
          maxSourceItems: 8,
          maxSourceChars: 1800,
        }),
      );
      continue;
    }
    if (name === "rule_based") {
      providers.push(new RuleBasedParamModelProvider());
      continue;
    }
  }

  if (providers.length === 0) {
    providers.push(new RuleBasedParamModelProvider());
  }

  return providers;
};
