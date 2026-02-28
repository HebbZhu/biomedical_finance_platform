import axios from "axios";
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { log } from "../observability/logger";
import {
  MICROSERVICE_TRUST_CLIENT_ID,
  MICROSERVICE_TRUST_ENABLED,
  MICROSERVICE_TRUST_ENVIRONMENT,
  MICROSERVICE_TRUST_HANDSHAKE_TIMEOUT_MS,
  MICROSERVICE_TRUST_LEVEL,
  MICROSERVICE_TRUST_ORGANIZATION,
  MICROSERVICE_TRUST_PIN_POLICY_JSON,
  MICROSERVICE_TRUST_SESSION_REUSE_SAFETY_MS,
} from "../config";

type TrustLevel = "strict" | "standard" | "relaxed";

type HelloChallengeRequest = {
  client_id: string;
  organization: string;
  environment: string;
  tenant_id: string;
  nonce: string;
  timestamp_ms: number;
};

type HelloChallengeResponse = {
  service: string;
  key_id: string;
  challenge: string;
  challenge_signature: string;
  session_token: string;
};

type TrustPinProfile = {
  trustLevel?: TrustLevel;
  keys?: Record<string, string>;
};

type TrustPinPolicy = Record<
  string,
  Record<string, Record<string, TrustPinProfile>>
>;

type ResolvedTrustProfile = {
  trustLevel: TrustLevel;
  keys: Record<string, string>;
};

type TrustSession = {
  token: string;
  keyId: string;
  expiresAtMs: number;
  trustLevel: TrustLevel;
};

export interface MicroserviceConfig {
  name: string;
  baseUrl: string;
  timeout?: number;
  trustServiceName?: string;
  trustEnabled?: boolean;
}

const sessionCache = new Map<string, TrustSession>();

const toBase64Url = (input: Buffer | string): string =>
  Buffer.from(input)
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");

const fromBase64Url = (input: string): Buffer => {
  const normalized = input.replace(/-/g, "+").replace(/_/g, "/");
  const pad =
    normalized.length % 4 === 0 ? "" : "=".repeat(4 - (normalized.length % 4));
  return Buffer.from(normalized + pad, "base64");
};

const signHmacSha256 = (secret: string, message: string): string =>
  toBase64Url(createHmac("sha256", secret).update(message).digest());

const safeCompare = (left: string, right: string): boolean => {
  const leftBuffer = Buffer.from(left, "utf8");
  const rightBuffer = Buffer.from(right, "utf8");
  if (leftBuffer.length !== rightBuffer.length) return false;
  return timingSafeEqual(leftBuffer, rightBuffer);
};

const parsePinPolicy = (): TrustPinPolicy => {
  try {
    const parsed = JSON.parse(MICROSERVICE_TRUST_PIN_POLICY_JSON) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed))
      return {};
    return parsed as TrustPinPolicy;
  } catch (error) {
    log("warn", "microservice_trust_pin_policy_parse_failed", {
      error: error instanceof Error ? error.message : String(error),
    });
    return {};
  }
};

const resolveTrustProfile = (args: {
  policy: TrustPinPolicy;
  serviceName: string;
  organization: string;
  environment: string;
}): ResolvedTrustProfile => {
  const serviceCandidates = [args.serviceName, "default"];
  const orgCandidates = [args.organization, "default", "*"];
  const envCandidates = [args.environment, "*"];
  for (const service of serviceCandidates) {
    for (const org of orgCandidates) {
      for (const env of envCandidates) {
        const profile = args.policy[service]?.[org]?.[env];
        if (!profile) continue;
        const keys =
          profile.keys && typeof profile.keys === "object" ? profile.keys : {};
        return {
          trustLevel: profile.trustLevel ?? MICROSERVICE_TRUST_LEVEL,
          keys,
        };
      }
    }
  }
  return { trustLevel: MICROSERVICE_TRUST_LEVEL, keys: {} };
};

const verifyChallengeSignature = (args: {
  challengeCompact: string;
  challengeSignature: string;
  keySecret: string;
}): boolean => {
  const challengeRaw = fromBase64Url(args.challengeCompact).toString("utf8");
  const expected = signHmacSha256(args.keySecret, challengeRaw);
  return safeCompare(expected, args.challengeSignature);
};

