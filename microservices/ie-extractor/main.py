from __future__ import annotations

import base64
import hashlib
import hmac
import json
import os
import re
import secrets
import time
from datetime import datetime
from typing import Any, Dict, List, Literal, Optional, Tuple

from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field


SERVICE_NAME = "ie-extractor"
SERVICE_VERSION = "0.1.0"
MODEL_VERSION = os.getenv("IE_EXTRACTOR_MODEL_VERSION", "uie-shadow-v1")


def parse_bool_env(name: str, fallback: bool) -> bool:
    raw = os.getenv(name)
    if raw is None:
        return fallback
    return raw.strip().lower() == "true"


def parse_int_env(name: str, fallback: int) -> int:
    raw = os.getenv(name)
    if raw is None:
        return fallback
    try:
        parsed = int(raw)
    except ValueError:
        return fallback
    return parsed


def parse_cors_origins() -> list[str]:
    raw = os.getenv("CORS_ORIGINS", "").strip()
    if not raw:
        return ["http://localhost:3000", "http://127.0.0.1:3000"]
    return [item.strip() for item in raw.split(",") if item.strip()]


TRUST_BOOTSTRAP_REQUIRED = parse_bool_env("IE_TRUST_BOOTSTRAP_REQUIRED", True)
TRUST_CHALLENGE_TTL_SEC = max(30, parse_int_env("IE_TRUST_CHALLENGE_TTL_SEC", 300))
TRUST_ALLOWED_CLOCK_SKEW_SEC = max(10, parse_int_env("IE_TRUST_ALLOWED_CLOCK_SKEW_SEC", 120))
TRUST_ACTIVE_KEY_ID = os.getenv("IE_TRUST_ACTIVE_KEY_ID", "local-dev-k1").strip()
TRUST_KEYRING_JSON = os.getenv("IE_TRUST_KEYRING_JSON", '{"local-dev-k1":"local-dev-secret-change-me"}')
TRUST_ALLOWED_CLIENT_IDS = {
    item.strip()
    for item in os.getenv("IE_TRUST_ALLOWED_CLIENT_IDS", "").split(",")
    if item.strip()
}
CORS_ORIGINS = parse_cors_origins()
CORS_ALLOW_CREDENTIALS = parse_bool_env("CORS_ALLOW_CREDENTIALS", True)
if "*" in CORS_ORIGINS and CORS_ALLOW_CREDENTIALS:
    CORS_ALLOW_CREDENTIALS = False


class ExtractItem(BaseModel):
    item_id: str = Field(..., min_length=1)
    title: str = Field(..., min_length=1)
    text: str = Field(..., min_length=1)
    source_type: str = Field(..., min_length=1)
    source_ref: str = Field(..., min_length=1)
    source_url: Optional[str] = None
    published_at: Optional[str] = None


class Constraints(BaseModel):
    entity_types: List[str] = Field(default_factory=list)
    relation_types: List[str] = Field(default_factory=list)
    event_types: List[str] = Field(default_factory=list)


class Options(BaseModel):
    max_entities_per_item: int = 200
    max_relations_per_item: int = 300
    return_token_offsets: bool = True


class ExtractRequest(BaseModel):
    mode: Literal["research", "disclosure"] = "research"
    language: Literal["zh", "en"] = "zh"
    task_types: List[Literal["ner", "re", "ee"]] = Field(default_factory=lambda: ["ner", "re", "ee"])
    items: List[ExtractItem]
    constraints: Constraints = Field(default_factory=Constraints)
    options: Options = Field(default_factory=Options)


class EntityRecord(BaseModel):
    entity_tmp_id: str
    text: str
    normalized_text: str
    entity_type: str
    start: int
    end: int
    confidence: float
    evidence_span: str


class RelationRecord(BaseModel):
    relation_tmp_id: str
    source_tmp_id: str
    target_tmp_id: str
    relation_type: str
    confidence: float
    evidence_span: str


class EventArgument(BaseModel):
    role: str
    value: str
    entity_tmp_id: Optional[str] = None


