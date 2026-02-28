import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import {
  IE_EXTRACTOR_BASE_URL,
  IE_EXTRACTOR_SHADOW_ENABLED,
  IE_EXTRACTOR_SHADOW_MAX_ITEMS,
  IE_EXTRACTOR_TIMEOUT_MS,
  IE_EXTRACTOR_TRUST_CLIENT_ID,
  IE_EXTRACTOR_TRUST_ENABLED,
  IE_EXTRACTOR_TRUST_ENVIRONMENT,
  IE_EXTRACTOR_TRUST_HANDSHAKE_TIMEOUT_MS,
  IE_EXTRACTOR_TRUST_LEVEL,
  IE_EXTRACTOR_TRUST_ORGANIZATION,
  IE_EXTRACTOR_TRUST_PIN_POLICY_JSON,
  IE_EXTRACTOR_TRUST_SESSION_REUSE_SAFETY_MS,
} from "../config";
import { log } from "../observability/logger";
import type { SourceMaterial } from "../providers/types";

type ExtractionMode = "research" | "disclosure";
type TrustLevel = "strict" | "standard" | "relaxed";

type IeExtractorRequest = {
  mode: ExtractionMode;
  language: "zh" | "en";
  task_types: Array<"ner" | "re" | "ee">;
  items: Array<{
    item_id: string;
    title: string;
    text: string;
    source_type: string;
    source_ref: string;
    source_url?: string;
    published_at?: string;
  }>;
  constraints: {
    entity_types: string[];
    relation_types: string[];
    event_types: string[];
  };
  options: {
    max_entities_per_item: number;
    max_relations_per_item: number;
    return_token_offsets: boolean;
  };
};

type IeExtractorResponse = {
  trace_id?: string;
  mode?: string;
  model_version?: string;
  results?: Array<{
    item_id: string;
    entities?: Array<{ confidence?: number }>;
    relations?: Array<{ confidence?: number }>;
    events?: Array<{ confidence?: number }>;
    quality?: { inference_ms?: number; warnings?: string[] };
  }>;
  errors?: Array<{ code?: string; message?: string }>;
};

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
  model_version: string;
  algorithm: string;
  key_id: string;
  challenge: string;
  challenge_signature: string;
  issued_at_ms: number;
  expires_at_ms: number;
  session_token: string;
};

type TrustPinProfile = {
  trustLevel?: TrustLevel;
  keys?: Record<string, string>;
};

type TrustPinPolicy = Record<string, Record<string, TrustPinProfile>>;

type ResolvedTrustProfile = {
  trustLevel: TrustLevel;
  keys: Record<string, string>;
};

type TrustSession = {
  token: string;
  keyId: string;
  expiresAtMs: number;
  trustLevel: TrustLevel;
  organization: string;
  environment: string;
};

export type IeShadowSummary = {
  enabled: boolean;
  executed: boolean;
  success: boolean;
  skippedReason?: string;
  endpoint?: string;
  mode: ExtractionMode;
  requestItemCount: number;
  responseItemCount: number;
  entityCount: number;
  relationCount: number;
  eventCount: number;
  avgEntityConfidence?: number;
  avgRelationConfidence?: number;
  avgEventConfidence?: number;
  latencyMs?: number;
  modelVersion?: string;
  error?: string;
  trustEstablished?: boolean;
  trustLevel?: TrustLevel;
  trustKeyId?: string;
};

const sessionCache = new Map<string, TrustSession>();
const extractorBaseUrl = IE_EXTRACTOR_BASE_URL.replace(/\/+$/, "");

const isLikelyUrl = (input?: string) => {
  if (!input) return false;
  return /^https?:\/\//i.test(String(input).trim());
};

const average = (nums: number[]) => {
  if (nums.length === 0) return undefined;
  return nums.reduce((sum, n) => sum + n, 0) / nums.length;
};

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

const safeCompare = (left: string, right: string): boolean => {
  const lb = Buffer.from(left, "utf8");
  const rb = Buffer.from(right, "utf8");
  if (lb.length !== rb.length) return false;
  return timingSafeEqual(lb, rb);
};

const signHmacSha256 = (secret: string, message: string): string =>
  toBase64Url(createHmac("sha256", secret).update(message).digest());

const parsePinPolicy = (): TrustPinPolicy => {
  try {
    const parsed = JSON.parse(IE_EXTRACTOR_TRUST_PIN_POLICY_JSON) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return {};
    }
    return parsed as TrustPinPolicy;
  } catch (error) {
    log("warn", "ie_trust_pin_policy_parse_failed", {
      error: error instanceof Error ? error.message : String(error),
    });
    return {};
  }
};

