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
import type {
  CompanyAnalysisDraft,
  ModelExtraction,
  ModelPromptPreview,
  ModelProvider,
  SourceMaterial,
} from "./types";

const truncate = (text: string, max: number) =>
  text.length <= max ? text : `${text.slice(0, max)}...`;

const normalizeBaseUrl = (baseUrl: string) => baseUrl.replace(/\/+$/, "");

const parseJsonObjectLoose = (raw: string) => {
  const tryParse = (value: string) => JSON.parse(value);

  try {
    return tryParse(raw);
  } catch {
    // continue
  }

  const fencedMatch = raw.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fencedMatch?.[1]) {
    try {
      return tryParse(fencedMatch[1].trim());
    } catch {
      // continue
    }
  }

  const start = raw.indexOf("{");
  if (start < 0) {
    throw new Error("Model response is not valid JSON");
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
    throw new Error("Model response is not valid JSON");
  }

  return tryParse(raw.slice(start, end + 1));
};

const defaultDraft = (
  companyName: string,
  note: string,
): CompanyAnalysisDraft => ({
  company_name: companyName,
  summary: note,
  financials: {
    cash_equivalents: 0,
    total_debt: 0,
    shares_outstanding: 0,
  },
  platform: {
    value: 0,
    description: "No platform details available from current sources.",
  },
  pipelines: [
    {
      name: "Lead Asset",
      indications: [
        {
          name: "NSCLC",
          phase: "Phase 2",
          params: {
            pos_p1: 0.6,
            pos_p2: 0.4,
            pos_p3: 0.6,
            pos_nda: 0.9,
          },
          ai_analysis: {
            summary: note,
            confidence: 0.35,
            source: "rule_based",
            reasoning:
              "Insufficient structured source data; generated conservative defaults.",
          },
        },
      ],
    },
  ],
});

type PromptProfile = {
  focus: string;
  sections: string[];
  constraints: string[];
  providerNotes: string[];
};

const PROMPT_PROFILES: Record<string, PromptProfile> = {
  openai: {
    focus:
      "balanced extraction across finance, platform and pipeline assumptions",
    sections: [
      "company_profile",
      "financials_cash_debt_shares",
      "platform_value_method",
      "pipeline_indication_phase",
      "valuation_parameters",
    ],
    constraints: [
      "Prefer directly cited numeric values over inferred ranges",
      "When signals conflict, preserve all candidates in reasoning text",
    ],
    providerNotes: ["High precision JSON schema adherence required"],
  },
  qwen: {
    focus: "public filing + CN/US bilingual biotech signal aggregation",
    sections: [
      "company_profile_cn_en",
      "financials_cash_debt_shares",
      "pipeline_indication_phase",
      "market_and_patient_context",
      "valuation_parameters",
    ],
    constraints: [
      "If source language is Chinese, keep entity names in original Chinese",
      "Do not fabricate ticker/financial values",
    ],
    providerNotes: [
      "Bilingual evidence extraction encouraged when source supports it",
    ],
  },
  "302_wisediag": {
    focus:
      "medical indication accuracy and clinical-development signal extraction",
    sections: [
      "pipeline_indication_phase",
      "disease_epidemiology_patient_pool",
      "clinical_trial_signal",
      "valuation_parameters",
    ],
    constraints: [
      "Prioritize medical evidence over business commentary",
      "Only output numeric assumptions when text evidence exists",
    ],
    providerNotes: [
      "Keep payload concise to satisfy 302 model parameter limits",
    ],
  },
  "302_baichuan_med": {
    focus: "medical/biological mechanism and indication relevance extraction",
    sections: [
      "pipeline_indication_phase",
      "disease_epidemiology_patient_pool",
      "treatment_landscape",
      "valuation_parameters",
    ],
    constraints: [
      "Return empty/0 rather than guessing unsupported numbers",
      "Keep ai_analysis reasoning explicit when evidence is weak",
    ],
    providerNotes: ["Use compact prompt; avoid long system role payload"],
  },
  rule_based: {
    focus: "fallback template generation when external models fail",
    sections: ["fallback_defaults"],
    constraints: ["No external inference"],
    providerNotes: ["Deterministic output only"],
  },
};