class EventRecord(BaseModel):
    event_tmp_id: str
    event_type: str
    trigger: str
    start: int
    end: int
    confidence: float
    arguments: List[EventArgument] = Field(default_factory=list)
    evidence_span: str


class ItemResult(BaseModel):
    item_id: str
    entities: List[EntityRecord] = Field(default_factory=list)
    relations: List[RelationRecord] = Field(default_factory=list)
    events: List[EventRecord] = Field(default_factory=list)
    quality: Dict[str, Any] = Field(default_factory=dict)


class ExtractResponse(BaseModel):
    trace_id: Optional[str] = None
    mode: str
    model_version: str
    results: List[ItemResult]
    errors: List[Dict[str, str]] = Field(default_factory=list)


class HelloChallengeRequest(BaseModel):
    client_id: str = Field(..., min_length=1, max_length=128)
    organization: str = Field(..., min_length=1, max_length=128)
    environment: str = Field(..., min_length=1, max_length=64)
    tenant_id: str = Field(..., min_length=1, max_length=128)
    nonce: str = Field(..., min_length=16, max_length=256)
    timestamp_ms: int


class HelloChallengeResponse(BaseModel):
    service: str
    model_version: str
    algorithm: str
    key_id: str
    challenge: str
    challenge_signature: str
    issued_at_ms: int
    expires_at_ms: int
    session_token: str


APP_STARTED_AT = time.time()
METRICS = {
    "request_count": 0,
    "success_count": 0,
    "failure_count": 0,
    "last_error": "",
}


def _canonical_json(payload: Dict[str, Any]) -> str:
    return json.dumps(payload, separators=(",", ":"), sort_keys=True, ensure_ascii=False)


def _b64url_encode(raw: bytes) -> str:
    return base64.urlsafe_b64encode(raw).decode("utf-8").rstrip("=")


def _b64url_decode(raw: str) -> bytes:
    padding = "=" * ((4 - len(raw) % 4) % 4)
    return base64.urlsafe_b64decode(raw + padding)


def _sign_message(key: bytes, message: str) -> str:
    digest = hmac.new(key, message.encode("utf-8"), hashlib.sha256).digest()
    return _b64url_encode(digest)


def _load_trust_keyring() -> Dict[str, bytes]:
    try:
        parsed = json.loads(TRUST_KEYRING_JSON)
    except json.JSONDecodeError as error:
        raise RuntimeError(f"Invalid IE_TRUST_KEYRING_JSON: {error}") from error

    if not isinstance(parsed, dict):
        raise RuntimeError("IE_TRUST_KEYRING_JSON must be a JSON object")

    keyring: Dict[str, bytes] = {}
    for key_id, key_secret in parsed.items():
        if not isinstance(key_id, str) or not key_id.strip():
            continue
        if not isinstance(key_secret, str) or not key_secret.strip():
            continue
        keyring[key_id.strip()] = key_secret.encode("utf-8")
    if not keyring:
        raise RuntimeError("IE_TRUST_KEYRING_JSON has no valid key entries")
    return keyring


TRUST_KEYRING = _load_trust_keyring()
if TRUST_BOOTSTRAP_REQUIRED and TRUST_ACTIVE_KEY_ID not in TRUST_KEYRING:
    raise RuntimeError(
        "IE_TRUST_ACTIVE_KEY_ID is not found in IE_TRUST_KEYRING_JSON while bootstrap is required"
    )


def _build_challenge_payload(req: HelloChallengeRequest, issued_at_ms: int, expires_at_ms: int) -> Dict[str, Any]:
    return {
        "typ": "ie_hello_challenge",
        "iss": SERVICE_NAME,
        "model_version": MODEL_VERSION,
        "client_id": req.client_id,
        "organization": req.organization,
        "environment": req.environment,
        "tenant_id": req.tenant_id,
        "nonce": req.nonce,
        "server_nonce": secrets.token_urlsafe(18),
        "iat_ms": issued_at_ms,
        "exp_ms": expires_at_ms,
    }