const resolveTrustProfile = (policy: TrustPinPolicy): ResolvedTrustProfile => {
  const candidates = [
    [IE_EXTRACTOR_TRUST_ORGANIZATION, IE_EXTRACTOR_TRUST_ENVIRONMENT],
    [IE_EXTRACTOR_TRUST_ORGANIZATION, "*"],
    ["default", IE_EXTRACTOR_TRUST_ENVIRONMENT],
    ["default", "*"],
  ] as const;

  for (const [org, env] of candidates) {
    const profile = policy[org]?.[env];
    if (!profile) continue;
    const keys =
      profile.keys && typeof profile.keys === "object" ? profile.keys : {};
    return {
      trustLevel: profile.trustLevel ?? IE_EXTRACTOR_TRUST_LEVEL,
      keys,
    };
  }

  return {
    trustLevel: IE_EXTRACTOR_TRUST_LEVEL,
    keys: {},
  };
};

const decodeSessionTokenPayload = (token: string): { expMs: number } | null => {
  const parts = token.split(".");
  if (parts.length !== 4) return null;
  const payloadB64 = parts[2];
  try {
    const decoded = JSON.parse(
      fromBase64Url(payloadB64).toString("utf8"),
    ) as unknown;
    if (!decoded || typeof decoded !== "object") return null;
    const expRaw = (decoded as { exp_ms?: unknown }).exp_ms;
    if (typeof expRaw !== "number" || !Number.isFinite(expRaw)) return null;
    return { expMs: expRaw };
  } catch {
    return null;
  }
};

const verifyHelloSignature = (args: {
  challengeCompact: string;
  challengeSignature: string;
  keySecret: string;
}): boolean => {
  const challengeRaw = fromBase64Url(args.challengeCompact).toString("utf8");
  const expected = signHmacSha256(args.keySecret, challengeRaw);
  return safeCompare(expected, args.challengeSignature);
};

const verifySessionTokenWithPin = (args: {
  token: string;
  keySecret: string;
  expectedKeyId: string;
  tenantId: string;
  clientId: string;
  organization: string;
  environment: string;
}): { ok: boolean; expMs?: number; reason?: string } => {
  const parts = args.token.split(".");
  if (parts.length !== 4) return { ok: false, reason: "malformed_token" };
  const [version, keyId, payloadB64, signature] = parts;
  if (version !== "v1")
    return { ok: false, reason: "unsupported_token_version" };
  if (keyId !== args.expectedKeyId)
    return { ok: false, reason: "token_key_mismatch" };

  const signingInput = `${version}.${keyId}.${payloadB64}`;
  const expected = signHmacSha256(args.keySecret, signingInput);
  if (!safeCompare(expected, signature))
    return { ok: false, reason: "token_signature_mismatch" };

  try {
    const payload = JSON.parse(fromBase64Url(payloadB64).toString("utf8")) as {
      exp_ms?: number;
      tenant_id?: string;
      aud?: string;
      organization?: string;
      environment?: string;
    };
    if (typeof payload.exp_ms !== "number" || payload.exp_ms <= Date.now()) {
      return { ok: false, reason: "token_expired" };
    }
    if (payload.tenant_id !== args.tenantId)
      return { ok: false, reason: "token_tenant_mismatch" };
    if (payload.aud !== args.clientId)
      return { ok: false, reason: "token_audience_mismatch" };
    if (payload.organization !== args.organization)
      return { ok: false, reason: "token_organization_mismatch" };
    if (payload.environment !== args.environment)
      return { ok: false, reason: "token_environment_mismatch" };
    return { ok: true, expMs: payload.exp_ms };
  } catch {
    return { ok: false, reason: "token_payload_invalid" };
  }
};

const buildCacheKey = (tenantId: string) =>
  `${extractorBaseUrl}|${tenantId}|${IE_EXTRACTOR_TRUST_ORGANIZATION}|${IE_EXTRACTOR_TRUST_ENVIRONMENT}`;

