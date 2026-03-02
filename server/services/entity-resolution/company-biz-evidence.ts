import {
  ALIYUN_BIZ_API_APPCODE,
  ALIYUN_BIZ_API_ENDPOINT,
  ALIYUN_BIZ_API_MAX_RETRIES,
  ALIYUN_BIZ_API_TIMEOUT_MS,
} from "../../config";
import { CompanyAnchorInput } from "./types";

type JsonRecord = Record<string, unknown>;

export interface AliyunBizCompanyBase {
  companyName?: string;
  creditNo?: string;
  companyCode?: string;
  orgCode?: string;
  legalPerson?: string;
  establishDate?: string;
  companyStatus?: string;
  companyType?: string;
  province?: string;
  website?: string;
  stockCode?: string;
  isOnStock?: string;
}

export interface AliyunBizCompanyProfileResult {
  ok: boolean;
  request: {
    keyword: string;
    endpoint: string;
    retryCount: number;
  };
  api: {
    status?: number;
    success?: boolean;
    code?: number;
    msg?: string;
  };
  base?: AliyunBizCompanyBase;
  contact?: {
    phoneNumber?: string;
    email?: string;
    website?: string;
  };
  rawData?: JsonRecord;
  error?: string;
}

const RETRYABLE_HTTP_STATUS = new Set([408, 429, 500, 502, 503, 504]);
const ALIYUN_PROFILE_CACHE_TTL_MS = 24 * 60 * 60 * 1000;

type AliyunBizProfileCacheEntry = {
  expiresAt: number;
  value: AliyunBizCompanyProfileResult;
};

const aliyunBizProfileCache = new Map<string, AliyunBizProfileCacheEntry>();

const asRecord = (value: unknown): JsonRecord | null => {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as JsonRecord;
};

const readFirstString = (
  obj: JsonRecord | null,
  keys: string[],
): string | undefined => {
  if (!obj) return undefined;
  for (const key of keys) {
    const value = obj[key];
    if (value == null) continue;
    const text = String(value).trim();
    if (text) return text;
  }
  return undefined;
};

const toDomain = (input?: string): string | undefined => {
  if (!input) return undefined;
  const trimmed = input.trim().toLowerCase();
  if (!trimmed) return undefined;
  try {
    const url = trimmed.startsWith("http")
      ? new URL(trimmed)
      : new URL(`https://${trimmed}`);
    return url.hostname.replace(/^www\./, "");
  } catch {
    return trimmed.replace(/^www\./, "");
  }
};

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const toCacheKey = (keyword: string) => keyword.trim().toLowerCase();

export const isAliyunBizConfigured = () => Boolean(ALIYUN_BIZ_API_APPCODE);
export const clearAliyunCompanyProfileCache = () => {
  aliyunBizProfileCache.clear();
};

export const getAliyunCompanyProfileCacheSizeForTests = () =>
  aliyunBizProfileCache.size;