def _build_session_token(payload: Dict[str, Any], key_id: str) -> str:
    token_payload = {
        "typ": "ie_session",
        "iss": SERVICE_NAME,
        "aud": payload["client_id"],
        "organization": payload["organization"],
        "environment": payload["environment"],
        "tenant_id": payload["tenant_id"],
        "nonce": payload["nonce"],
        "server_nonce": payload["server_nonce"],
        "iat_ms": payload["iat_ms"],
        "exp_ms": payload["exp_ms"],
    }
    payload_b64 = _b64url_encode(_canonical_json(token_payload).encode("utf-8"))
    signing_input = f"v1.{key_id}.{payload_b64}"
    signature = _sign_message(TRUST_KEYRING[key_id], signing_input)
    return f"{signing_input}.{signature}"


def _verify_session_token(token: str) -> Tuple[bool, str, Optional[Dict[str, Any]]]:
    parts = token.split(".")
    if len(parts) != 4:
        return False, "Malformed session token", None
    version, key_id, payload_b64, signature = parts
    if version != "v1":
        return False, "Unsupported token version", None
    key = TRUST_KEYRING.get(key_id)
    if key is None:
        return False, "Unknown key id", None
    signing_input = f"{version}.{key_id}.{payload_b64}"
    expected_signature = _sign_message(key, signing_input)
    if not hmac.compare_digest(expected_signature, signature):
        return False, "Session token signature mismatch", None
    try:
        payload = json.loads(_b64url_decode(payload_b64).decode("utf-8"))
    except Exception:
        return False, "Session token payload decode failed", None
    if not isinstance(payload, dict):
        return False, "Session token payload is invalid", None
    now_ms = int(time.time() * 1000)
    exp_ms = int(payload.get("exp_ms", 0))
    if exp_ms <= now_ms:
        return False, "Session token expired", None
    return True, "", payload


COMPANY_PATTERN = re.compile(
    r"([A-Za-z0-9\u4e00-\u9fff]{2,40}(?:股份有限公司|有限公司|集团|制药|药业|医药|药企|生物|Bio|Pharma))"
)
DRUG_PATTERN = re.compile(r"\b([A-Z]{2,8}-?\d{2,6}|[A-Z]{3,12})\b")
TRIAL_PATTERN = re.compile(r"(?:I{1,3}期|[一二三]期|临床[前一二三]期|Phase\s*[I1-3]{1,3})", re.IGNORECASE)
TIME_PATTERN = re.compile(r"\d{4}年\d{1,2}月\d{1,2}日|\d{4}-\d{1,2}-\d{1,2}")

INDICATION_TERMS = [
    "非小细胞肺癌",
    "肺纤维化",
    "肿瘤",
    "肺癌",
    "癌症",
]
GEO_TERMS = [
    "中国",
    "美国",
    "上海",
    "北京",
    "广州",
    "深圳",
    "江苏",
    "浙江",
]


def normalize_text(value: str) -> str:
    return re.sub(r"\s+", " ", value.strip())


def evidence_span(text: str, start: int, end: int, window: int = 48) -> str:
    s = max(0, start - window)
    e = min(len(text), end + window)
    return text[s:e]


def dedupe_entities(entities: List[EntityRecord]) -> List[EntityRecord]:
    seen: set[Tuple[str, str, int, int]] = set()
    output: List[EntityRecord] = []
    for item in entities:
        key = (item.entity_type, item.text, item.start, item.end)
        if key in seen:
            continue
        seen.add(key)
        output.append(item)
    return output


