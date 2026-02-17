# 文档四：后端实现与服务开发指南

**版本**: 1.0
**状态**: 初稿
**负责人**: Manus AI

## 1. 概述

本文档为后端开发团队提供了具体的、可操作的实现指南。它详细阐述了如何基于《文档二：平台架构设计》和《文档三：系统级技术规范》，从零开始搭建一个符合规范的微服务，并提供了核心服务的实现思路和最佳实践。

## 2. 项目结构与初始化

所有后端微服务都应遵循统一的项目结构，以保证一致性和可维护性。

### 2.1 标准目录结构

```
/iam-service/
├── app/
│   ├── __init__.py
│   ├── api/
│   │   ├── __init__.py
│   │   ├── deps.py             # API 依赖注入 (如获取当前用户)
│   │   └── v1/
│   │       ├── __init__.py
│   │       └── endpoints/
│   │           ├── __init__.py
│   │           └── users.py      # 用户相关的 API 端点
│   ├── core/
│   │   ├── __init__.py
│   │   ├── config.py           # 配置加载与管理
│   │   └── security.py         # 密码哈希、JWT 生成与校验
│   ├── crud/
│   │   ├── __init__.py
│   │   └── crud_user.py        # 针对 User 模型的基础增删改查操作
│   ├── db/
│   │   ├── __init__.py
│   │   └── session.py          # 数据库会话管理
│   ├── models/
│   │   ├── __init__.py
│   │   └── user.py             # SQLAlchemy ORM 模型
│   ├── schemas/
│   │   ├── __init__.py
│   │   └── user.py             # Pydantic 数据校验模型
│   └── main.py                 # FastAPI 应用入口
├── tests/
│   ├── __init__.py
│   ├── api/
│   │   └── v1/
│   │       └── test_users.py
│   └── conftest.py             # Pytest 配置文件
├── alembic/
│   └── ...                   # Alembic 数据库迁移文件
├── alembic.ini
├── Dockerfile
├── requirements.txt
└── requirements-dev.txt
```

### 2.2 快速启动一个新服务

1.  **复制模板**: 复制一个标准的服务模板（如 `service-template`）。
2.  **修改配置**: 更新 `app/core/config.py` 中的服务名称和相关配置。
3.  **定义模型**: 在 `app/models/` 和 `app/schemas/` 中定义新的 ORM 和 Pydantic 模型。
4.  **编写 CRUD**: 在 `app/crud/` 中实现对新模型的基础数据库操作。
5.  **创建 API 端点**: 在 `app/api/v1/endpoints/` 中创建新的 API 文件，并实现业务逻辑。
6.  **注册路由**: 在 `app/main.py` 中将新的 API 路由注册到 FastAPI 应用中。
7.  **编写测试**: 在 `tests/` 目录下添加对应的单元测试和集成测试。
8.  **配置 Docker**: 更新 `Dockerfile` 和 `docker-compose.yml`。

## 3. 核心服务实现指南

### 3.1 用户与身份服务 (IAM)

-   **模型**: `User` 模型至少包含 `id`, `email`, `hashed_password`, `is_active`, `is_superuser` 等字段。
-   **认证流程**: 
    1.  用户通过 `/api/v1/iam/login` 端点提供邮箱和密码。
    2.  服务验证凭据，成功后使用 `app/core/security.py` 中的函数生成 Access Token 和 Refresh Token。
    3.  Access Token 用于后续请求的认证，Refresh Token 用于在 Access Token 过期后静默获取新的 Access Token。
-   **依赖注入**: 创建 `app/api/deps.py`，提供 `get_current_user` 和 `get_current_active_superuser` 等依赖项，用于在 API 端点中方便地获取已认证的用户信息。

### 3.2 开放数据平台 (ODP)

-   **适配器模式**: ODP 的核心是适配器模式。创建一个 `BaseAdapter` 抽象基类，定义所有适配器必须实现的接口，如 `connect()`, `fetch_data(query)`, `close()`。
-   **动态加载**: 使用 Python 的 `importlib` 或类似机制，根据配置动态加载和实例化所需的适配器插件。
-   **工作流编排**: 使用 Celery 或 `asyncio` 实现数据编排引擎。一个编排任务可以定义一个由多个适配器任务组成的有向无环图 (DAG)，实现复杂的数据处理流程。
-   **示例**: 创建一个 `BaichuanAdapter`，实现 `fetch_data` 方法，该方法内部调用百川模型的 API，并将结果转换为平台统一的数据格式。

### 3.3 AI 计算层

-   **模型服务化**: 将每个算法或 AI 模型封装在一个独立的 FastAPI 服务中。该服务提供一个简单的 `/predict` 端点。
-   **统一接口**: 所有模型服务都遵循统一的输入输出模式（例如，输入为 JSON，输出也为 JSON），便于上层应用调用。
-   **异步任务**: 对于耗时较长的模型推理任务，应采用异步处理模式。API 接收请求后立即返回一个 `task_id`，客户端可以通过该 `task_id` 查询任务状态和最终结果。
-   **资源隔离**: AI 计算层服务应部署在独立的、配备 GPU 的服务器或容器中，与主应用服务隔离。

## 4. 数据库与数据访问

-   **ORM**: 使用 SQLAlchemy 作为主要的 ORM。模型定义在 `app/models/`。
-   **会话管理**: 使用 FastAPI 的依赖注入系统管理数据库会话的生命周期。在 `app/db/session.py` 中创建会话生成器，并在 API 请求开始时创建会SH会话，在请求结束时自动关闭。
-   **CRUD 分离**: 将原始的数据库增删改查操作封装在 `app/crud/` 目录中。API 层的业务逻辑不应直接操作数据库，而应调用 CRUD 函数，实现逻辑与数据访问的解耦。
-   **数据库迁移**: 使用 Alembic 管理数据库 Schema 的版本。每次模型变更后，都应生成一个新的迁移脚本。

## 5. 最佳实践与代码示例

### 5.1 Pydantic 的广泛使用

-   **请求体验证**: 在 API 端点中，使用 Pydantic 模型作为请求体的类型提示，FastAPI 会自动进行数据验证和转换。
-   **响应体序列化**: 在 API 端点的 `response_model` 参数中指定 Pydantic 模型，FastAPI 会自动将返回的数据序列化为该模型定义的结构。
-   **配置管理**: 使用 Pydantic 的 `BaseSettings` 来构建强类型的配置管理系统，自动从环境变量和 `.env` 文件中加载配置。

### 5.2 依赖注入 (Dependency Injection)

FastAPI 的依赖注入是实现代码解耦和复用的关键。应将通用逻辑（如获取数据库会话、获取当前用户、检查权限）封装成可被注入的依赖项。

```python
# in app/api/deps.py
from app.db.session import SessionLocal

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

# in app/api/v1/endpoints/users.py
from sqlalchemy.orm import Session
from app.api import deps

@router.get("/me", response_model=schemas.User)
def read_users_me(db: Session = Depends(deps.get_db), current_user: models.User = Depends(deps.get_current_active_user)):
    return current_user
```

本文档为后端开发提供了坚实的起点。开发人员应在此基础上，结合具体服务的业务需求，遵循统一的规范和模式进行开发。
