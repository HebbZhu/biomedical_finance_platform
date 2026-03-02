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

const normalizeTrustLevel = (
  value: string | undefined,
): "strict" | "standard" | "relaxed" => {
  if (value === "strict" || value === "standard" || value === "relaxed")
    return value;
  return "standard";
};

export const UPLOAD_DIR =
  process.env.UPLOAD_DIR ?? path.resolve(process.cwd(), "uploads");

// Base64 adds ~33% overhead, but we upload as multipart. Keep strict limits anyway.
export const MAX_PDF_UPLOAD_BYTES = parseNumber(
  process.env.MAX_PDF_UPLOAD_BYTES,
  15 * 1024 * 1024,
);

export const AUTH_REQUIRED =
  process.env.AUTH_REQUIRED != null
    ? process.env.AUTH_REQUIRED === "true"
    : process.env.NODE_ENV === "production";

export const DEFAULT_TENANT_NAME =
  process.env.DEFAULT_TENANT_NAME ?? "Default Tenant";
export const FOUNDER_EMAILS = parseCsv(process.env.FOUNDER_EMAILS, []).map(
  (email) => email.toLowerCase(),
);
export const ANALYSIS_SOURCE_LIMIT = parseNumber(
  process.env.ANALYSIS_SOURCE_LIMIT,
  8,
);
export const ANALYSIS_MODEL_PROVIDERS = parseCsv(
  process.env.ANALYSIS_MODEL_PROVIDERS,
  ["openai", "302_baichuan_med", "302_wisediag", "qwen", "rule_based"],
);
export const OPENAI_BASE_URL =
  process.env.OPENAI_BASE_URL ?? "https://api.openai.com/v1";
export const OPENAI_MODEL = process.env.OPENAI_MODEL ?? "gpt-4.1-mini";
export const OPENAI_API_KEY = process.env.OPENAI_API_KEY;

// 302.ai medical models (OpenAI-compatible).
// 302 servers: https://api.302.ai/v1 (official), https://api.302ai.cn/v1 (CN relay).
export const AI302_BASE_URL =
  process.env.AI302_BASE_URL ?? "https://api.302.ai/v1";
export const AI302_API_KEY = process.env.AI302_API_KEY;
export const AI302_BAICHUAN_MED_MODEL =
  process.env.AI302_BAICHUAN_MED_MODEL ?? "Baichuan-M2-Plus";
export const AI302_WISEDIAG_MODEL =
  process.env.AI302_WISEDIAG_MODEL ?? "zzkj-think";

// Alibaba Qwen (OpenAI-compatible if using compatible-mode gateway).
export const QWEN_BASE_URL =
  process.env.QWEN_BASE_URL ??
  "https://dashscope.aliyuncs.com/compatible-mode/v1";
export const QWEN_API_KEY = process.env.QWEN_API_KEY;
export const QWEN_MODEL = process.env.QWEN_MODEL ?? "qwen3-max";

// AMiner paper QA search (source provider).
export const AMINER_BASE_URL =
  process.env.AMINER_BASE_URL ??
  "https://datacenter.aminer.cn/gateway/open_platform/api/paper/qa/search";
export const AMINER_API_KEY = process.env.AMINER_API_KEY;
export const AMINER_USER_ID = process.env.AMINER_USER_ID ?? "bioval";
export const BOCHA_BASE_URL =
  process.env.BOCHA_BASE_URL ?? "https://api.bochaai.com/v1/web-search";
export const BOCHA_API_KEY = process.env.BOCHA_API_KEY;
export const ANALYSIS_ENABLE_PENDING_PARAM_CANDIDATES = parseBoolean(
  process.env.ANALYSIS_ENABLE_PENDING_PARAM_CANDIDATES,
  true,
);

// Aliyun Market company full profile API (APPCODE auth).
export const ALIYUN_BIZ_API_ENDPOINT =
  process.env.ALIYUN_BIZ_API_ENDPOINT ??
  "https://sdcomall.market.alicloudapi.com/company_full/query";
export const ALIYUN_BIZ_API_APPCODE =
  process.env.ALIYUN_BIZ_API_APPCODE ?? process.env.ALIYUN_APPCODE;
export const ALIYUN_BIZ_API_TIMEOUT_MS = parseNumber(
  process.env.ALIYUN_BIZ_API_TIMEOUT_MS,
  30000,
);
export const ALIYUN_BIZ_API_MAX_RETRIES = parseNumber(
  process.env.ALIYUN_BIZ_API_MAX_RETRIES,
  2,
);
export const ENTITY_REVIEW_CONFIDENCE_THRESHOLD = parseNumber(
  process.env.ENTITY_REVIEW_CONFIDENCE_THRESHOLD,
  0.85,
);
export const DISCLOSURE_DATA_QUALITY_THRESHOLD = parseNumber(
  process.env.DISCLOSURE_DATA_QUALITY_THRESHOLD,
  0.75,
);
export const COMPANY_ALIAS_WHITELIST_PATH =
  process.env.COMPANY_ALIAS_WHITELIST_PATH ??
  path.resolve(
    process.cwd(),
    "server/data/entity-resolution/alias_whitelist.csv",
  );
export const COMPANY_ALIAS_CONFLICT_PATH =
  process.env.COMPANY_ALIAS_CONFLICT_PATH ??
  path.resolve(
    process.cwd(),
    "server/data/entity-resolution/conflict_aliases.csv",
  );

// IE extractor shadow integration.
export const IE_EXTRACTOR_BASE_URL =
  process.env.IE_EXTRACTOR_BASE_URL ?? "http://localhost:8004";