def extract_entities(text: str, max_entities: int) -> List[EntityRecord]:
    entities: List[EntityRecord] = []
    counter = 1

    for match in COMPANY_PATTERN.finditer(text):
        entities.append(
            EntityRecord(
                entity_tmp_id=f"e{counter}",
                text=match.group(1),
                normalized_text=normalize_text(match.group(1)),
                entity_type="company",
                start=match.start(1),
                end=match.end(1),
                confidence=0.93,
                evidence_span=evidence_span(text, match.start(1), match.end(1)),
            )
        )
        counter += 1

    for match in DRUG_PATTERN.finditer(text):
        token = match.group(1)
        if len(token) < 3:
            continue
        entities.append(
            EntityRecord(
                entity_tmp_id=f"e{counter}",
                text=token,
                normalized_text=token,
                entity_type="drug",
                start=match.start(1),
                end=match.end(1),
                confidence=0.86,
                evidence_span=evidence_span(text, match.start(1), match.end(1)),
            )
        )
        counter += 1

    for term in INDICATION_TERMS:
        for match in re.finditer(re.escape(term), text):
            entities.append(
                EntityRecord(
                    entity_tmp_id=f"e{counter}",
                    text=term,
                    normalized_text=term,
                    entity_type="indication",
                    start=match.start(),
                    end=match.end(),
                    confidence=0.9,
                    evidence_span=evidence_span(text, match.start(), match.end()),
                )
            )
            counter += 1

    for term in GEO_TERMS:
        for match in re.finditer(re.escape(term), text):
            entities.append(
                EntityRecord(
                    entity_tmp_id=f"e{counter}",
                    text=term,
                    normalized_text=term,
                    entity_type="geography",
                    start=match.start(),
                    end=match.end(),
                    confidence=0.89,
                    evidence_span=evidence_span(text, match.start(), match.end()),
                )
            )
            counter += 1

    for match in TRIAL_PATTERN.finditer(text):
        entities.append(
            EntityRecord(
                entity_tmp_id=f"e{counter}",
                text=match.group(0),
                normalized_text=normalize_text(match.group(0)),
                entity_type="clinical_trial",
                start=match.start(),
                end=match.end(),
                confidence=0.84,
                evidence_span=evidence_span(text, match.start(), match.end()),
            )
        )
        counter += 1

    for match in TIME_PATTERN.finditer(text):
        entities.append(
            EntityRecord(
                entity_tmp_id=f"e{counter}",
                text=match.group(0),
                normalized_text=match.group(0),
                entity_type="time",
                start=match.start(),
                end=match.end(),
                confidence=0.94,
                evidence_span=evidence_span(text, match.start(), match.end()),
            )
        )
        counter += 1

    deduped = dedupe_entities(entities)
    limited = deduped[: max(1, max_entities)]
    for idx, entity in enumerate(limited, start=1):
        entity.entity_tmp_id = f"e{idx}"
    return limited


def find_first_entity(entities: List[EntityRecord], entity_type: str) -> Optional[EntityRecord]:
    for item in entities:
        if item.entity_type == entity_type:
            return item
    return None


def find_all_entities(entities: List[EntityRecord], entity_type: str) -> List[EntityRecord]:
    return [item for item in entities if item.entity_type == entity_type]


