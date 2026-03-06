# Biomedical Finance Platform

生物医药情报平台（BioIntelligence），用于生物医药行业的研究分析、知识图谱、运行监测、招商筛选和平台治理。

当前代码为单仓库形态，包含：
- 用户业务端（`/app/*`）：面向业务用户的分析与操作页面
- 平台治理端（`/platform/*`）：面向内部团队的数据治理、审计、调度与权限管理
- Node.js + Express 主 API（`server/`）
- Prisma + PostgreSQL 数据层（`prisma/`）
- 多个子服务与采集服务（`services/`、`*-ingestion-service/`）

## 1. 技术栈

- 前端：React + TypeScript + Vite + Tailwind + React Query + i18next
- 后端：Node.js + Express + Prisma
- 数据库：PostgreSQL
- 消息/采集：Kafka + Python ingestion services
- 部署：Docker Compose

## 2. 双端入口（重点）

本项目不是“两个仓库”，而是“同一前端应用里的两个业务面”：

- 用户业务端：`http://localhost:3000/app`
- 平台治理端：`http://localhost:3000/platform`

推荐直接访问以下路由验证是否正常：

- 用户端首页：`/app/industry-status/dashboard`
- 平台登录：`/platform/login`

## 3. 本地快速启动（推荐流程）

### 3.1 环境准备

- Node.js 20+
- pnpm 10+
- Docker Desktop（用于本地 PostgreSQL）

### 3.2 一次性初始化

```bash
pnpm install
Copy-Item .env.example .env
pnpm db:start
pnpm db:wait
pnpm db:migrate
pnpm db:seed
pnpm subsystems:sync
```

### 3.3 启动开发环境

```bash
pnpm dev
```

默认端口：
- 前端（Vite）：`http://localhost:3000`
- 后端（Express）：`http://localhost:8000`

说明：如果 `3000` 被占用，Vite 可能自动切到其他端口，请以终端输出为准。

## 4. 登录与账号

### 4.1 用户端登录（`/login`）

- 用户端登录接口：`POST /api/v1/auth/login`
- 开发环境可通过注册页先创建账号：`/register`

### 4.2 平台端登录（`/platform/login`）

平台端需要账号具备平台能力（如 `platform.access`）。

推荐使用 Founder 脚本引导管理员账号：

```bash
$env:FOUNDER_BOOTSTRAP_EMAIL="founder@biomed.local"
$env:FOUNDER_BOOTSTRAP_PASSWORD="YourStrongPassword123!"
$env:FOUNDER_BOOTSTRAP_NAME="Founder Admin"
pnpm admin:bootstrap-founder
```

同时建议在 `.env` 中设置：

```env
FOUNDER_EMAILS=founder@biomed.local
AUTH_REQUIRED=true
```

## 5. 关键脚本

- 开发：`pnpm dev`
- 类型检查：`pnpm check`
- 单元测试：`pnpm test`
- 端到端测试：`pnpm test:e2e`
- 构建：`pnpm build`
- 烟测：`pnpm smoke`、`pnpm smoke:dual-surface`
- 数据库：`pnpm db:start` / `pnpm db:migrate` / `pnpm db:seed`
- 子系统数据同步：`pnpm subsystems:sync`

## 6. Docker Compose（整体验证）

```bash
docker compose up -d
```

`docker-compose.yml` 已包含：
- `db`（PostgreSQL）
- `app`（主应用）
- 三个子系统服务：`industry-status-svc` / `operation-monitoring-svc` / `investment-attraction-svc`
- `kafka`
- Tier1 数据采集服务（clinicaltrials/openfda/pubmed/opentargets/chembl/epidb）

## 7. 当前能力边界（请先知晓）

- 六大子系统路由与页面框架已接入（其中政策服务、企业服务当前为占位）
- 多数 P0 页面可直接展示 seed 数据
- 若看板“空”，通常是数据尚未 `seed/sync`，而非页面坏掉
- 平台端可做治理与运维，不是面向 C 端业务流程页面

## 8. 常见问题排查

### 8.1 页面一直加载 / 黑屏 / 无响应

1. 确认后端是否启动：`http://localhost:8000/api/v1/health`
2. 确认前端端口是否变更（查看 `pnpm dev` 输出）
3. 清理浏览器 localStorage 后重新登录
4. 执行 `pnpm db:seed && pnpm subsystems:sync` 补齐演示数据

### 8.2 平台端登录成功但被拒绝

账号可能没有平台能力。请用 founder 账号或管理员角色登录，并检查 `FOUNDER_EMAILS` 配置。

### 8.3 中英文切换不一致

语言状态由 `localStorage.language` + i18next 管理。入口在设置页，刷新后仍应保持。若出现旧文案，检查是否存在未迁移文案键（尤其历史页面）。

## 9. 目录概览

- `client/`：前端应用（用户端 + 平台端）
- `server/`：Express API 与路由
- `prisma/`：Schema、迁移、seed
- `services/`：子系统服务与网关
- `*-ingestion-service/`：数据采集服务
- `scripts/`：数据同步、烟测、运维脚本
- `docs/`：正式文档体系（唯一可信文档源）

## 10. 文档入口（Single Source of Truth）

- 总览：`docs/README.md`
- 架构与功能评估：`docs/05-Assessments/2026-02/ARCHITECTURE_FUNCTION_COMPLETENESS_REVIEW_2026-02-23.md`
- 版本策略：`docs/04-Governance/VERSIONING.md`
- 发布流程：`docs/04-Governance/RELEASE_PROCESS.md`
- 变更历史：`CHANGELOG.md`

---

如需继续推进重构，建议按这个顺序做：`seed 数据质量` -> `定时任务稳定化` -> `平台治理页闭环（审核/日志/告警）` -> `P1 业务功能深化`。

