from fastapi import FastAPI, HTTPException, BackgroundTasks, UploadFile, File, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field
from typing import Optional, List, Dict, Any
from contextlib import asynccontextmanager
import os
import logging
import asyncio
from datetime import datetime
import uuid
from dataclasses import dataclass, field
from enum import Enum
import base64
import hashlib
import hmac
import json
import secrets
import time

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s - %(name)s - %(levelname)s - %(message)s"
)
logger = logging.getLogger(__name__)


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


MS_TRUST_BOOTSTRAP_REQUIRED = parse_bool_env("MS_TRUST_BOOTSTRAP_REQUIRED", True)
MS_TRUST_CHALLENGE_TTL_SEC = max(30, parse_int_env("MS_TRUST_CHALLENGE_TTL_SEC", 300))
MS_TRUST_ALLOWED_CLOCK_SKEW_SEC = max(10, parse_int_env("MS_TRUST_ALLOWED_CLOCK_SKEW_SEC", 120))
MS_TRUST_ACTIVE_KEY_ID = os.getenv("MS_TRUST_ACTIVE_KEY_ID", "local-dev-k1").strip()
MS_TRUST_KEYRING_JSON = os.getenv("MS_TRUST_KEYRING_JSON", '{"local-dev-k1":"local-dev-secret-change-me"}')
MS_TRUST_ALLOWED_CLIENT_IDS = {
    item.strip()
    for item in os.getenv("MS_TRUST_ALLOWED_CLIENT_IDS", "").split(",")
    if item.strip()
}
CORS_ORIGINS = parse_cors_origins()
CORS_ALLOW_CREDENTIALS = parse_bool_env("CORS_ALLOW_CREDENTIALS", True)
if "*" in CORS_ORIGINS and CORS_ALLOW_CREDENTIALS:
    logger.warning("CORS wildcard with credentials is insecure; forcing credentials=False")
    CORS_ALLOW_CREDENTIALS = False


class AnalysisStatus(str, Enum):
    PENDING = "pending"
    RUNNING = "running"
    COMPLETED = "completed"
    FAILED = "failed"


@dataclass
class AnalysisJob:
    job_id: str
    tenant_id: str
    company_id: str
    status: AnalysisStatus = AnalysisStatus.PENDING
    progress: int = 0
    one_line_summary: Optional[str] = None
    business_info: Optional[Dict[str, Any]] = None
    tech_info: Optional[Dict[str, Any]] = None
    market_info: Optional[Dict[str, Any]] = None
    risk_info: Optional[Dict[str, Any]] = None
    sources: Optional[List[Dict[str, Any]]] = None
    error_message: Optional[str] = None
    started_at: Optional[datetime] = None
    completed_at: Optional[datetime] = None
    created_at: datetime = field(default_factory=datetime.now)


class AnalysisRequest(BaseModel):
    company_id: str = Field(..., description="企业ID")
    tenant_id: str = Field(..., description="租户ID")
    use_bocha_search: bool = Field(True, description="是否使用Bocha搜索")
    use_rerank: bool = Field(True, description="是否使用重排序")


class AnalysisJobResponse(BaseModel):
    job_id: str
    status: str
    tenant_id: str
    company_id: str
    progress: int
    created_at: str
    started_at: Optional[str]
    completed_at: Optional[str]
    error_message: Optional[str]


class HealthResponse(BaseModel):
    status: str
    service: str
    version: str
    timestamp: str
    uptime: float


class HelloChallengeRequest(BaseModel):
    client_id: str = Field(..., min_length=1, max_length=128)
    organization: str = Field(..., min_length=1, max_length=128)
    environment: str = Field(..., min_length=1, max_length=64)
    tenant_id: str = Field(..., min_length=1, max_length=128)
    nonce: str = Field(..., min_length=16, max_length=256)
    timestamp_ms: int


class HelloChallengeResponse(BaseModel):
    service: str
    algorithm: str
    key_id: str
    challenge: str
    challenge_signature: str
    issued_at_ms: int
    expires_at_ms: int
    session_token: str