def extract_relations(text: str, entities: List[EntityRecord], max_relations: int) -> List[RelationRecord]:
    relations: List[RelationRecord] = []
    relation_id = 1

    companies = find_all_entities(entities, "company")
    drugs = find_all_entities(entities, "drug")
    indications = find_all_entities(entities, "indication")
    geos = find_all_entities(entities, "geography")

    if ("投资" in text or "融资" in text) and len(companies) >= 2:
        relations.append(
            RelationRecord(
                relation_tmp_id=f"r{relation_id}",
                source_tmp_id=companies[0].entity_tmp_id,
                target_tmp_id=companies[1].entity_tmp_id,
                relation_type="invests_in",
                confidence=0.9,
                evidence_span=evidence_span(
                    text,
                    min(companies[0].start, companies[1].start),
                    max(companies[0].end, companies[1].end),
                ),
            )
        )
        relation_id += 1

    if ("合作" in text or "授权" in text) and len(companies) >= 2:
        relations.append(
            RelationRecord(
                relation_tmp_id=f"r{relation_id}",
                source_tmp_id=companies[0].entity_tmp_id,
                target_tmp_id=companies[1].entity_tmp_id,
                relation_type="licensing",
                confidence=0.86,
                evidence_span=evidence_span(
                    text,
                    min(companies[0].start, companies[1].start),
                    max(companies[0].end, companies[1].end),
                ),
            )
        )
        relation_id += 1

    if len(companies) >= 1 and len(drugs) >= 1 and ("研发" in text or "推进" in text or "管线" in text):
        relations.append(
            RelationRecord(
                relation_tmp_id=f"r{relation_id}",
                source_tmp_id=companies[0].entity_tmp_id,
                target_tmp_id=drugs[0].entity_tmp_id,
                relation_type="owns_pipeline",
                confidence=0.84,
                evidence_span=evidence_span(
                    text,
                    min(companies[0].start, drugs[0].start),
                    max(companies[0].end, drugs[0].end),
                ),
            )
        )
        relation_id += 1

    if len(drugs) >= 1 and len(indications) >= 1 and ("治疗" in text or "用于" in text or "适应症" in text):
        relations.append(
            RelationRecord(
                relation_tmp_id=f"r{relation_id}",
                source_tmp_id=drugs[0].entity_tmp_id,
                target_tmp_id=indications[0].entity_tmp_id,
                relation_type="treats",
                confidence=0.88,
                evidence_span=evidence_span(
                    text,
                    min(drugs[0].start, indications[0].start),
                    max(drugs[0].end, indications[0].end),
                ),
            )
        )
        relation_id += 1

    if len(companies) >= 1 and len(geos) >= 1 and ("位于" in text or "总部" in text or "注册于" in text):
        relations.append(
            RelationRecord(
                relation_tmp_id=f"r{relation_id}",
                source_tmp_id=companies[0].entity_tmp_id,
                target_tmp_id=geos[0].entity_tmp_id,
                relation_type="located_in",
                confidence=0.87,
                evidence_span=evidence_span(
                    text,
                    min(companies[0].start, geos[0].start),
                    max(companies[0].end, geos[0].end),
                ),
            )
        )

    return relations[: max(1, max_relations)]


def extract_events(text: str, entities: List[EntityRecord]) -> List[EventRecord]:
    events: List[EventRecord] = []
    event_id = 1

    trial_trigger = re.search(r"(进入|开展|完成)(I{1,3}期|[一二三]期|临床)", text)
    if trial_trigger:
        events.append(
            EventRecord(
                event_tmp_id=f"ev{event_id}",
                event_type="trial_progress_event",
                trigger=trial_trigger.group(0),
                start=trial_trigger.start(),
                end=trial_trigger.end(),
                confidence=0.87,
                arguments=[
                    EventArgument(role="subject", value=entities[0].text, entity_tmp_id=entities[0].entity_tmp_id)
                ]
                if entities
                else [],
                evidence_span=evidence_span(text, trial_trigger.start(), trial_trigger.end()),
            )
        )
        event_id += 1

    financing_trigger = re.search(r"(融资|投资|募资|战略投资)", text)
    if financing_trigger:
        events.append(
            EventRecord(
                event_tmp_id=f"ev{event_id}",
                event_type="financing_event",
                trigger=financing_trigger.group(0),
                start=financing_trigger.start(),
                end=financing_trigger.end(),
                confidence=0.9,
                arguments=[
                    EventArgument(role="subject", value=item.text, entity_tmp_id=item.entity_tmp_id)
                    for item in find_all_entities(entities, "company")[:2]
                ],
                evidence_span=evidence_span(text, financing_trigger.start(), financing_trigger.end()),
            )
        )
        event_id += 1

    regulatory_trigger = re.search(r"(获批|批准|IND|NDA|BLA)", text, re.IGNORECASE)
    if regulatory_trigger:
        events.append(
            EventRecord(
                event_tmp_id=f"ev{event_id}",
                event_type="regulatory_event",
                trigger=regulatory_trigger.group(0),
                start=regulatory_trigger.start(),
                end=regulatory_trigger.end(),
                confidence=0.89,
                arguments=[
                    EventArgument(role="subject", value=item.text, entity_tmp_id=item.entity_tmp_id)
                    for item in find_all_entities(entities, "drug")[:1]
                ],
                evidence_span=evidence_span(text, regulatory_trigger.start(), regulatory_trigger.end()),
            )
        )

    return events