export const IE_EXTRACTOR_TIMEOUT_MS = parseNumber(
  process.env.IE_EXTRACTOR_TIMEOUT_MS,
  15000,
);
export const IE_EXTRACTOR_SHADOW_ENABLED = parseBoolean(
  process.env.IE_EXTRACTOR_SHADOW_ENABLED,
  false,
);
export const IE_EXTRACTOR_SHADOW_MAX_ITEMS = parseNumber(
  process.env.IE_EXTRACTOR_SHADOW_MAX_ITEMS,
  8,
);
export const MICROSERVICE_TRUST_ENABLED = parseBoolean(
  process.env.MICROSERVICE_TRUST_ENABLED,
  true,
);
export const MICROSERVICE_TRUST_CLIENT_ID =
  process.env.MICROSERVICE_TRUST_CLIENT_ID ?? "biomed-platform-server";
export const MICROSERVICE_TRUST_ORGANIZATION =
  process.env.MICROSERVICE_TRUST_ORGANIZATION ?? "default";
export const MICROSERVICE_TRUST_ENVIRONMENT =
  process.env.MICROSERVICE_TRUST_ENVIRONMENT ??
  process.env.NODE_ENV ??
  "development";
export const MICROSERVICE_TRUST_LEVEL = normalizeTrustLevel(
  process.env.MICROSERVICE_TRUST_LEVEL,
);
export const MICROSERVICE_TRUST_HANDSHAKE_TIMEOUT_MS = parseNumber(
  process.env.MICROSERVICE_TRUST_HANDSHAKE_TIMEOUT_MS,
  5000,
);
export const MICROSERVICE_TRUST_SESSION_REUSE_SAFETY_MS = parseNumber(
  process.env.MICROSERVICE_TRUST_SESSION_REUSE_SAFETY_MS,
  5000,
);
export const MICROSERVICE_TRUST_PIN_POLICY_JSON =
  process.env.MICROSERVICE_TRUST_PIN_POLICY_JSON ??
  '{"default":{"default":{"development":{"trustLevel":"standard","keys":{"local-dev-k1":"local-dev-secret-change-me"}}}}}';
export const IE_EXTRACTOR_TRUST_ENABLED = parseBoolean(
  process.env.IE_EXTRACTOR_TRUST_ENABLED,
  true,
);
export const IE_EXTRACTOR_TRUST_CLIENT_ID =
  process.env.IE_EXTRACTOR_TRUST_CLIENT_ID ?? "biomed-platform-server";
export const IE_EXTRACTOR_TRUST_ORGANIZATION =
  process.env.IE_EXTRACTOR_TRUST_ORGANIZATION ?? "default";
export const IE_EXTRACTOR_TRUST_ENVIRONMENT =
  process.env.IE_EXTRACTOR_TRUST_ENVIRONMENT ??
  process.env.NODE_ENV ??
  "development";
export const IE_EXTRACTOR_TRUST_LEVEL = normalizeTrustLevel(
  process.env.IE_EXTRACTOR_TRUST_LEVEL,
);
export const IE_EXTRACTOR_TRUST_PIN_POLICY_JSON =
  process.env.IE_EXTRACTOR_TRUST_PIN_POLICY_JSON ??
  '{"default":{"development":{"trustLevel":"standard","keys":{"local-dev-k1":"local-dev-secret-change-me"}}}}';
export const IE_EXTRACTOR_TRUST_HANDSHAKE_TIMEOUT_MS = parseNumber(
  process.env.IE_EXTRACTOR_TRUST_HANDSHAKE_TIMEOUT_MS,
  5000,
);
export const IE_EXTRACTOR_TRUST_SESSION_REUSE_SAFETY_MS = parseNumber(
  process.env.IE_EXTRACTOR_TRUST_SESSION_REUSE_SAFETY_MS,
  5000,
);

export const CLINICALTRIALS_INGESTION_BASE_URL =
  process.env.CLINICALTRIALS_INGESTION_BASE_URL ?? "http://localhost:8010";
export const CLINICALTRIALS_INGESTION_TIMEOUT_MS = parseNumber(
  process.env.CLINICALTRIALS_INGESTION_TIMEOUT_MS,
  30000,
);
export const STORAGE_SERVICE_BASE_URL =
  process.env.STORAGE_SERVICE_BASE_URL ?? "http://localhost:8011";
export const STORAGE_SERVICE_TIMEOUT_MS = parseNumber(
  process.env.STORAGE_SERVICE_TIMEOUT_MS,
  30000,
);
export const OPENFDA_INGESTION_BASE_URL =
  process.env.OPENFDA_INGESTION_BASE_URL ?? "http://localhost:8012";
export const PUBMED_INGESTION_BASE_URL =
  process.env.PUBMED_INGESTION_BASE_URL ?? "http://localhost:8013";
export const OPENTARGETS_INGESTION_BASE_URL =
  process.env.OPENTARGETS_INGESTION_BASE_URL ?? "http://localhost:8014";
export const CHEMBL_INGESTION_BASE_URL =
  process.env.CHEMBL_INGESTION_BASE_URL ?? "http://localhost:8015";
export const EPIDB_INGESTION_BASE_URL =
  process.env.EPIDB_INGESTION_BASE_URL ?? "http://localhost:8016";
export const TIER1_INGESTION_TIMEOUT_MS = parseNumber(
  process.env.TIER1_INGESTION_TIMEOUT_MS,
  30000,
);