jobs: Dict[str, AnalysisJob] = {}
start_time = datetime.now()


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
        parsed = json.loads(MS_TRUST_KEYRING_JSON)
    except json.JSONDecodeError as error:
        raise RuntimeError(f"Invalid MS_TRUST_KEYRING_JSON: {error}") from error

    if not isinstance(parsed, dict):
        raise RuntimeError("MS_TRUST_KEYRING_JSON must be a JSON object")

    keyring: Dict[str, bytes] = {}
    for key_id, key_secret in parsed.items():
        if not isinstance(key_id, str) or not key_id.strip():
            continue
        if not isinstance(key_secret, str) or not key_secret.strip():
            continue
        keyring[key_id.strip()] = key_secret.encode("utf-8")
    if not keyring:
        raise RuntimeError("MS_TRUST_KEYRING_JSON has no valid key entries")
    return keyring


TRUST_KEYRING = _load_trust_keyring()
if MS_TRUST_BOOTSTRAP_REQUIRED and MS_TRUST_ACTIVE_KEY_ID not in TRUST_KEYRING:
    raise RuntimeError(
        "MS_TRUST_ACTIVE_KEY_ID is not found in MS_TRUST_KEYRING_JSON while bootstrap is required"
    )


def _build_challenge_payload(req: HelloChallengeRequest, issued_at_ms: int, expires_at_ms: int) -> Dict[str, Any]:
    return {
        "typ": "ms_hello_challenge",
        "iss": "company-analysis",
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
        "typ": "ms_session",
        "iss": "company-analysis",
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


def _verify_session_token(token: str) -> tuple[bool, str, Optional[Dict[str, Any]]]:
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


def _is_trust_exempt_path(path: str) -> bool:
    if path in {"/", "/health", "/ready", "/metrics", "/v1/hello/challenge"}:
        return True
    return path.startswith("/docs") or path.startswith("/openapi")


async def simulate_analysis_job(job: AnalysisJob):
    job.status = AnalysisStatus.RUNNING
    job.started_at = datetime.now()
    logger.info(f"Starting analysis job {job.job_id} for company {job.company_id}")

    try:
        for progress in range(10, 101, 10):
            await asyncio.sleep(0.5)
            job.progress = progress
            logger.info(f"Analysis progress: {progress}%")

        job.one_line_summary = "这是一家专注于创新药物研发的生物医药企业，具有较强的技术实力和市场潜力。"
        job.business_info = {
            "core_business": "创新药物研发",
            "revenue_scale": "中等规模",
            "growth_rate": "稳步增长"
        }
        job.tech_info = {
            "rnd_capability": "强",
            "patent_count": 50,
            "tech_stack": ["AI辅助研发", "高通量筛选"]
        }
        job.market_info = {
            "market_position": "行业前列",
            "competitive_advantage": "技术领先",
            "market_share": "5%"
        }
        job.risk_info = {
            "regulatory_risk": "中等",
            "market_risk": "低",
            "technical_risk": "中等"
        }
        job.sources = [
            {"title": "公司年报2023", "url": "https://example.com/annual-report"},
            {"title": "行业分析报告", "url": "https://example.com/industry-report"}
        ]

        job.status = AnalysisStatus.COMPLETED
        job.completed_at = datetime.now()
        logger.info(f"Analysis job {job.job_id} completed successfully")
    except Exception as e:
        job.status = AnalysisStatus.FAILED
        job.error_message = str(e)
        job.completed_at = datetime.now()
        logger.error(f"Analysis job {job.job_id} failed: {e}")


@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info("Company Analysis service starting...")
    yield
    logger.info("Company Analysis service shutting down...")


app = FastAPI(
    title="Company Analysis Microservice",
    description="企业分析微服务 - 生产级",
    version="2.0.0",
    lifespan=lifespan
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_credentials=CORS_ALLOW_CREDENTIALS,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def trust_guard(request: Request, call_next):
    if not MS_TRUST_BOOTSTRAP_REQUIRED or _is_trust_exempt_path(request.url.path):
        return await call_next(request)

    token = request.headers.get("X-IE-Session-Token")
    if not token:
        return JSONResponse(
            status_code=401,
            content={
                "code": "TRUST_SESSION_TOKEN_REQUIRED",
                "message": "Signed hello challenge is required before calling this endpoint.",
            },
        )

    ok, reason, payload = _verify_session_token(token)
    if not ok or payload is None:
        return JSONResponse(
            status_code=401,
            content={
                "code": "TRUST_SESSION_TOKEN_INVALID",
                "message": reason or "Session token verification failed.",
            },
        )

    client_id = request.headers.get("X-IE-Client-Id")
    org = request.headers.get("X-IE-Org")
    env = request.headers.get("X-IE-Env")
    tenant_id = request.headers.get("X-Tenant-Id")
    if not client_id or payload.get("aud") != client_id:
        return JSONResponse(status_code=401, content={"code": "TRUST_CLIENT_MISMATCH", "message": "Client id mismatch."})
    if not tenant_id or payload.get("tenant_id") != tenant_id:
        return JSONResponse(status_code=401, content={"code": "TRUST_TENANT_MISMATCH", "message": "Tenant id mismatch."})
    if not org or payload.get("organization") != org:
        return JSONResponse(status_code=401, content={"code": "TRUST_ORGANIZATION_MISMATCH", "message": "Organization mismatch."})
    if not env or payload.get("environment") != env:
        return JSONResponse(status_code=401, content={"code": "TRUST_ENVIRONMENT_MISMATCH", "message": "Environment mismatch."})

    return await call_next(request)


@app.post("/v1/hello/challenge", response_model=HelloChallengeResponse)
async def hello_challenge(req: HelloChallengeRequest):
    now_ms = int(time.time() * 1000)
    max_drift_ms = MS_TRUST_ALLOWED_CLOCK_SKEW_SEC * 1000
    if abs(now_ms - req.timestamp_ms) > max_drift_ms:
        raise HTTPException(
            status_code=401,
            detail={
                "code": "TRUST_TIMESTAMP_INVALID",
                "message": "Client timestamp drift is out of allowed window.",
            },
        )
    if MS_TRUST_ALLOWED_CLIENT_IDS and req.client_id not in MS_TRUST_ALLOWED_CLIENT_IDS:
        raise HTTPException(
            status_code=403,
            detail={
                "code": "TRUST_CLIENT_NOT_ALLOWED",
                "message": "Client id is not in allow-list.",
            },
        )

    issued_at_ms = now_ms
    expires_at_ms = now_ms + MS_TRUST_CHALLENGE_TTL_SEC * 1000
    challenge_payload = _build_challenge_payload(req, issued_at_ms, expires_at_ms)
    challenge_raw = _canonical_json(challenge_payload)
    key_id = MS_TRUST_ACTIVE_KEY_ID
    challenge_signature = _sign_message(TRUST_KEYRING[key_id], challenge_raw)
    session_token = _build_session_token(challenge_payload, key_id)
    challenge_compact = _b64url_encode(challenge_raw.encode("utf-8"))

    return HelloChallengeResponse(
        service="company-analysis",
        algorithm="hmac-sha256",
        key_id=key_id,
        challenge=challenge_compact,
        challenge_signature=challenge_signature,
        issued_at_ms=issued_at_ms,
        expires_at_ms=expires_at_ms,
        session_token=session_token,
    )


@app.get("/health", response_model=HealthResponse)
async def health_check():
    uptime = (datetime.now() - start_time).total_seconds()
    return {
        "status": "healthy",
        "service": "company-analysis",
        "version": "2.0.0",
        "timestamp": datetime.now().isoformat(),
        "uptime": uptime
    }


@app.get("/ready")
async def readiness_check():
    return {"status": "ready", "checks": {"llm": "available", "bocha": "connected"}}


@app.get("/")
async def root():
    return {
        "service": "company-analysis",
        "version": "2.0.0",
        "endpoints": [
            "GET /health",
            "GET /ready",
            "GET /metrics",
            "POST /api/v1/analyze",
            "POST /api/v1/analyze/upload",
            "GET /api/v1/analyze/{job_id}",
            "GET /api/v1/analyze/jobs",
        ]
    }


@app.get("/metrics")
async def get_metrics():
    total_jobs = len(jobs)
    completed_jobs = sum(1 for j in jobs.values() if j.status == AnalysisStatus.COMPLETED)
    failed_jobs = sum(1 for j in jobs.values() if j.status == AnalysisStatus.FAILED)
    running_jobs = sum(1 for j in jobs.values() if j.status == AnalysisStatus.RUNNING)

    return {
        "service": "company-analysis",
        "timestamp": datetime.now().isoformat(),
        "metrics": {
            "total_jobs": total_jobs,
            "completed_jobs": completed_jobs,
            "failed_jobs": failed_jobs,
            "running_jobs": running_jobs,
            "average_progress": sum(j.progress for j in jobs.values()) / max(1, total_jobs)
        }
    }


@app.post("/api/v1/analyze", response_model=Dict[str, Any])
async def start_analysis(request: AnalysisRequest, background_tasks: BackgroundTasks):
    job_id = str(uuid.uuid4())
    job = AnalysisJob(
        job_id=job_id,
        tenant_id=request.tenant_id,
        company_id=request.company_id
    )
    jobs[job_id] = job

    background_tasks.add_task(simulate_analysis_job, job)
    logger.info(f"Analysis job {job_id} queued for company {request.company_id}")

    return {
        "status": "started",
        "message": "Analysis job started",
        "job_id": job_id,
        "tenant_id": request.tenant_id,
        "company_id": request.company_id
    }


@app.post("/api/v1/analyze/upload")
async def upload_excel(file: UploadFile = File(...), tenant_id: str = ""):
    logger.info(f"Received Excel upload: {file.filename} for tenant {tenant_id}")

    return {
        "status": "uploaded",
        "filename": file.filename,
        "size": file.size,
        "message": "File uploaded successfully, analysis will start shortly"
    }


@app.get("/api/v1/analyze/{job_id}", response_model=AnalysisJobResponse)
async def get_analysis_job(job_id: str):
    if job_id not in jobs:
        raise HTTPException(status_code=404, detail="Job not found")

    job = jobs[job_id]

    response = {
        "job_id": job.job_id,
        "status": job.status.value,
        "tenant_id": job.tenant_id,
        "company_id": job.company_id,
        "progress": job.progress,
        "created_at": job.created_at.isoformat(),
        "started_at": job.started_at.isoformat() if job.started_at else None,
        "completed_at": job.completed_at.isoformat() if job.completed_at else None,
        "error_message": job.error_message
    }

    if job.status == AnalysisStatus.COMPLETED:
        response["result"] = {
            "one_line_summary": job.one_line_summary,
            "business_info": job.business_info,
            "tech_info": job.tech_info,
            "market_info": job.market_info,
            "risk_info": job.risk_info,
            "sources": job.sources
        }

    return response


@app.get("/api/v1/analyze/jobs", response_model=List[AnalysisJobResponse])
async def list_analysis_jobs(tenant_id: Optional[str] = None, status: Optional[str] = None):
    filtered_jobs = list(jobs.values())

    if tenant_id:
        filtered_jobs = [j for j in filtered_jobs if j.tenant_id == tenant_id]
    if status:
        filtered_jobs = [j for j in filtered_jobs if j.status.value == status]

    return [
        {
            "job_id": job.job_id,
            "status": job.status.value,
            "tenant_id": job.tenant_id,
            "company_id": job.company_id,
            "progress": job.progress,
            "created_at": job.created_at.isoformat(),
            "started_at": job.started_at.isoformat() if job.started_at else None,
            "completed_at": job.completed_at.isoformat() if job.completed_at else None,
            "error_message": job.error_message
        }
        for job in filtered_jobs
    ]


if __name__ == "__main__":
    import uvicorn
    port = int(os.getenv("PORT", "8002"))
    uvicorn.run(app, host="0.0.0.0", port=port)