const ensureIeTrustSession = async (args: {
  taskId: string;
  tenantId: string;
}): Promise<TrustSession | null> => {
  if (!IE_EXTRACTOR_TRUST_ENABLED) return null;

  const cacheKey = buildCacheKey(args.tenantId);
  const cached = sessionCache.get(cacheKey);
  if (
    cached &&
    cached.expiresAtMs - Date.now() > IE_EXTRACTOR_TRUST_SESSION_REUSE_SAFETY_MS
  ) {
    return cached;
  }

  const policy = parsePinPolicy();
  const profile = resolveTrustProfile(policy);
  const keyEntries = Object.entries(profile.keys);
  if (keyEntries.length === 0) {
    throw new Error(
      `No IE trust keys configured for org=${IE_EXTRACTOR_TRUST_ORGANIZATION}, env=${IE_EXTRACTOR_TRUST_ENVIRONMENT}`,
    );
  }

  const nonce = toBase64Url(randomBytes(16));
  const requestBody: HelloChallengeRequest = {
    client_id: IE_EXTRACTOR_TRUST_CLIENT_ID,
    organization: IE_EXTRACTOR_TRUST_ORGANIZATION,
    environment: IE_EXTRACTOR_TRUST_ENVIRONMENT,
    tenant_id: args.tenantId,
    nonce,
    timestamp_ms: Date.now(),
  };

  const controller = new AbortController();
  const timer = setTimeout(
    () => controller.abort(),
    Math.max(
      1000,
      Math.min(
        IE_EXTRACTOR_TRUST_HANDSHAKE_TIMEOUT_MS,
        IE_EXTRACTOR_TIMEOUT_MS,
      ),
    ),
  );
  try {
    const response = await fetch(`${extractorBaseUrl}/v1/hello/challenge`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Trace-Id": `${args.taskId}-ie-hello`,
        "X-Tenant-Id": args.tenantId,
      },
      body: JSON.stringify(requestBody),
      signal: controller.signal,
    });
    const raw = await response.text();
    let payload: HelloChallengeResponse | null = null;
    try {
      payload = JSON.parse(raw) as HelloChallengeResponse;
    } catch {
      payload = null;
    }
    if (!response.ok || payload == null) {
      throw new Error(
        `IE hello challenge failed: HTTP ${response.status} ${raw.slice(0, 240)}`,
      );
    }

    const challengeRaw = fromBase64Url(payload.challenge).toString("utf8");
    const challengeData = JSON.parse(challengeRaw) as {
      nonce?: string;
      client_id?: string;
      tenant_id?: string;
      organization?: string;
      environment?: string;
      exp_ms?: number;
    };
    if (challengeData.nonce !== nonce) {
      throw new Error("IE hello challenge nonce mismatch");
    }
    if (challengeData.client_id !== IE_EXTRACTOR_TRUST_CLIENT_ID) {
      throw new Error("IE hello challenge client_id mismatch");
    }
    if (challengeData.tenant_id !== args.tenantId) {
      throw new Error("IE hello challenge tenant_id mismatch");
    }
    if (challengeData.organization !== IE_EXTRACTOR_TRUST_ORGANIZATION) {
      throw new Error("IE hello challenge organization mismatch");
    }
    if (challengeData.environment !== IE_EXTRACTOR_TRUST_ENVIRONMENT) {
      throw new Error("IE hello challenge environment mismatch");
    }
    if (
      typeof challengeData.exp_ms !== "number" ||
      challengeData.exp_ms <= Date.now()
    ) {
      throw new Error("IE hello challenge already expired");
    }

    const preferredSecret = profile.keys[payload.key_id];
    const candidates =
      preferredSecret == null
        ? profile.trustLevel === "strict"
          ? []
          : keyEntries
        : [[payload.key_id, preferredSecret] as const];
    if (candidates.length === 0) {
      throw new Error(
        `Pinned key not found for returned key_id=${payload.key_id} in strict mode`,
      );
    }

    let verifiedSession: TrustSession | null = null;
    for (const [keyId, keySecret] of candidates) {
      const challengeOk = verifyHelloSignature({
        challengeCompact: payload.challenge,
        challengeSignature: payload.challenge_signature,
        keySecret,
      });
      if (!challengeOk) continue;

      const tokenVerified = verifySessionTokenWithPin({
        token: payload.session_token,
        keySecret,
        expectedKeyId: keyId,
        tenantId: args.tenantId,
        clientId: IE_EXTRACTOR_TRUST_CLIENT_ID,
        organization: IE_EXTRACTOR_TRUST_ORGANIZATION,
        environment: IE_EXTRACTOR_TRUST_ENVIRONMENT,
      });
      if (!tokenVerified.ok || tokenVerified.expMs == null) continue;

      verifiedSession = {
        token: payload.session_token,
        keyId,
        expiresAtMs: tokenVerified.expMs,
        trustLevel: profile.trustLevel,
        organization: IE_EXTRACTOR_TRUST_ORGANIZATION,
        environment: IE_EXTRACTOR_TRUST_ENVIRONMENT,
      };
      break;
    }

    if (!verifiedSession) {
      throw new Error(
        "IE hello challenge signature/token verification failed under pin policy",
      );
    }

    sessionCache.set(cacheKey, verifiedSession);
    log("info", "ie_trust_session_established", {
      task_id: args.taskId,
      tenant_id: args.tenantId,
      endpoint: extractorBaseUrl,
      trust_level: verifiedSession.trustLevel,
      trust_key_id: verifiedSession.keyId,
      trust_org: verifiedSession.organization,
      trust_env: verifiedSession.environment,
      expires_at_ms: verifiedSession.expiresAtMs,
    });
    return verifiedSession;
  } finally {
    clearTimeout(timer);
  }
};