const verifySessionToken = (args: {
  token: string;
  keySecret: string;
  expectedKeyId: string;
  tenantId: string;
}): { ok: boolean; expMs?: number } => {
  const parts = args.token.split(".");
  if (parts.length !== 4) return { ok: false };
  const [version, keyId, payloadB64, signature] = parts;
  if (version !== "v1" || keyId !== args.expectedKeyId) return { ok: false };

  const signingInput = `${version}.${keyId}.${payloadB64}`;
  const expected = signHmacSha256(args.keySecret, signingInput);
  if (!safeCompare(expected, signature)) return { ok: false };

  try {
    const payload = JSON.parse(fromBase64Url(payloadB64).toString("utf8")) as {
      exp_ms?: number;
      tenant_id?: string;
      aud?: string;
      organization?: string;
      environment?: string;
    };
    if (typeof payload.exp_ms !== "number" || payload.exp_ms <= Date.now())
      return { ok: false };
    if (payload.tenant_id !== args.tenantId) return { ok: false };
    if (payload.aud !== MICROSERVICE_TRUST_CLIENT_ID) return { ok: false };
    if (payload.organization !== MICROSERVICE_TRUST_ORGANIZATION)
      return { ok: false };
    if (payload.environment !== MICROSERVICE_TRUST_ENVIRONMENT)
      return { ok: false };
    return { ok: true, expMs: payload.exp_ms };
  } catch {
    return { ok: false };
  }
};

export class MicroserviceClient {
  private config: MicroserviceConfig;
  private client: ReturnType<typeof axios.create>;

  constructor(config: MicroserviceConfig) {
    this.config = config;
    this.client = axios.create({
      baseURL: config.baseUrl,
      timeout: config.timeout || 30000,
      headers: {
        "Content-Type": "application/json",
      },
    });
  }

  private shouldUseTrust(): boolean {
    if (typeof this.config.trustEnabled === "boolean")
      return this.config.trustEnabled;
    return MICROSERVICE_TRUST_ENABLED;
  }

  private getServiceName(): string {
    return this.config.trustServiceName ?? this.config.name;
  }

  private buildSessionCacheKey(tenantId: string): string {
    return [
      this.getServiceName(),
      this.config.baseUrl.replace(/\/+$/, ""),
      tenantId,
      MICROSERVICE_TRUST_ORGANIZATION,
      MICROSERVICE_TRUST_ENVIRONMENT,
    ].join("|");
  }

  private async ensureTrustHeaders(
    tenantId: string,
    traceId: string,
  ): Promise<Record<string, string>> {
    if (!this.shouldUseTrust()) return {};
    const cacheKey = this.buildSessionCacheKey(tenantId);
    const cached = sessionCache.get(cacheKey);
    if (
      cached &&
      cached.expiresAtMs - Date.now() >
        MICROSERVICE_TRUST_SESSION_REUSE_SAFETY_MS
    ) {
      return {
        "X-IE-Client-Id": MICROSERVICE_TRUST_CLIENT_ID,
        "X-IE-Org": MICROSERVICE_TRUST_ORGANIZATION,
        "X-IE-Env": MICROSERVICE_TRUST_ENVIRONMENT,
        "X-IE-Session-Token": cached.token,
      };
    }

    const policy = parsePinPolicy();
    const profile = resolveTrustProfile({
      policy,
      serviceName: this.getServiceName(),
      organization: MICROSERVICE_TRUST_ORGANIZATION,
      environment: MICROSERVICE_TRUST_ENVIRONMENT,
    });
    const entries = Object.entries(profile.keys);
    if (entries.length === 0) {
      throw new Error(
        `No trust keys configured for service=${this.getServiceName()}, org=${MICROSERVICE_TRUST_ORGANIZATION}, env=${MICROSERVICE_TRUST_ENVIRONMENT}`,
      );
    }

    const nonce = toBase64Url(randomBytes(16));
    const helloPayload: HelloChallengeRequest = {
      client_id: MICROSERVICE_TRUST_CLIENT_ID,
      organization: MICROSERVICE_TRUST_ORGANIZATION,
      environment: MICROSERVICE_TRUST_ENVIRONMENT,
      tenant_id: tenantId,
      nonce,
      timestamp_ms: Date.now(),
    };

    const response = await axios.post<HelloChallengeResponse>(
      `${this.config.baseUrl.replace(/\/+$/, "")}/v1/hello/challenge`,
      helloPayload,
      {
        timeout: MICROSERVICE_TRUST_HANDSHAKE_TIMEOUT_MS,
        headers: {
          "Content-Type": "application/json",
          "X-Trace-Id": `${traceId}-hello`,
          "X-Tenant-Id": tenantId,
        },
      },
    );
    const challenge = response.data;
    const challengeData = JSON.parse(
      fromBase64Url(challenge.challenge).toString("utf8"),
    ) as {
      nonce?: string;
      tenant_id?: string;
      client_id?: string;
      organization?: string;
      environment?: string;
      exp_ms?: number;
    };

    if (challengeData.nonce !== nonce)
      throw new Error("Trust challenge nonce mismatch");
    if (challengeData.tenant_id !== tenantId)
      throw new Error("Trust challenge tenant mismatch");
    if (challengeData.client_id !== MICROSERVICE_TRUST_CLIENT_ID)
      throw new Error("Trust challenge client mismatch");
    if (challengeData.organization !== MICROSERVICE_TRUST_ORGANIZATION) {
      throw new Error("Trust challenge organization mismatch");
    }
    if (challengeData.environment !== MICROSERVICE_TRUST_ENVIRONMENT) {
      throw new Error("Trust challenge environment mismatch");
    }
    if (
      typeof challengeData.exp_ms !== "number" ||
      challengeData.exp_ms <= Date.now()
    ) {
      throw new Error("Trust challenge already expired");
    }

    const pinnedSecret = profile.keys[challenge.key_id];
    const candidates =
      pinnedSecret == null
        ? profile.trustLevel === "strict"
          ? []
          : entries
        : [[challenge.key_id, pinnedSecret] as const];
    if (candidates.length === 0) {
      throw new Error(
        `Pinned key not found for key_id=${challenge.key_id} in strict mode`,
      );
    }

    let verified: TrustSession | null = null;
    for (const [keyId, keySecret] of candidates) {
      if (
        !verifyChallengeSignature({
          challengeCompact: challenge.challenge,
          challengeSignature: challenge.challenge_signature,
          keySecret,
        })
      ) {
        continue;
      }
      const token = verifySessionToken({
        token: challenge.session_token,
        keySecret,
        expectedKeyId: keyId,
        tenantId,
      });
      if (!token.ok || token.expMs == null) continue;
      verified = {
        token: challenge.session_token,
        keyId,
        expiresAtMs: token.expMs,
        trustLevel: profile.trustLevel,
      };
      break;
    }

    if (!verified) {
      throw new Error("Trust challenge verification failed under pin policy");
    }

    sessionCache.set(cacheKey, verified);
    log("info", "microservice_trust_session_established", {
      service: this.config.name,
      trust_service: this.getServiceName(),
      tenant_id: tenantId,
      trust_level: verified.trustLevel,
      trust_key_id: verified.keyId,
      expires_at_ms: verified.expiresAtMs,
    });

    return {
      "X-IE-Client-Id": MICROSERVICE_TRUST_CLIENT_ID,
      "X-IE-Org": MICROSERVICE_TRUST_ORGANIZATION,
      "X-IE-Env": MICROSERVICE_TRUST_ENVIRONMENT,
      "X-IE-Session-Token": verified.token,
    };
  }