const buildCompanyAnalysisPrompt = (args: {
  providerName: string;
  companyName: string;
  materials: SourceMaterial[];
  maxSourceItems: number;
  maxSourceChars: number;
}) => {
  const profile = PROMPT_PROFILES[args.providerName] ?? PROMPT_PROFILES.openai;
  const systemPrompt =
    "You extract biotech valuation-relevant structured data. Return strict JSON only.";

  const selectedSources = args.materials.slice(
    0,
    Math.max(1, args.maxSourceItems),
  );
  const normalizedSources = selectedSources.map((material) => ({
    title: material.title,
    provider: material.provider,
    source: material.sourceRef,
    source_type: material.sourceType,
    published_year: material.publishedYear,
    query_id: material.queryId,
    query_intent: material.queryIntent,
    pipeline_name: material.pipelineName,
    indication_name: material.indicationName,
    content: truncate(material.content, Math.max(200, args.maxSourceChars)),
  }));

  const userPrompt = {
    task: "Build company analysis draft for valuation prefill.",
    company_name: args.companyName,
    prompt_profile: {
      focus: profile.focus,
      sections: profile.sections,
      provider_notes: profile.providerNotes,
    },
    output_schema: {
      company_name: "string",
      summary: "string",
      financials: {
        cash_equivalents: "number",
        total_debt: "number",
        shares_outstanding: "number",
      },
      platform: {
        value: "number",
        description: "string",
        valuation_method: "string?",
        reference_range: "string?",
      },
      pipelines: [
        {
          name: "string",
          indications: [
            {
              name: "string",
              phase: "Preclinical|Phase 1|Phase 2|Phase 3|NDA|Marketed",
              params: {
                target_patients: "number?",
                price_per_patient: "number?",
                peak_market_share: "number?",
                pos_p1: "number?",
                pos_p2: "number?",
                pos_p3: "number?",
                pos_nda: "number?",
                cost_p1: "number?",
                cost_p2: "number?",
                cost_p3: "number?",
                cost_nda: "number?",
              },
              ai_analysis: {
                summary: "string",
                confidence: "0-1 number",
                source: "string",
                reasoning: "string",
              },
            },
          ],
        },
      ],
    },
    constraints: [
      "Only use provided sources.",
      "If unknown, set numeric fields to 0 and explain uncertainty in ai_analysis.reasoning.",
      "Return JSON object, no markdown.",
      ...profile.constraints,
    ],
    sources: normalizedSources,
  };

  return {
    systemPrompt,
    promptScope: profile,
    userPromptObject: userPrompt,
    userPromptText: JSON.stringify(userPrompt),
  };
};

class RuleBasedModelProvider implements ModelProvider {
  name = "rule_based";

  getPromptPreview(args: {
    companyName: string;
    materials: SourceMaterial[];
  }): ModelPromptPreview {
    return {
      provider: this.name,
      model: "deterministic-template",
      endpoint: "internal://rule_based",
      system_prompt: "Deterministic fallback (no external LLM request).",
      prompt_scope: {
        focus: PROMPT_PROFILES.rule_based.focus,
        sections: PROMPT_PROFILES.rule_based.sections,
        constraints: PROMPT_PROFILES.rule_based.constraints,
      },
      user_prompt: JSON.stringify({
        task: "rule_based_default_draft",
        company_name: args.companyName,
        source_count: args.materials.length,
      }),
      source_list: args.materials.map((material) => ({
        title: material.title,
        provider: material.provider,
        source_ref: material.sourceRef,
        source_type: material.sourceType,
        published_year: material.publishedYear,
        content_preview: truncate(material.content, 600),
      })),
    };
  }

  async extract(args: { companyName: string; materials: SourceMaterial[] }) {
    const materialHints = args.materials
      .map((m) => String((m as { content?: unknown })?.content ?? "").toLowerCase())
      .join("\n");
    const likelyOncology =
      materialHints.includes("oncology") || materialHints.includes("cancer");

    const draft = defaultDraft(
      args.companyName,
      args.materials.length > 0
        ? `Generated from ${args.materials.length} public sources.`
        : "No external sources returned; used default template.",
    );

    if (!likelyOncology) {
      draft.pipelines[0].indications[0].name = "Rheumatoid Arthritis";
    }

    return {
      provider: this.name,
      confidence: args.materials.length > 0 ? 0.55 : 0.35,
      draft,
      reasoning: "Deterministic extraction fallback.",
      requestPreview: JSON.stringify({
        provider: this.name,
        mode: "internal_fallback",
        source_count: args.materials.length,
      }),
      rawOutput: JSON.stringify(draft),
      parseStatus: "parsed",
      requestSnapshot: {
        provider: this.name,
        mode: "internal_fallback",
        company_name: args.companyName,
        source_count: args.materials.length,
      },
      responseSnapshot: draft,
    } satisfies ModelExtraction;
  }