const buildShadowRequest = (args: {
  mode: ExtractionMode;
  taskId: string;
  materials: SourceMaterial[];
}): IeExtractorRequest => {
  const limited = args.materials.slice(
    0,
    Math.max(1, IE_EXTRACTOR_SHADOW_MAX_ITEMS),
  );
  return {
    mode: args.mode,
    language: "zh",
    task_types: ["ner", "re", "ee"],
    items: limited.map((material, index) => ({
      item_id: `${args.taskId}-m${index + 1}`,
      title: material.title,
      text: String(material.content ?? "").slice(0, 8000),
      source_type: material.sourceType ?? "other",
      source_ref: material.sourceRef ?? `material:${index + 1}`,
      source_url: isLikelyUrl(material.sourceRef)
        ? material.sourceRef
        : undefined,
      published_at: material.retrievedAt,
    })),
    constraints: {
      entity_types: [
        "company",
        "person",
        "drug",
        "molecule",
        "target",
        "indication",
        "clinical_trial",
        "regulatory_event",
        "transaction",
        "patent",
        "paper",
        "institution",
        "platform_technology",
        "time",
        "geography",
      ],
      relation_types: [
        "owns_pipeline",
        "targets",
        "treats",
        "runs_trial",
        "tests_for",
        "licensing",
        "invests_in",
        "files",
        "publishes",
        "mentions",
        "regulates",
        "happens_at",
        "located_in",
      ],
      event_types: [
        "trial_progress_event",
        "regulatory_event",
        "financing_event",
      ],
    },
    options: {
      max_entities_per_item: 200,
      max_relations_per_item: 300,
      return_token_offsets: true,
    },
  };
};