app = FastAPI(
    title="IE Extractor Microservice",
    description="Deterministic IE extractor skeleton service for shadow evaluation.",
    version=SERVICE_VERSION,
)
app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_credentials=CORS_ALLOW_CREDENTIALS,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/healthz")
async def healthz() -> Dict[str, Any]:
    return {
        "status": "ok",
        "service": SERVICE_NAME,
        "version": SERVICE_VERSION,
        "model_version": MODEL_VERSION,
        "uptime_sec": int(time.time() - APP_STARTED_AT),
    }


@app.get("/health")
async def health() -> Dict[str, Any]:
    return {
        "status": "healthy",
        "service": SERVICE_NAME,
        "version": SERVICE_VERSION,
        "timestamp": datetime.utcnow().isoformat(),
    }


@app.get("/ready")
async def ready() -> Dict[str, Any]:
    return {"status": "ready", "checks": {"extractor": "available"}}


@app.get("/metrics")
async def metrics() -> Dict[str, Any]:
    return {"service": SERVICE_NAME, "metrics": METRICS}


@app.post("/v1/hello/challenge", response_model=HelloChallengeResponse)
async def hello_challenge(req: HelloChallengeRequest) -> HelloChallengeResponse:
    now_ms = int(time.time() * 1000)
    max_drift_ms = TRUST_ALLOWED_CLOCK_SKEW_SEC * 1000
    if abs(now_ms - req.timestamp_ms) > max_drift_ms:
        raise HTTPException(
            status_code=401,
            detail={
                "code": "TRUST_TIMESTAMP_INVALID",
                "message": "Client timestamp drift is out of allowed window.",
            },
        )

    if TRUST_ALLOWED_CLIENT_IDS and req.client_id not in TRUST_ALLOWED_CLIENT_IDS:
        raise HTTPException(
            status_code=403,
            detail={
                "code": "TRUST_CLIENT_NOT_ALLOWED",
                "message": "Client id is not in allow-list.",
            },
        )

    issued_at_ms = now_ms
    expires_at_ms = now_ms + TRUST_CHALLENGE_TTL_SEC * 1000
    challenge_payload = _build_challenge_payload(req, issued_at_ms, expires_at_ms)
    challenge_raw = _canonical_json(challenge_payload)
    key_id = TRUST_ACTIVE_KEY_ID
    challenge_signature = _sign_message(TRUST_KEYRING[key_id], challenge_raw)
    session_token = _build_session_token(challenge_payload, key_id)
    challenge_compact = _b64url_encode(challenge_raw.encode("utf-8"))

    return HelloChallengeResponse(
        service=SERVICE_NAME,
        model_version=MODEL_VERSION,
        algorithm="hmac-sha256",
        key_id=key_id,
        challenge=challenge_compact,
        challenge_signature=challenge_signature,
        issued_at_ms=issued_at_ms,
        expires_at_ms=expires_at_ms,
        session_token=session_token,
    )


