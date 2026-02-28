from fastapi import FastAPI, HTTPException, BackgroundTasks, Request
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


class AgentStatus(str, Enum):
    IDLE = "idle"
    BUSY = "busy"
    ERROR = "error"


class TaskStatus(str, Enum):
    PENDING = "pending"
    RUNNING = "running"
    COMPLETED = "completed"
    FAILED = "failed"
    CANCELLED = "cancelled"


@dataclass
class Agent:
    agent_id: str
    name: str
    agent_type: str
    status: AgentStatus = AgentStatus.IDLE
    config: Dict[str, Any] = field(default_factory=dict)
    current_task_id: Optional[str] = None
    created_at: datetime = field(default_factory=datetime.now)


@dataclass
class AgentTask:
    task_id: str
    agent_id: str
    tenant_id: str
    name: str
    task_type: str
    input_data: Dict[str, Any]
    status: TaskStatus = TaskStatus.PENDING
    priority: str = "normal"
    result_data: Optional[Dict[str, Any]] = None
    error_message: Optional[str] = None
    progress: int = 0
    started_at: Optional[datetime] = None
    completed_at: Optional[datetime] = None
    created_at: datetime = field(default_factory=datetime.now)


class CreateAgentRequest(BaseModel):
    name: str = Field(..., description="Agent名称")
    agent_type: str = Field(..., description="Agent类型")
    config: Optional[Dict[str, Any]] = Field(default_factory=dict, description="Agent配置")
    tenant_id: str = Field(..., description="租户ID")


class CreateTaskRequest(BaseModel):
    agent_id: str = Field(..., description="Agent ID")
    tenant_id: str = Field(..., description="租户ID")
    name: str = Field(..., description="任务名称")
    task_type: str = Field(..., description="任务类型")
    input_data: Optional[Dict[str, Any]] = Field(default_factory=dict, description="输入数据")
    priority: Optional[str] = Field("normal", description="优先级")


class AgentResponse(BaseModel):
    agent_id: str
    name: str
    agent_type: str
    status: str
    config: Dict[str, Any]
    current_task_id: Optional[str]
    created_at: str


class TaskResponse(BaseModel):
    task_id: str
    agent_id: str
    tenant_id: str
    name: str
    task_type: str
    status: str
    priority: str
    progress: int
    created_at: str
    started_at: Optional[str]
    completed_at: Optional[str]
    result_data: Optional[Dict[str, Any]]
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


agents: Dict[str, Agent] = {}
tasks: Dict[str, AgentTask] = {}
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
        "iss": "biotech-agent",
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
        "iss": "biotech-agent",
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


async def simulate_task_execution(task: AgentTask, agent: Agent):
    agent.status = AgentStatus.BUSY
    agent.current_task_id = task.task_id
    task.status = TaskStatus.RUNNING
    task.started_at = datetime.now()

    logger.info(f"Starting task {task.task_id} on agent {agent.agent_id}")

    try:
        for progress in range(10, 101, 10):
            await asyncio.sleep(0.3)
            task.progress = progress
            logger.info(f"Task {task.task_id} progress: {progress}%")

        task.result_data = {
            "summary": "任务执行完成",
            "output": {"result": "success", "data": "generated content"},
            "agent_notes": "本次执行使用了优化后的推理策略"
        }
        task.status = TaskStatus.COMPLETED
        task.completed_at = datetime.now()
        logger.info(f"Task {task.task_id} completed successfully")
    except Exception as e:
        task.status = TaskStatus.FAILED
        task.error_message = str(e)
        task.completed_at = datetime.now()
        logger.error(f"Task {task.task_id} failed: {e}")
    finally:
        agent.status = AgentStatus.IDLE
        agent.current_task_id = None


@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info("Biotech Agent service starting...")
    default_agent = Agent(
        agent_id=str(uuid.uuid4()),
        name="Default Research Agent",
        agent_type="research"
    )
    agents[default_agent.agent_id] = default_agent
    logger.info(f"Created default agent: {default_agent.agent_id}")
    yield
    logger.info("Biotech Agent service shutting down...")


app = FastAPI(
    title="Biotech Agent Microservice",
    description="生物医药智能体微服务 - 生产级",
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
        service="biotech-agent",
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
        "service": "biotech-agent",
        "version": "2.0.0",
        "timestamp": datetime.now().isoformat(),
        "uptime": uptime
    }


@app.get("/ready")
async def readiness_check():
    return {"status": "ready", "checks": {"agents": "available", "queue": "ready"}}


@app.get("/")
async def root():
    return {
        "service": "biotech-agent",
        "version": "2.0.0",
        "endpoints": [
            "GET /health",
            "GET /ready",
            "GET /metrics",
            "GET /api/v1/agents",
            "POST /api/v1/agents",
            "GET /api/v1/agents/{agent_id}",
            "GET /api/v1/tasks",
            "POST /api/v1/tasks",
            "GET /api/v1/tasks/{task_id}",
        ]
    }


@app.get("/metrics")
async def get_metrics():
    total_agents = len(agents)
    active_agents = sum(1 for a in agents.values() if a.status == AgentStatus.BUSY)
    total_tasks = len(tasks)
    completed_tasks = sum(1 for t in tasks.values() if t.status == TaskStatus.COMPLETED)
    failed_tasks = sum(1 for t in tasks.values() if t.status == TaskStatus.FAILED)
    running_tasks = sum(1 for t in tasks.values() if t.status == TaskStatus.RUNNING)

    return {
        "service": "biotech-agent",
        "timestamp": datetime.now().isoformat(),
        "metrics": {
            "total_agents": total_agents,
            "active_agents": active_agents,
            "total_tasks": total_tasks,
            "completed_tasks": completed_tasks,
            "failed_tasks": failed_tasks,
            "running_tasks": running_tasks,
            "avg_task_progress": sum(t.progress for t in tasks.values()) / max(1, total_tasks)
        }
    }