  async complete(args: {
    prompt: string;
    maxTokens?: number;
    temperature?: number;
  }): Promise<{ text: string }> {
    return {
      text: `Rule-based fallback response. Prompt preview: ${truncate(args.prompt, 280)}`,
    };
  }
}

class OpenAICompatibleModelProvider implements ModelProvider {
  name: string;
  private baseUrl: string;
  private apiKey: string;
  private model: string;
  private supportsJsonMode: boolean;
  private temperature?: number;
  private maxSourceItems: number;
  private maxSourceChars: number;
  private confidenceScore: number;
  private includeSystemPrompt: boolean;

  constructor(args: {
    name: string;
    baseUrl: string;
    apiKey: string;
    model: string;
    supportsJsonMode?: boolean;
    temperature?: number;
    maxSourceItems?: number;
    maxSourceChars?: number;
    confidenceScore?: number;
    includeSystemPrompt?: boolean;
  }) {
    this.name = args.name;
    this.baseUrl = normalizeBaseUrl(args.baseUrl);
    this.apiKey = args.apiKey;
    this.model = args.model;
    this.supportsJsonMode = args.supportsJsonMode ?? true;
    this.temperature = args.temperature;
    this.maxSourceItems = args.maxSourceItems ?? 8;
    this.maxSourceChars = args.maxSourceChars ?? 2000;
    this.confidenceScore = args.confidenceScore ?? 0.72;
    this.includeSystemPrompt = args.includeSystemPrompt ?? true;
  }

  private buildRequest(args: {
    companyName: string;
    materials: SourceMaterial[];
    model: string;
    baseUrl?: string;
  }) {
    const prompt = buildCompanyAnalysisPrompt({
      providerName: this.name,
      companyName: args.companyName,
      materials: args.materials,
      maxSourceItems: this.maxSourceItems,
      maxSourceChars: this.maxSourceChars,
    });

    const messages = this.includeSystemPrompt
      ? [
          { role: "system", content: prompt.systemPrompt },
          { role: "user", content: prompt.userPromptText },
        ]
      : [
          {
            role: "user",
            content: `${prompt.systemPrompt}\n\n${prompt.userPromptText}`,
          },
        ];

    const baseUrl = normalizeBaseUrl(args.baseUrl ?? this.baseUrl);

    const requestBody: any = {
      model: args.model,
      messages,
    };

    if (typeof this.temperature === "number") {
      requestBody.temperature = this.temperature;
    }
    if (this.supportsJsonMode) {
      requestBody.response_format = { type: "json_object" };
    }

    return {
      endpoint: `${baseUrl}/chat/completions`,
      requestBody,
      prompt,
    };
  }

  private buildFallbackRequest(args: {
    companyName: string;
    materials: SourceMaterial[];
    model: string;
    baseUrl?: string;
  }) {
    const baseUrl = normalizeBaseUrl(args.baseUrl ?? this.baseUrl);
    const profile = PROMPT_PROFILES[this.name] ?? PROMPT_PROFILES.openai;
    const systemPrompt =
      "Extract biotech valuation inputs from provided sources. Return one JSON object only.";
    const compactPayload = {
      company_name: args.companyName,
      focus: profile.focus,
      sections: profile.sections,
      required_fields: [
        "company_name",
        "summary",
        "financials.cash_equivalents",
        "financials.total_debt",
        "financials.shares_outstanding",
        "platform.value",
        "platform.description",
        "pipelines[].name",
        "pipelines[].indications[].name",
        "pipelines[].indications[].phase",
        "pipelines[].indications[].params",
      ],
      constraints: [
        "If unknown, use 0 for numeric fields.",
        "Do not output markdown.",
        "Do not include explanation outside JSON.",
      ],
      sources: args.materials.slice(0, 4).map((material) => ({
        title: material.title,
        source: material.sourceRef,
        content: truncate(material.content, 800),
      })),
    };

    return {
      endpoint: `${baseUrl}/chat/completions`,
      requestBody: {
        model: args.model,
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
      },
    };
  }

