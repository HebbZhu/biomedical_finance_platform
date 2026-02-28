import {
  ANALYSIS_MODEL_PROVIDERS,
  AI302_API_KEY,
  AI302_BASE_URL,
  AI302_BAICHUAN_MED_MODEL,
  AI302_WISEDIAG_MODEL,
  AMINER_API_KEY,
  BOCHA_API_KEY,
  OPENAI_API_KEY,
  OPENAI_MODEL,
  QWEN_API_KEY,
  QWEN_MODEL,
} from "../config";

export type AnalysisPlan = {
  company_name: string;
  region: "GLOBAL" | "US" | "CN";
  sources: Array<{
    provider: string;
    request_preview: string;
    enabled: boolean;
    reason?: string;
  }>;
  models: Array<{
    provider: string;
    model?: string;
    enabled: boolean;
    reason?: string;
  }>;
};

export const buildAnalysisPlan = (args: {
  companyName: string;
  region: "GLOBAL" | "US" | "CN";
}): AnalysisPlan => {
  const company = args.companyName;

  const sources: AnalysisPlan["sources"] = [
    {
      provider: "aminer_paper_qa",
      request_preview: `POST AMiner paper QA search query="${company} clinical trial pipeline"`,
      enabled: Boolean(AMINER_API_KEY),
      reason: AMINER_API_KEY ? undefined : "AMINER_API_KEY not set",
    },
    {
      provider: "bocha_web_search",
      request_preview: `POST bocha web search query="${company} biotech pipeline clinical trial"`,
      enabled: Boolean(BOCHA_API_KEY),
      reason: BOCHA_API_KEY ? undefined : "BOCHA_API_KEY not set",
    },
    {
      provider: "pubmed_epidemiology",
      request_preview: `GET PubMed query="<pipeline + indication> epidemiology prevalence treated population"`,
      enabled: true,
    },
    {
      provider: "wikipedia",
      request_preview: `GET wikipedia summary query="<indication or company>"`,
      enabled: true,
    },
    {
      provider: "clinicaltrials",
      request_preview: `GET clinicaltrials.gov studies query.term="<company or pipeline + indication>"`,
      enabled: true,
    },
  ];

  const modelByProvider: Record<string, AnalysisPlan["models"][number]> = {
    qwen: {
      provider: "qwen",
      model: QWEN_MODEL,
      enabled: Boolean(QWEN_API_KEY),
      reason: QWEN_API_KEY ? undefined : "QWEN_API_KEY not set",
    },
    openai: {
      provider: "openai",
      model: OPENAI_MODEL,
      enabled: Boolean(OPENAI_API_KEY),
      reason: OPENAI_API_KEY ? undefined : "OPENAI_API_KEY not set",
    },
    "302_baichuan_med": {
      provider: "302_baichuan_med",
      model: AI302_BAICHUAN_MED_MODEL,
      enabled: Boolean(AI302_API_KEY && AI302_BASE_URL),
      reason:
        AI302_API_KEY && AI302_BASE_URL
          ? undefined
          : "AI302_API_KEY/AI302_BASE_URL not set",
    },
    "302_wisediag": {
      provider: "302_wisediag",
      model: AI302_WISEDIAG_MODEL,
      enabled: Boolean(AI302_API_KEY && AI302_BASE_URL),
      reason:
        AI302_API_KEY && AI302_BASE_URL
          ? undefined
          : "AI302_API_KEY/AI302_BASE_URL not set",
    },
    rule_based: {
      provider: "rule_based",
      model: "fallback-template",
      enabled: true,
    },
  };

  const models: AnalysisPlan["models"] = ANALYSIS_MODEL_PROVIDERS.map(
    (provider) => {
      return (
        modelByProvider[provider] ?? {
          provider,
          enabled: false,
          reason: `Unknown provider "${provider}"`,
        }
      );
    },
  );

  return {
    company_name: company,
    region: args.region,
    sources,
    models,
  };
};