export const runIeExtractorShadow = async (args: {
  taskId: string;
  tenantId: string;
  mode: ExtractionMode;
  materials: SourceMaterial[];
}): Promise<IeShadowSummary> => {
  if (!IE_EXTRACTOR_SHADOW_ENABLED) {
    return {
      enabled: false,
      executed: false,
      success: false,
      skippedReason: "shadow_disabled",
      mode: args.mode,
      requestItemCount: 0,
      responseItemCount: 0,
      entityCount: 0,
      relationCount: 0,
      eventCount: 0,
      trustEstablished: false,
    };
  }

  if (!Array.isArray(args.materials) || args.materials.length === 0) {
    return {
      enabled: true,
      executed: false,
      success: false,
      skippedReason: "no_materials",
      endpoint: extractorBaseUrl,
      mode: args.mode,
      requestItemCount: 0,
      responseItemCount: 0,
      entityCount: 0,
      relationCount: 0,
      eventCount: 0,
      trustEstablished: false,
    };
  }

  const traceId = `${args.taskId}-ie-shadow`;
  const requestBody = buildShadowRequest({
    mode: args.mode,
    taskId: args.taskId,
    materials: args.materials,
  });
  const startedAt = Date.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), IE_EXTRACTOR_TIMEOUT_MS);

  try {
    const trustSession = await ensureIeTrustSession({
      taskId: args.taskId,
      tenantId: args.tenantId,
    });
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      "X-Trace-Id": traceId,
      "X-Tenant-Id": args.tenantId,
    };
    if (IE_EXTRACTOR_TRUST_ENABLED && trustSession) {
      headers["X-IE-Client-Id"] = IE_EXTRACTOR_TRUST_CLIENT_ID;
      headers["X-IE-Org"] = trustSession.organization;
      headers["X-IE-Env"] = trustSession.environment;
      headers["X-IE-Session-Token"] = trustSession.token;
    }

    const response = await fetch(`${extractorBaseUrl}/v1/extract`, {
      method: "POST",
      headers,
      body: JSON.stringify(requestBody),
      signal: controller.signal,
    });

    const raw = await response.text();
    let payload: IeExtractorResponse = {};
    try {
      payload = JSON.parse(raw) as IeExtractorResponse;
    } catch {
      payload = {};
    }

    if (!response.ok) {
      const message =
        payload?.errors?.[0]?.message ??
        `IE extractor HTTP ${response.status}: ${String(raw).slice(0, 220)}`;
      throw new Error(message);
    }

    const results = Array.isArray(payload.results) ? payload.results : [];
    const entityConf: number[] = [];
    const relationConf: number[] = [];
    const eventConf: number[] = [];
    let entityCount = 0;
    let relationCount = 0;
    let eventCount = 0;

    for (const result of results) {
      const entities = Array.isArray(result.entities) ? result.entities : [];
      const relations = Array.isArray(result.relations) ? result.relations : [];
      const events = Array.isArray(result.events) ? result.events : [];
      entityCount += entities.length;
      relationCount += relations.length;
      eventCount += events.length;
      for (const entity of entities) {
        if (typeof entity.confidence === "number")
          entityConf.push(entity.confidence);
      }
      for (const relation of relations) {
        if (typeof relation.confidence === "number")
          relationConf.push(relation.confidence);
      }
      for (const event of events) {
        if (typeof event.confidence === "number")
          eventConf.push(event.confidence);
      }
    }

    const sessionForSummary = IE_EXTRACTOR_TRUST_ENABLED
      ? sessionCache.get(buildCacheKey(args.tenantId))
      : null;
    const summary: IeShadowSummary = {
      enabled: true,
      executed: true,
      success: true,
      endpoint: extractorBaseUrl,
      mode: args.mode,
      requestItemCount: requestBody.items.length,
      responseItemCount: results.length,
      entityCount,
      relationCount,
      eventCount,
      avgEntityConfidence: average(entityConf),
      avgRelationConfidence: average(relationConf),
      avgEventConfidence: average(eventConf),
      latencyMs: Date.now() - startedAt,
      modelVersion: payload.model_version,
      trustEstablished: IE_EXTRACTOR_TRUST_ENABLED,
      trustLevel: sessionForSummary?.trustLevel,
      trustKeyId: sessionForSummary?.keyId,
    };

    log("info", "analysis_ie_shadow_success", {
      task_id: args.taskId,
      mode: args.mode,
      endpoint: extractorBaseUrl,
      request_item_count: summary.requestItemCount,
      response_item_count: summary.responseItemCount,
      entity_count: summary.entityCount,
      relation_count: summary.relationCount,
      event_count: summary.eventCount,
      latency_ms: summary.latencyMs,
      model_version: summary.modelVersion,
      trust_established: summary.trustEstablished,
      trust_level: summary.trustLevel,
      trust_key_id: summary.trustKeyId,
    });

    return summary;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    const fallbackSession = IE_EXTRACTOR_TRUST_ENABLED
      ? sessionCache.get(buildCacheKey(args.tenantId))
      : null;
    const tokenPayload = fallbackSession
      ? decodeSessionTokenPayload(fallbackSession.token)
      : null;
    const summary: IeShadowSummary = {
      enabled: true,
      executed: true,
      success: false,
      endpoint: extractorBaseUrl,
      mode: args.mode,
      requestItemCount: requestBody.items.length,
      responseItemCount: 0,
      entityCount: 0,
      relationCount: 0,
      eventCount: 0,
      latencyMs: Date.now() - startedAt,
      error: message,
      trustEstablished:
        IE_EXTRACTOR_TRUST_ENABLED &&
        !!fallbackSession &&
        (tokenPayload?.expMs ?? 0) > Date.now(),
      trustLevel: fallbackSession?.trustLevel,
      trustKeyId: fallbackSession?.keyId,
    };

    log("warn", "analysis_ie_shadow_failed", {
      task_id: args.taskId,
      mode: args.mode,
      endpoint: extractorBaseUrl,
      request_item_count: summary.requestItemCount,
      latency_ms: summary.latencyMs,
      error: message,
      trust_established: summary.trustEstablished,
      trust_level: summary.trustLevel,
      trust_key_id: summary.trustKeyId,
    });

    return summary;
  } finally {
    clearTimeout(timer);
  }
};