@app.get("/api/v1/agents", response_model=List[AgentResponse])
async def list_agents(tenant_id: Optional[str] = None, agent_type: Optional[str] = None, status: Optional[str] = None):
    filtered_agents = list(agents.values())

    if tenant_id:
        filtered_agents = [a for a in filtered_agents]
    if agent_type:
        filtered_agents = [a for a in filtered_agents if a.agent_type == agent_type]
    if status:
        filtered_agents = [a for a in filtered_agents if a.status.value == status]

    return [
        {
            "agent_id": agent.agent_id,
            "name": agent.name,
            "agent_type": agent.agent_type,
            "status": agent.status.value,
            "config": agent.config,
            "current_task_id": agent.current_task_id,
            "created_at": agent.created_at.isoformat()
        }
        for agent in filtered_agents
    ]


@app.post("/api/v1/agents", response_model=AgentResponse)
async def create_agent(request: CreateAgentRequest):
    agent_id = str(uuid.uuid4())
    agent = Agent(
        agent_id=agent_id,
        name=request.name,
        agent_type=request.agent_type,
        config=request.config or {}
    )
    agents[agent_id] = agent

    logger.info(f"Created agent {agent_id}: {request.name}")

    return {
        "agent_id": agent.agent_id,
        "name": agent.name,
        "agent_type": agent.agent_type,
        "status": agent.status.value,
        "config": agent.config,
        "current_task_id": agent.current_task_id,
        "created_at": agent.created_at.isoformat()
    }


@app.get("/api/v1/agents/{agent_id}", response_model=AgentResponse)
async def get_agent(agent_id: str):
    if agent_id not in agents:
        raise HTTPException(status_code=404, detail="Agent not found")

    agent = agents[agent_id]
    return {
        "agent_id": agent.agent_id,
        "name": agent.name,
        "agent_type": agent.agent_type,
        "status": agent.status.value,
        "config": agent.config,
        "current_task_id": agent.current_task_id,
        "created_at": agent.created_at.isoformat()
    }


@app.get("/api/v1/tasks", response_model=List[TaskResponse])
async def list_tasks(tenant_id: Optional[str] = None, agent_id: Optional[str] = None, status: Optional[str] = None):
    filtered_tasks = list(tasks.values())

    if tenant_id:
        filtered_tasks = [t for t in filtered_tasks if t.tenant_id == tenant_id]
    if agent_id:
        filtered_tasks = [t for t in filtered_tasks if t.agent_id == agent_id]
    if status:
        filtered_tasks = [t for t in filtered_tasks if t.status.value == status]

    return [
        {
            "task_id": task.task_id,
            "agent_id": task.agent_id,
            "tenant_id": task.tenant_id,
            "name": task.name,
            "task_type": task.task_type,
            "status": task.status.value,
            "priority": task.priority,
            "progress": task.progress,
            "created_at": task.created_at.isoformat(),
            "started_at": task.started_at.isoformat() if task.started_at else None,
            "completed_at": task.completed_at.isoformat() if task.completed_at else None,
            "result_data": task.result_data,
            "error_message": task.error_message
        }
        for task in filtered_tasks
    ]


@app.post("/api/v1/tasks", response_model=Dict[str, Any])
async def create_task(request: CreateTaskRequest, background_tasks: BackgroundTasks):
    if request.agent_id not in agents:
        raise HTTPException(status_code=404, detail="Agent not found")

    agent = agents[request.agent_id]
    if agent.status == AgentStatus.BUSY:
        raise HTTPException(status_code=409, detail="Agent is busy")

    task_id = str(uuid.uuid4())
    task = AgentTask(
        task_id=task_id,
        agent_id=request.agent_id,
        tenant_id=request.tenant_id,
        name=request.name,
        task_type=request.task_type,
        input_data=request.input_data or {},
        priority=request.priority or "normal"
    )
    tasks[task_id] = task

    background_tasks.add_task(simulate_task_execution, task, agent)
    logger.info(f"Created task {task_id} for agent {request.agent_id}")

    return {
        "status": "started",
        "message": "Task created and started",
        "task_id": task_id,
        "agent_id": request.agent_id
    }


@app.get("/api/v1/tasks/{task_id}", response_model=TaskResponse)
async def get_task(task_id: str):
    if task_id not in tasks:
        raise HTTPException(status_code=404, detail="Task not found")

    task = tasks[task_id]
    return {
        "task_id": task.task_id,
        "agent_id": task.agent_id,
        "tenant_id": task.tenant_id,
        "name": task.name,
        "task_type": task.task_type,
        "status": task.status.value,
        "priority": task.priority,
        "progress": task.progress,
        "created_at": task.created_at.isoformat(),
        "started_at": task.started_at.isoformat() if task.started_at else None,
        "completed_at": task.completed_at.isoformat() if task.completed_at else None,
        "result_data": task.result_data,
        "error_message": task.error_message
    }


if __name__ == "__main__":
    import uvicorn
    port = int(os.getenv("PORT", "8003"))
    uvicorn.run(app, host="0.0.0.0", port=port)
