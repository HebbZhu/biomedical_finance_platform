'''
# 开发环境初始化与本地部署指南 (v1.0)

**文档目标**: 本指南为开发团队提供一个标准的、可重复的本地开发环境搭建流程。旨在通过Docker容器化技术，消除“在我机器上可以跑”的问题，确保所有开发者拥有一个与生产环境高度一致的、一键启动的开发工作区。

**技术栈核心**:
- **编排**: Docker Compose
- **后端**: Python 3.11 / FastAPI
- **任务队列**: Celery / Redis
- **前端**: Node.js / Vite / React

---

## 第一步：先决条件

请确保您的开发机器已安装以下软件，并能正常运行：

1.  **Git**: 用于版本控制。
2.  **Docker Engine**: 用于运行容器。 (推荐最新稳定版)
3.  **Docker Compose**: 用于编排多容器应用。 (通常随Docker Desktop一同安装)

---

## 第二步：项目初始化

1.  **创建项目根目录**:

    ```bash
    mkdir biopharm-valuation-engine
    cd biopharm-valuation-engine
    ```

2.  **初始化Git仓库**:

    ```bash
    git init
    ```

3.  **创建`.gitignore`文件**:
    这是至关重要的一步，用于防止将不必要的文件（如虚拟环境、缓存、密钥）提交到代码库。创建一个名为`.gitignore`的文件，并填入以下内容：

    ```gitignore
    # Python
    __pycache__/
    *.pyc
    .env
    venv/
    .idea/
    .vscode/

    # Node
    node_modules/
    dist/
    .npm

    # Docker
    docker-compose.override.yml

    # OS
    .DS_Store
    Thumbs.db
    ```

4.  **创建项目目录结构**:
    在项目根目录下，创建以下子目录。这将形成我们整个项目的骨架。

    ```bash
    mkdir -p backend/app frontend
    ```

    完成后，您的项目结构应如下所示：

    ```
    biopharm-valuation-engine/
    ├── .git/
    ├── .gitignore
    ├── backend/
    │   └── app/
    └── frontend/
    ```

---

## 第三步：配置后端服务 (FastAPI + Celery)

1.  **创建后端Dockerfile**:
    在`backend/`目录下，创建一个名为`Dockerfile`的文件。这个文件定义了如何构建我们的后端服务镜像。

    ```dockerfile
    # 使用官方Python镜像作为基础
    FROM python:3.11-slim

    # 设置工作目录
    WORKDIR /app

    # 安装诗歌依赖管理工具
    RUN pip install poetry

    # 复制依赖定义文件
    COPY poetry.lock pyproject.toml /app/

    # 安装项目依赖，不安装开发依赖
    RUN poetry install --no-dev

    # 复制所有后端代码到工作目录
    COPY ./app /app/app

    # 暴露端口
    EXPOSE 8000

    # 容器启动时运行的命令
    # 使用poetry run来确保在正确的虚拟环境中运行
    CMD ["poetry", "run", "uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
    ```

2.  **定义后端依赖**:
    在`backend/`目录下，创建`pyproject.toml`文件来管理Python依赖。

    ```toml
    [tool.poetry]
    name = "valuation-backend"
    version = "0.1.0"
    description = ""
    authors = ["Your Name <you@example.com>"]

    [tool.poetry.dependencies]
    python = "^3.11"
    fastapi = "^0.104.1"
    uvicorn = {extras = ["standard"], version = "^0.24.0"}
    celery = {extras = ["redis"], version = "^5.3.6"}
    pydantic = "^2.5.2"
    redis = "^5.0.1"
    # ... 其他核心依赖 ...

    [tool.poetry.dev-dependencies]
    pytest = "^7.4.3"
    # ... 其他开发依赖 ...

    [build-system]
    requires = ["poetry-core>=1.0.0"]
    build-backend = "poetry.core.masonry.api"
    ```

3.  **创建后端入口文件**:
    在`backend/app/`目录下，创建`main.py`。

    ```python
    from fastapi import FastAPI

    app = FastAPI(title="BioPharm Valuation Engine API")

    @app.get("/")
    def read_root():
        return {"message": "Welcome to the Valuation Engine API"}

    # 这里将是我们未来定义所有API端点的地方
    ```

---

## 第四步：配置前端服务 (React)

1.  **创建前端Dockerfile**:
    在`frontend/`目录下，创建`Dockerfile`。

    ```dockerfile
    # Stage 1: Build the React app
    FROM node:18-alpine AS build
    WORKDIR /app
    COPY package*.json ./
    RUN npm install
    COPY . .
    RUN npm run build

    # Stage 2: Serve the app with Nginx
    FROM nginx:1.25-alpine
    COPY --from=build /app/dist /usr/share/nginx/html
    # 复制Nginx配置（如果需要自定义路由）
    # COPY nginx.conf /etc/nginx/conf.d/default.conf
    EXPOSE 80
    CMD ["nginx", "-g", "daemon off;"]
    ```

2.  **创建前端`package.json`**:
    在`frontend/`目录下，创建`package.json`。为快速启动，您可以先用`npm create vite@latest . -- --template react-ts`初始化一个Vite + React + TS项目，然后再进行调整。

---

## 第五步：编排所有服务 (Docker Compose)

这是将所有服务串联起来的核心。在项目**根目录**下，创建`docker-compose.yml`文件。

```yaml
version: '3.8'

services:
  # 后端API服务
  backend:
    build:
      context: ./backend
    ports:
      - "8000:8000"
    volumes:
      - ./backend/app:/app/app  # 将本地代码挂载到容器，实现热重载
    environment:
      - CELERY_BROKER_URL=redis://redis:6379/0
      - CELERY_RESULT_BACKEND=redis://redis:6379/0
    depends_on:
      - redis
    command: poetry run uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload

  # Celery后台任务执行者
  worker:
    build:
      context: ./backend
    volumes:
      - ./backend/app:/app/app
    environment:
      - CELERY_BROKER_URL=redis://redis:6379/0
      - CELERY_RESULT_BACKEND=redis://redis:6379/0
    depends_on:
      - redis
    command: poetry run celery -A app.celery_worker worker --loglevel=info

  # Redis服务，用于Celery的消息代理和结果存储
  redis:
    image: "redis:7-alpine"
    ports:
      - "6379:6379"

  # 前端服务
  frontend:
    build:
      context: ./frontend
    ports:
      - "3000:80"
    volumes:
      - ./frontend/src:/app/src # 挂载src目录以实现热重载

```

---

## 第六步：启动与验证

1.  **一键启动所有服务**:
    在项目根目录下，运行以下命令：

    ```bash
    docker-compose up --build
    ```
    `--build`参数会强制重新构建镜像。首次启动时需要，后续如果只修改代码则无需此参数。

2.  **验证服务是否正常运行**:
    - **后端API**: 打开浏览器，访问 `http://localhost:8000`。您应该能看到 `{"message":"Welcome to the Valuation Engine API"}`。
    - **前端应用**: 访问 `http://localhost:3000`。您应该能看到React的默认欢迎页面。
    - **Celery Worker**: 在`docker-compose up`的输出日志中，您应该能看到Celery worker成功连接到Redis并已准备好接收任务的日志。

---

## 第七步：故障排除

- **端口冲突**: 如果8000或3000端口已被占用，请在`docker-compose.yml`中修改映射的本地端口（如`"8001:8000"`）。
- **依赖安装失败**: 检查`pyproject.toml`或`package.json`中的依赖项拼写是否正确，并确保网络连接正常。
- **热重载不生效**: 确认`docker-compose.yml`中的`volumes`路径挂载正确。


**结论**: 遵循本指南，任何新加入的开发者都可以在几分钟内拥有一个功能齐全、隔离良好且与团队其他成员完全一致的本地开发环境，从而可以立即投入到业务功能的开发中。**这是保障项目开发效率和质量的基石。**
'''