@app.post("/v1/extract", response_model=ExtractResponse)
async def extract(req: ExtractRequest, request: Request) -> ExtractResponse:
    METRICS["request_count"] += 1
    started = time.time()
    trace_id = request.headers.get("X-Trace-Id")
    client_id = request.headers.get("X-IE-Client-Id", "")
    org = request.headers.get("X-IE-Org", "")
    env = request.headers.get("X-IE-Env", "")
    tenant_id = request.headers.get("X-Tenant-Id", "")

    if TRUST_BOOTSTRAP_REQUIRED:
        session_token = request.headers.get("X-IE-Session-Token")
        if not session_token:
            METRICS["failure_count"] += 1
            METRICS["last_error"] = "TRUST_SESSION_TOKEN_REQUIRED"
            raise HTTPException(
                status_code=401,
                detail={
                    "code": "TRUST_SESSION_TOKEN_REQUIRED",
                    "message": "Signed hello challenge is required before extract calls.",
                },
            )
        verified, reason, payload = _verify_session_token(session_token)
        if not verified or payload is None:
            METRICS["failure_count"] += 1
            METRICS["last_error"] = f"TRUST_SESSION_TOKEN_INVALID: {reason}"
            raise HTTPException(
                status_code=401,
                detail={
                    "code": "TRUST_SESSION_TOKEN_INVALID",
                    "message": reason or "Session token verification failed.",
                },
            )

        if client_id and payload.get("aud") != client_id:
            raise HTTPException(
                status_code=401,
                detail={
                    "code": "TRUST_CLIENT_MISMATCH",
                    "message": "Client id does not match session token audience.",
                },
            )
        if tenant_id and payload.get("tenant_id") != tenant_id:
            raise HTTPException(
                status_code=401,
                detail={
                    "code": "TRUST_TENANT_MISMATCH",
                    "message": "Tenant id does not match session token.",
                },
            )
        if org and payload.get("organization") != org:
            raise HTTPException(
                status_code=401,
                detail={
                    "code": "TRUST_ORGANIZATION_MISMATCH",
                    "message": "Organization does not match session token.",
                },
            )
        if env and payload.get("environment") != env:
            raise HTTPException(
                status_code=401,
                detail={
                    "code": "TRUST_ENVIRONMENT_MISMATCH",
                    "message": "Environment does not match session token.",
                },
            )

    if req.mode == "disclosure":
        missing_url = [item.item_id for item in req.items if not item.source_url]
        if missing_url:
            METRICS["failure_count"] += 1
            METRICS["last_error"] = f"DISCLOSURE_EVIDENCE_REQUIRED: {','.join(missing_url)}"
            raise HTTPException(
                status_code=422,
                detail={
                    "code": "DISCLOSURE_EVIDENCE_REQUIRED",
                    "message": "Disclosure mode requires source_url for every item.",
                    "items": missing_url,
                },
            )

    try:
        results: List[ItemResult] = []
        for item in req.items:
            item_started = time.time()
            entities: List[EntityRecord] = []
            relations: List[RelationRecord] = []
            events: List[EventRecord] = []

            if "ner" in req.task_types:
                entities = extract_entities(item.text, req.options.max_entities_per_item)
            if "re" in req.task_types:
                relations = extract_relations(item.text, entities, req.options.max_relations_per_item)
            if "ee" in req.task_types:
                events = extract_events(item.text, entities)

            if req.mode == "disclosure":
                missing_evidence = any(
                    not bool(record.evidence_span)
                    for record in [*entities, *relations, *events]
                )
                if missing_evidence:
                    METRICS["failure_count"] += 1
                    METRICS["last_error"] = "DISCLOSURE_EVIDENCE_REQUIRED: missing evidence_span"
                    raise HTTPException(
                        status_code=422,
                        detail={
                            "code": "DISCLOSURE_EVIDENCE_REQUIRED",
                            "message": "Disclosure mode requires evidence_span for extracted records.",
                            "item_id": item.item_id,
                        },
                    )

            results.append(
                ItemResult(
                    item_id=item.item_id,
                    entities=entities,
                    relations=relations,
                    events=events,
                    quality={
                        "inference_ms": int((time.time() - item_started) * 1000),
                        "warnings": [],
                    },
                )
            )

        METRICS["success_count"] += 1
        return ExtractResponse(
            trace_id=trace_id,
            mode=req.mode,
            model_version=MODEL_VERSION,
            results=results,
            errors=[],
        )
    except HTTPException:
        raise
    except Exception as error:
        METRICS["failure_count"] += 1
        METRICS["last_error"] = str(error)
        raise HTTPException(
            status_code=500,
            detail={
                "code": "MODEL_INFERENCE_FAILED",
                "message": str(error),
            },
        )
    finally:
        _ = int((time.time() - started) * 1000)


if __name__ == "__main__":
    import uvicorn

    port = int(os.getenv("PORT", "8004"))
    uvicorn.run(app, host="0.0.0.0", port=port)