  async healthCheck(): Promise<boolean> {
    try {
      const response = await this.client.get("/health");
      return response.data?.status === "healthy";
    } catch (error) {
      log("warn", "microservice_health_check_failed", {
        service: this.config.name,
        error: error instanceof Error ? error.message : error,
      });
      return false;
    }
  }

  async request<T = any>(
    method: "GET" | "POST" | "PUT" | "DELETE",
    path: string,
    data?: any,
    options?: {
      tenantId?: string;
      headers?: Record<string, string>;
      traceId?: string;
    },
  ): Promise<T> {
    const tenantId =
      options?.tenantId ?? data?.tenant_id ?? data?.tenantId ?? "default";
    const traceId = options?.traceId ?? `${this.config.name}-${Date.now()}`;

    try {
      const trustHeaders = await this.ensureTrustHeaders(tenantId, traceId);
      const response = await this.client.request({
        method,
        url: path,
        data,
        headers: {
          "X-Tenant-Id": tenantId,
          "X-Trace-Id": traceId,
          ...trustHeaders,
          ...(options?.headers ?? {}),
        },
      });

      log("info", "microservice_request_success", {
        service: this.config.name,
        method,
        path,
      });

      return response.data;
    } catch (error) {
      log("error", "microservice_request_failed", {
        service: this.config.name,
        method,
        path,
        error: error instanceof Error ? error.message : error,
      });
      throw error;
    }
  }
}

export const microservices = {
  wechatCrawler: new MicroserviceClient({
    name: "wechat-crawler",
    trustServiceName: "wechat-crawler",
    baseUrl: process.env.MICROSERVICE_WECHAT_URL || "http://localhost:8001",
  }),
  companyAnalysis: new MicroserviceClient({
    name: "company-analysis",
    trustServiceName: "company-analysis",
    baseUrl: process.env.MICROSERVICE_COMPANY_URL || "http://localhost:8002",
  }),
  biotechAgent: new MicroserviceClient({
    name: "biotech-agent",
    trustServiceName: "biotech-agent",
    baseUrl: process.env.MICROSERVICE_AGENT_URL || "http://localhost:8003",
  }),
  ieExtractor: new MicroserviceClient({
    name: "ie-extractor",
    trustServiceName: "ie-extractor",
    baseUrl:
      process.env.MICROSERVICE_IE_EXTRACTOR_URL || "http://localhost:8004",
  }),
};