  private buildJsonRepairRequest(args: {
    companyName: string;
    rawOutput: string;
    model: string;
    baseUrl?: string;
  }) {
    const baseUrl = normalizeBaseUrl(args.baseUrl ?? this.baseUrl);
    return {
      endpoint: `${baseUrl}/chat/completions`,
      requestBody: {
        model: args.model,
        messages: this.includeSystemPrompt
          ? [
              {
                role: "system",
                content:
                  "Rewrite the provided text into one valid JSON object only. No markdown. No extra text.",
              },
              {
                role: "user",
                content: JSON.stringify({
                  company_name: args.companyName,
                  required_schema: {
                    company_name: "string",
                    summary: "string",
                    financials: {
                      cash_equivalents: "number",
                      total_debt: "number",
                      shares_outstanding: "number",
                    },
                    platform: {
                      value: "number",
                      description: "string",
                      valuation_method: "string?",
                      reference_range: "string?",
                    },
                    pipelines: [
                      {
                        name: "string",
                        indications: [
                          {
                            name: "string",
                            phase:
                              "Preclinical|Phase 1|Phase 2|Phase 3|NDA|Marketed",
                            params: "object",
                            ai_analysis: "object",
                          },
                        ],
                      },
                    ],
                  },
                  raw_output: truncate(args.rawOutput, 5000),
                }),
              },
            ]
          : [
              {
                role: "user",
                content: JSON.stringify({
                  instruction:
                    "Rewrite the provided text into one valid JSON object only. No markdown. No extra text.",
                  company_name: args.companyName,
                  raw_output: truncate(args.rawOutput, 5000),
                }),
              },
            ],
      },
    };
  }

  private async sendRequest(args: { endpoint: string; requestBody: any }) {
    const response = await fetch(args.endpoint, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(args.requestBody),
    });

    if (!response.ok) {
      const text = await response.text();
      let normalizedError = text;
      try {
        const parsed = JSON.parse(text);
        const apiErr = parsed?.error;
        if (apiErr) {
          normalizedError = JSON.stringify({
            error: {
              err_code: apiErr.err_code,
              message: apiErr.message,
              message_cn: apiErr.message_cn,
              type: apiErr.type,
            },
          });
        }
      } catch {
        // keep raw text
      }
      const error = new Error(
        `${this.name} request failed: ${response.status} ${normalizedError}`,
      ) as Error & {
        status?: number;
      };
      error.status = response.status;
      throw error;
    }

