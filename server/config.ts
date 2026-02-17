import path from "path";

const parseNumber = (value: string | undefined, fallback: number) => {
  if (!value) return fallback;
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
};

const parseBoolean = (value: string | undefined, fallback: boolean) => {
  if (value == null) return fallback;
  return value === "true";
};

const parseCsv = (value: string | undefined, fallback: string[]) => {
  if (!value) return fallback;
  return value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
};

export const UPLOAD_DIR =
  process.env.UPLOAD_DIR ?? path.resolve(process.cwd(), "uploads");

// Base64 adds ~33% overhead, but we upload as multipart. Keep strict limits anyway.
export const MAX_PDF_UPLOAD_BYTES = parseNumber(
  process.env.MAX_PDF_UPLOAD_BYTES,
  15 * 1024 * 1024
);

export const AUTH_REQUIRED =
  process.env.AUTH_REQUIRED != null
    ? process.env.AUTH_REQUIRED === "true"
    : process.env.NODE_ENV === "production";

export const DEFAULT_TENANT_NAME = process.env.DEFAULT_TENANT_NAME ?? "Default Tenant";
export const ANALYSIS_SOURCE_LIMIT = parseNumber(process.env.ANALYSIS_SOURCE_LIMIT, 8);
export const ANALYSIS_MODEL_PROVIDERS = parseCsv(process.env.ANALYSIS_MODEL_PROVIDERS, [
  "openai",
  "302_baichuan_med",
  "302_wisediag",
  "qwen",
  "rule_based"
]);
export const OPENAI_BASE_URL = process.env.OPENAI_BASE_URL ?? "https://api.openai.com/v1";
export const OPENAI_MODEL = process.env.OPENAI_MODEL ?? "gpt-4.1-mini";
export const OPENAI_API_KEY = process.env.OPENAI_API_KEY;

// 302.ai medical models (OpenAI-compatible).
// 302 servers: https://api.302.ai/v1 (official), https://api.302ai.cn/v1 (CN relay).
export const AI302_BASE_URL = process.env.AI302_BASE_URL ?? "https://api.302.ai/v1";
export const AI302_API_KEY = process.env.AI302_API_KEY;
export const AI302_BAICHUAN_MED_MODEL =
  process.env.AI302_BAICHUAN_MED_MODEL ?? "Baichuan-M2-Plus";
export const AI302_WISEDIAG_MODEL = process.env.AI302_WISEDIAG_MODEL ?? "zzkj-think";

// Alibaba Qwen (OpenAI-compatible if using compatible-mode gateway).
export const QWEN_BASE_URL =
  process.env.QWEN_BASE_URL ?? "https://dashscope.aliyuncs.com/compatible-mode/v1";
export const QWEN_API_KEY = process.env.QWEN_API_KEY;
export const QWEN_MODEL = process.env.QWEN_MODEL ?? "qwen3-max";

// AMiner paper QA search (source provider).
export const AMINER_BASE_URL =
  process.env.AMINER_BASE_URL ??
  "https://datacenter.aminer.cn/gateway/open_platform/api/paper/qa/search";
export const AMINER_API_KEY = process.env.AMINER_API_KEY;
export const AMINER_USER_ID = process.env.AMINER_USER_ID ?? "bioval";
export const BOCHA_BASE_URL = process.env.BOCHA_BASE_URL ?? "https://api.bochaai.com/v1/web-search";
export const BOCHA_API_KEY = process.env.BOCHA_API_KEY;
export const ANALYSIS_ENABLE_PENDING_PARAM_CANDIDATES = parseBoolean(
  process.env.ANALYSIS_ENABLE_PENDING_PARAM_CANDIDATES,
  true
);