export const queryAliyunCompanyProfile = async (
  keyword: string,
): Promise<AliyunBizCompanyProfileResult> => {
  const normalizedKeyword = String(keyword ?? "").trim();
  const retryCount = Math.max(0, ALIYUN_BIZ_API_MAX_RETRIES);

  const requestMeta = {
    keyword: normalizedKeyword,
    endpoint: ALIYUN_BIZ_API_ENDPOINT,
    retryCount,
  };
  const cacheKey = toCacheKey(normalizedKeyword);

  if (!normalizedKeyword) {
    return {
      ok: false,
      request: requestMeta,
      api: {},
      error: "keyword is empty",
    };
  }

  const cacheEntry = aliyunBizProfileCache.get(cacheKey);
  if (cacheEntry && cacheEntry.expiresAt > Date.now()) {
    return { ...cacheEntry.value, request: requestMeta };
  }
  if (cacheEntry) {
    aliyunBizProfileCache.delete(cacheKey);
  }

  if (!ALIYUN_BIZ_API_APPCODE) {
    return {
      ok: false,
      request: requestMeta,
      api: {},
      error: "ALIYUN_BIZ_API_APPCODE is not configured",
    };
  }

  for (let attempt = 0; attempt <= retryCount; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(
      () => controller.abort(),
      ALIYUN_BIZ_API_TIMEOUT_MS,
    );
    try {
      const body = new URLSearchParams({
        keyword: normalizedKeyword,
      }).toString();
      const response = await fetch(ALIYUN_BIZ_API_ENDPOINT, {
        method: "POST",
        headers: {
          Authorization: `APPCODE ${ALIYUN_BIZ_API_APPCODE}`,
          "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8",
        },
        body,
        signal: controller.signal,
      });

      const rawText = await response.text();
      let payload: JsonRecord | null = null;
      try {
        payload = asRecord(JSON.parse(rawText));
      } catch {
        payload = null;
      }

      if (!response.ok) {
        const retryable = RETRYABLE_HTTP_STATUS.has(response.status);
        if (retryable && attempt < retryCount) {
          await delay(200 * (attempt + 1));
          continue;
        }
        return {
          ok: false,
          request: requestMeta,
          api: {
            status: response.status,
            success: payload?.success as boolean | undefined,
            code: payload?.code as number | undefined,
            msg: (payload?.msg as string | undefined) ?? rawText.slice(0, 220),
          },
          error: `Aliyun API HTTP ${response.status}`,
        };
      }

      const successRaw = payload?.success;
      const codeRaw = payload?.code;
      const apiSuccess =
        typeof successRaw === "boolean" ? successRaw : undefined;
      const numericCode =
        typeof codeRaw === "number"
          ? codeRaw
          : typeof codeRaw === "string" && codeRaw.trim() !== ""
            ? Number(codeRaw)
            : undefined;
      const apiCode = Number.isFinite(numericCode as number)
        ? (numericCode as number)
        : undefined;
      const apiMsg = typeof payload?.msg === "string" ? payload.msg : undefined;

      if (apiSuccess === false || (apiCode != null && apiCode !== 200)) {
        return {
          ok: false,
          request: requestMeta,
          api: {
            status: response.status,
            success: apiSuccess,
            code: apiCode,
            msg: apiMsg,
          },
          error: `Aliyun API business response indicates failure: ${apiMsg ?? apiCode ?? "unknown"}`,
        };
      }

      const data = asRecord(payload?.data);
      const base = asRecord(data?.Base) ?? asRecord(data?.base) ?? data;
      const contact =
        asRecord(data?.ContactInfo) ?? asRecord(data?.contactInfo);
      const companyBase: AliyunBizCompanyBase | undefined = base
        ? {
            companyName: readFirstString(base, [
              "CompanyName",
              "companyName",
              "EntName",
            ]),
            creditNo: readFirstString(base, ["CreditNo", "creditNo", "USCC"]),
            companyCode: readFirstString(base, ["CompanyCode", "companyCode"]),
            orgCode: readFirstString(base, [
              "OrgCode",
              "OrgNo",
              "orgCode",
              "orgNo",
            ]),
            legalPerson: readFirstString(base, ["LegalPerson", "legalPerson"]),
            establishDate: readFirstString(base, [
              "EstablishDate",
              "establishDate",
            ]),
            companyStatus: readFirstString(base, [
              "CompanyStatus",
              "companyStatus",
            ]),
            companyType: readFirstString(base, ["CompanyType", "companyType"]),
            province: readFirstString(base, [
              "Province",
              "province",
              "Area",
              "area",
            ]),
            website: readFirstString(base, [
              "WebSite",
              "Website",
              "website",
              "CompanyWebSite",
            ]),
            stockCode: readFirstString(base, [
              "StockCode",
              "stockCode",
              "SecCode",
            ]),
            isOnStock: readFirstString(base, ["IsOnStock", "isOnStock"]),
          }
        : undefined;

      const result: AliyunBizCompanyProfileResult = {
        ok: true,
        request: requestMeta,
        api: {
          status: response.status,
          success: apiSuccess,
          code: apiCode,
          msg: apiMsg,
        },
        base: companyBase,
        contact: {
          phoneNumber: readFirstString(contact, [
            "PhoneNumber",
            "phoneNumber",
            "phone",
          ]),
          email: readFirstString(contact, ["Email", "email"]),
          website:
            readFirstString(contact, ["Website", "website"]) ??
            readFirstString(base, ["WebSite", "Website", "website"]),
        },
        rawData: data ?? undefined,
      };
      aliyunBizProfileCache.set(cacheKey, {
        expiresAt: Date.now() + ALIYUN_PROFILE_CACHE_TTL_MS,
        value: result,
      });
      return result;
    } catch (error) {
      if (attempt < retryCount) {
        await delay(200 * (attempt + 1));
        continue;
      }
      const message = error instanceof Error ? error.message : String(error);
      return {
        ok: false,
        request: requestMeta,
        api: {},
        error: `Aliyun API request failed: ${message}`,
      };
    } finally {
      clearTimeout(timer);
    }
  }

  return {
    ok: false,
    request: requestMeta,
    api: {},
    error: "Aliyun API request failed after retries",
  };
};

export const buildAnchorsFromAliyunProfile = (
  profile: AliyunBizCompanyProfileResult,
): Partial<CompanyAnchorInput> => {
  const website = profile.base?.website ?? profile.contact?.website;
  return {
    unifiedCode: profile.base?.creditNo,
    stockCode: profile.base?.stockCode,
    officialWebsiteDomain: toDomain(website),
    region: profile.base?.province
      ? String(profile.base.province).toUpperCase()
      : undefined,
  };
};

export const mergeCompanyAnchors = (
  baseAnchors?: CompanyAnchorInput,
  enrichedAnchors?: Partial<CompanyAnchorInput>,
): CompanyAnchorInput | undefined => {
  const merged: CompanyAnchorInput = {
    unifiedCode: enrichedAnchors?.unifiedCode,
    stockCode: enrichedAnchors?.stockCode,
    stockExchange: enrichedAnchors?.stockExchange,
    officialWebsiteDomain: enrichedAnchors?.officialWebsiteDomain,
    region: enrichedAnchors?.region,
  };

  if (baseAnchors) {
    if (baseAnchors.unifiedCode) merged.unifiedCode = baseAnchors.unifiedCode;
    if (baseAnchors.stockCode) merged.stockCode = baseAnchors.stockCode;
    if (baseAnchors.stockExchange)
      merged.stockExchange = baseAnchors.stockExchange;
    if (baseAnchors.officialWebsiteDomain)
      merged.officialWebsiteDomain = baseAnchors.officialWebsiteDomain;
    if (baseAnchors.region) merged.region = baseAnchors.region;
  }

  const hasAnyValue = Object.values(merged).some((value) => {
    if (value == null) return false;
    return String(value).trim().length > 0;
  });

  return hasAnyValue ? merged : undefined;
};