    return (await response.json()) as any;
  }

  getPromptPreview(args: {
    companyName: string;
    materials: SourceMaterial[];
  }): ModelPromptPreview {
    const built = this.buildRequest({ ...args, model: this.model });
    return {
      provider: this.name,
      model: this.model,
      endpoint: built.endpoint,
      system_prompt: built.prompt.systemPrompt,
      user_prompt: built.prompt.userPromptText,
      prompt_scope: {
        focus: built.prompt.promptScope.focus,
        sections: built.prompt.promptScope.sections,
        constraints: built.prompt.promptScope.constraints,
      },
      source_list: built.prompt.userPromptObject.sources.map((source: any) => ({
        title: String(source.title ?? ""),
        provider: source.provider ? String(source.provider) : undefined,
        source_ref: String(source.source ?? ""),
        source_type: source.source_type,
        published_year:
          typeof source.published_year === "number"
            ? source.published_year
            : undefined,
        query_id: source.query_id ? String(source.query_id) : undefined,
        query_intent: source.query_intent
          ? (String(source.query_intent) as any)
          : undefined,
        pipeline_name: source.pipeline_name
          ? String(source.pipeline_name)
          : undefined,
        indication_name: source.indication_name
          ? String(source.indication_name)
          : undefined,
        content_preview: String(source.content ?? ""),
      })),
    };
  }

  private getModelCandidates() {
    if (this.name !== "302_wisediag") {
      return [this.model];
    }

    const fallbackModels = ["zzkj-think", "zzkj", "zzkj-lite", "zzkj-genetics"];
    const seen = new Set<string>();
    const candidates: string[] = [];
    for (const item of [this.model, ...fallbackModels]) {
      const model = String(item || "").trim();
      if (!model || seen.has(model)) continue;
      seen.add(model);
      candidates.push(model);
    }
    return candidates;
  }

  private getBaseUrlCandidates() {
    if (!this.name.startsWith("302_")) {
      return [this.baseUrl];
    }

    const fallback = "https://api.302ai.cn/v1";
    const seen = new Set<string>();
    const candidates: string[] = [];
    for (const item of [this.baseUrl, fallback]) {
      const normalized = normalizeBaseUrl(item);
      if (!normalized || seen.has(normalized)) continue;
      seen.add(normalized);
      candidates.push(normalized);
    }
    return candidates;
  }

  async extract(args: { companyName: string; materials: SourceMaterial[] }) {
    const modelCandidates = this.getModelCandidates();
    const baseUrlCandidates = this.getBaseUrlCandidates();
    const requestAttempts: Array<{
      model: string;
      base_url: string;
      mode: "primary" | "compact_fallback";
    }> = [];
    let payload: any;
    let built: ReturnType<
      OpenAICompatibleModelProvider["buildRequest"]
    > | null = null;
    let selectedModel = this.model;
    let selectedBaseUrl = this.baseUrl;
    let lastError: unknown = null;

    for (const baseUrlCandidate of baseUrlCandidates) {
      for (const modelCandidate of modelCandidates) {
        const primaryRequest = this.buildRequest({
          ...args,
          model: modelCandidate,
          baseUrl: baseUrlCandidate,
        });
        requestAttempts.push({
          model: modelCandidate,
          base_url: baseUrlCandidate,
          mode: "primary",
        });

        try {
          payload = await this.sendRequest(primaryRequest);
          built = primaryRequest;
          selectedModel = modelCandidate;
          selectedBaseUrl = baseUrlCandidate;
          break;
        } catch (error) {
          lastError = error;
          const status = (error as { status?: number })?.status;
          const shouldRetryCompact =
            this.name.startsWith("302_") && status === 400;
          if (shouldRetryCompact) {
            requestAttempts.push({
              model: modelCandidate,
              base_url: baseUrlCandidate,
              mode: "compact_fallback",
            });
            try {
              payload = await this.sendRequest(
                this.buildFallbackRequest({
                  ...args,
                  model: modelCandidate,
                  baseUrl: baseUrlCandidate,
                }),
              );
              built = primaryRequest;
              selectedModel = modelCandidate;
              selectedBaseUrl = baseUrlCandidate;
              break;
            } catch (compactError) {
              lastError = compactError;
            }
          }
        }
      }
      if (payload) break;
    }

    if (!payload || !built) {
      throw (lastError as Error) ?? new Error(`${this.name} request failed`);
    }

    const requestSnapshot = {
      endpoint: built.endpoint,
      body: built.requestBody,
      attempts: requestAttempts,
    };

    const content = payload?.choices?.[0]?.message?.content;
    if (typeof content !== "string" || !content.trim()) {
      throw new Error("OpenAI response content is empty");
    }
    const rawOutput = content;

    let parsed: any;
    let parseStatus: "parsed" | "repaired" = "parsed";
    let repairedOutput: string | undefined;
    try {
      parsed = parseJsonObjectLoose(content);
    } catch {
      parseStatus = "repaired";
      const repairedPayload = await this.sendRequest(
        this.buildJsonRepairRequest({
          companyName: args.companyName,
          rawOutput: content,
          model: selectedModel,
          baseUrl: selectedBaseUrl,
        }),
      );
      const repairedContent = repairedPayload?.choices?.[0]?.message?.content;
      if (typeof repairedContent !== "string" || !repairedContent.trim()) {
        throw new Error("Model response is not valid JSON");
      }
      repairedOutput = repairedContent;
      parsed = parseJsonObjectLoose(repairedContent);
    }

    const draft: CompanyAnalysisDraft = {
      ...defaultDraft(args.companyName, "Generated by OpenAI model."),
      ...parsed,
      company_name: parsed?.company_name || args.companyName,
    };

    return {
      provider: this.name,
      confidence: this.confidenceScore,
      draft,
      reasoning: "OpenAI-compatible extraction from collected sources.",
      requestPreview: JSON.stringify({
        endpoint: built.endpoint,
        model: selectedModel,
        base_url: selectedBaseUrl,
        message_count: Array.isArray(built.requestBody?.messages)
          ? built.requestBody.messages.length
          : 0,
        source_count: built.prompt.userPromptObject.sources.length,
        includes_system_prompt: this.includeSystemPrompt,
        supports_json_mode: this.supportsJsonMode,
      }),
      rawOutput,
      repairedOutput,
      parseStatus,
      requestSnapshot,
      responseSnapshot: {
        raw_provider_payload: payload,
        raw_output_text: rawOutput,
        repaired_output_text: repairedOutput,
      },
    } satisfies ModelExtraction;
  }
}

export const getModelProviders = (providerNames: string[]): ModelProvider[] => {
  const providers: ModelProvider[] = [];

  for (const name of providerNames) {
    if (name === "openai" && OPENAI_API_KEY) {
      providers.push(
        new OpenAICompatibleModelProvider({
          name: "openai",
          baseUrl: OPENAI_BASE_URL,
          apiKey: OPENAI_API_KEY,
          model: OPENAI_MODEL,
          supportsJsonMode: true,
          temperature: 0.1,
          maxSourceItems: 8,
          maxSourceChars: 2000,
          confidenceScore: 0.74,
        }),
      );
      continue;
    }
    if (name === "302_baichuan_med" && AI302_API_KEY && AI302_BASE_URL) {
      providers.push(
        new OpenAICompatibleModelProvider({
          name: "302_baichuan_med",
          baseUrl: AI302_BASE_URL,
          apiKey: AI302_API_KEY,
          model: AI302_BAICHUAN_MED_MODEL,
          supportsJsonMode: false,
          maxSourceItems: 5,
          maxSourceChars: 1200,
          confidenceScore: 0.68,
          includeSystemPrompt: false,
        }),
      );
      continue;
    }
    if (name === "302_wisediag" && AI302_API_KEY && AI302_BASE_URL) {
      providers.push(
        new OpenAICompatibleModelProvider({
          name: "302_wisediag",
          baseUrl: AI302_BASE_URL,
          apiKey: AI302_API_KEY,
          model: AI302_WISEDIAG_MODEL,
          supportsJsonMode: false,
          maxSourceItems: 3,
          maxSourceChars: 700,
          confidenceScore: 0.7,
          includeSystemPrompt: false,
        }),
      );
      continue;
    }
    if ((name === "qwen" && QWEN_API_KEY && QWEN_BASE_URL) || (name === "openai" && OPENAI_API_KEY && OPENAI_BASE_URL?.includes("dashscope"))) {
      const apiKey = name === "openai" && OPENAI_API_KEY?.includes("dashscope") ? OPENAI_API_KEY : QWEN_API_KEY;
      const baseUrl = name === "openai" && OPENAI_API_KEY?.includes("dashscope") ? OPENAI_BASE_URL : QWEN_BASE_URL;
      const model = name === "openai" && OPENAI_API_KEY?.includes("dashscope") ? OPENAI_MODEL : QWEN_MODEL;
      providers.push(
        new OpenAICompatibleModelProvider({
          name: name === "openai" && OPENAI_API_KEY?.includes("dashscope") ? "qwen" : name,
          baseUrl: baseUrl || "",
          apiKey: apiKey || "",
          model: model || "",
          supportsJsonMode: true,
          temperature: 0.1,
          maxSourceItems: 8,
          maxSourceChars: 1800,
          confidenceScore: 0.73,
        }),
      );
      continue;
    }
    if (name === "rule_based") {
      providers.push(new RuleBasedModelProvider());
      continue;
    }
  }

  if (providers.length === 0) {
    providers.push(new RuleBasedModelProvider());
  }

  return providers;
};

export const getDefaultProvider = (): ModelProvider => {
  const providers = getModelProviders(["openai", "qwen", "302_baichuan_med", "302_wisediag", "rule_based"]);
  return providers[0] || new RuleBasedModelProvider();
};
