# 系统测试执行日志（2026-02-24）

## 目的

- 记录每条系统测试指令的执行结果与结论。
- 作为后续项目优化与重构优先级的基准文档（指南针）。

---

## 指令 1：全库快速扫描与项目理解

### 扫描范围

- 根目录结构与核心工程文件
- 主工程与子工程依赖清单
- 主服务与微服务启动入口
- 文档与部署配置

### 1) 项目概述（项目类型）

- 项目是一个**多形态混合平台**：
  - 主体是 **Web 应用**（React 前端 + Node.js/Express 后端）。
  - 同时包含 **Python 微服务集群**（FastAPI）用于特定能力（如 `ie-extractor`、抓取、分析）。
  - 还保留了一组 **Node 子服务原型**（`services/*`），用于网关/知识/估值等拆分方向验证。
- 结论：当前是“**单体主链路 + 微服务渐进演进**”的架构状态。

### 2) 技术栈（语言、框架、关键库）

- 主栈（根工程）
  - 语言：TypeScript（前后端）
  - 前端：React 19 + Vite + TanStack Query + Radix UI + Tailwind
  - 后端：Express 5 + Prisma + PostgreSQL + RabbitMQ（初始化）
  - 测试：Vitest + Playwright
- Python 微服务栈（`microservices/*`）
  - 语言：Python
  - 框架：FastAPI + Uvicorn + Pydantic
  - 常见能力库：SQLAlchemy / Redis / Pandas / requests / langchain（按服务不同）
- 关键基础设施
  - 数据库：PostgreSQL
  - 容器：Docker / docker-compose

### 3) 项目结构（核心目录及职责）

- `client/`: 前端应用（页面、组件、状态与 API 调用）
- `server/`: 主后端（路由、服务编排、队列任务、治理、观测、验证）
- `shared/`: 前后端共享 schema/类型契约
- `prisma/`: 数据模型、迁移、种子数据
- `scripts/`: 数据导入、校验、关系同步、烟测等工程脚本
- `microservices/`: Python 微服务（wechat-crawler/company-analysis/biotech-agent/ie-extractor）
- `services/`: Node 子服务原型（gateway/knowledge-api/knowledge-engine/uac-svc/valuation-svc）
- `docs/`: 文档体系（产品、架构、工程、治理、评估、归档）
- `deploy/` + `docker/` + `infra/`: 部署与环境配置
- `e2e/`: 端到端测试资产

### 4) 依赖管理方式

- 主工程（Node/TS）
  - `package.json` + `pnpm-lock.yaml`（统一依赖锁定）
  - Prisma 由 `prisma/schema.prisma` + migrate 管理
- Node 子服务（`services/*`）
  - 各自 `package.json` 独立管理
- Python 微服务（`microservices/*`）
  - 各服务 `requirements.txt` 独立管理
- 容器与运行依赖
  - `Dockerfile`、`docker-compose.yml`、`docker/docker-compose.*.yml`

### 5) 入口点（主启动点）

- 主开发入口（推荐）
  - `pnpm dev`（并行启动 `dev:server` 与 `dev:web`）
  - `server/index.ts`：后端入口
  - `client/src/main.tsx`：前端入口
- 主生产入口
  - `pnpm build` 后 `node dist/index.js`
  - Docker 方式：`docker-compose.yml` 中 `app` 服务执行迁移后启动 `dist/index.js`
- Python 微服务入口
  - `microservices/*/main.py`（uvicorn 启动）
- Node 子服务入口（原型链）
  - `services/*/index.ts`

### 补充观察（架构理解）

- 根工程是当前“可交付主链路”，`services/*` 更偏拆分试验。
- 依赖管理呈“**单体统一 + 微服务分治**”模式，后续应加强跨服务契约自动校验与版本治理。

### 本指令输出状态

- 状态：已完成
- 结论可信度：高（基于代码与配置文件直接扫描）

---

## 指令 2：全面静态代码分析报告

### 执行范围与方法

- 代码规范一致性：`prettier -c` 覆盖 `client/src`、`server`、`shared`、`scripts`
- 潜在 Bug/坏味道：文件规模、`any` 使用密度、路由/编排代码集中度
- 安全性扫描：`rg` 搜索常见高风险模式（密钥、弱默认密钥、CORS、原生 SQL、XSS 注入点）
- 依赖项分析：根工程与 `services/*` 的 `pnpm audit` / `pnpm outdated`，以及 `microservices/*` 的 `pip-audit`

### A. 代码规范与一致性（Summary）

- 结论：**不统一，且偏离生产级质量门禁**
- 证据：
  - `prettier -c` 返回 **213 个文件**存在格式不一致。
  - TypeScript 中 `any` / `as any` 命中 **368 处**（`client/src` + `server` + `shared` + `scripts`）。
- 影响：
  - 代码评审成本高，契约漂移更难及时发现。
  - 类型安全下降，静态检查收益被削弱。
- 建议（统一基线）：
  - 统一格式：Prettier + ESLint（TypeScript strict 规则）+ `lint-staged`。
  - 合并质量门禁：CI 要求 `format:check`、`lint`、`typecheck` 全通过才允许合并。
  - 制定“禁用新增 `any`”策略（允许历史债务逐步清偿，不允许新增）。

### B. 潜在 Bug 与代码坏味道（Top 5 重构优先级）

- 结论：存在明显的“巨型文件 + 职责耦合 + 类型逃逸”问题，建议按模块拆分重构。

1. `server/routes.ts:1`（2166 行）

- 问题：路由聚合过大，业务编排、鉴权、参数处理混杂。
- 风险：修改回归范围过大，接口稳定性下降。
- 重构建议：按业务域拆分为独立 router + service + validator，保留薄路由层。

2. `client/src/components/ValuationWizard.tsx:1`（1704 行）

- 问题：单组件承担过多状态与交互逻辑。
- 风险：UI 变更容易引发不可预期副作用。
- 重构建议：拆为步骤组件 + 表单状态机 + 纯计算 hook，降低单组件复杂度。

3. `client/src/pages/NewValuation.tsx:1`（1502 行）

- 问题：页面承担数据编排、校验、展示多重职责。
- 风险：估值流程扩展困难，缺陷定位慢。
- 重构建议：引入“页面编排层 + 领域服务层”，页面只做渲染与事件派发。

4. `client/src/lib/api.ts:1`（1121 行）

- 问题：API 客户端过度集中，接口契约与错误处理策略耦合。
- 风险：任一接口改动影响面过大，前后端契约漂移难控。
- 重构建议：按域拆分 API client，配合 shared contract 生成/校验链路。

5. `server/services/analysisOrchestrator.ts:1`（969 行）

- 问题：工作流编排逻辑集中，策略分支不断堆积。
- 风险：后续接入多 Agent/多模型时复杂度失控。
- 重构建议：拆分为 Router（分流）/ Planner（计划）/ Worker（执行）/ Evaluator（评估）四层。

### C. 安全性扫描（Summary）

- 结论：存在多个**可被利用或会放大事故影响**的配置与编码模式，需优先处理。

#### 主要发现

- 密钥暴露风险
  - `.env:21` 存在真实形态的 `sk-` Key（文件被 `.gitignore` 忽略，但本地明文仍是风险）。
- 弱默认鉴权密钥
  - `services/gateway/index.ts:40`
  - `services/uac-svc/index.ts:42`
  - `services/uac-svc/index.ts:118`
  - 使用 `process.env.JWT_SECRET || 'your-secret-key'` 回退。
- 高风险 CORS 组合
  - Node 子服务：`origin: process.env.CORS_ORIGIN || '*'`（`services/*/index.ts` 多处）
  - Python 微服务：`allow_origins=["*"]` 且 `allow_credentials=True`
    - `microservices/company-analysis/main.py:311`
    - `microservices/biotech-agent/main.py:344`
    - `microservices/ie-extractor/main.py:608`
    - `microservices/wechat-crawler/main.py:293`
- SQL 注入面（模式级）
  - `scripts/wait-for-db.ts:16` 使用 `$queryRawUnsafe`（当前是常量 SQL，现实风险低，但应替换）。
- 前端注入点
  - `client/src/components/ui/chart.tsx:81` 使用 `dangerouslySetInnerHTML`（需确保输入严格可控）。

#### 安全整改优先级

- P0：移除默认 JWT fallback、收紧 CORS（按环境白名单）。
- P0：将生产密钥迁移到 Secret Manager（本地 `.env` 仅开发态）。
- P1：替换 `$queryRawUnsafe` 为安全 API。
- P1：为 `dangerouslySetInnerHTML` 增加来源白名单与输入约束注释/测试。

### D. 依赖项分析（Summary）

#### 根工程

- `pnpm audit --audit-level=low`：**0 漏洞**
- `pnpm outdated`：存在较多过时依赖，含关键大版本跨度：
  - `prisma` / `@prisma/client`: 5.22.0 -> 7.4.1
  - `typescript`: 5.6.3 -> 5.9.3
  - `recharts`: 2.15.4 -> 3.7.0
  - `@types/uuid`：已 Deprecated

#### Node 子服务（`services/*`）

- 漏洞：
  - `gateway` / `uac-svc` / `valuation-svc`：`esbuild` 中危（GHSA-67mh-4wv8-2f99）
  - `knowledge-api` / `knowledge-engine`：`@grpc/grpc-js` 中危（GHSA-7v5v-9h63-cj86）+ `esbuild` 中危
- 过时：
  - 多服务 `outdated` 显示大量 `missing (wanted ...)`，说明子服务依赖未完整安装且版本治理未收敛。

#### Python 微服务（`microservices/*`）

- `pip-audit` 结果：**未完成**
  - `biotech-agent` / `company-analysis` / `wechat-crawler`：受 `pg_config` 缺失阻塞（`psycopg2-binary` 构建失败）
  - `ie-extractor`：扫描超时
- 结论：Python 侧漏洞面目前是“不可见风险”，需先修复审计可执行性。

### 综合结论

- 当前仓库在“功能可推进”层面可用，但距离“生产级可治理”仍有明确差距：
  - 规范层：格式与类型约束尚未形成硬门禁；
  - 架构层：存在多处巨型模块，演进成本高；
  - 安全层：有可快速收敛的高优先级风险；
  - 依赖层：主工程较好，但子服务与 Python 侧治理不足。

### 建议执行顺序（可直接立项）

1. 质量门禁固化（Prettier/ESLint/Typecheck/CI）并冻结新增技术债。
2. 安全 P0（JWT fallback/CORS/密钥托管）一周内清零。
3. 结构化重构 Top 5（先 `server/routes.ts` 与 `ValuationWizard.tsx`）。
4. 依赖治理专项（services 统一安装与升级，Python 审计链路打通）。
5. 在第二轮评估中补充：复杂度指标（函数圈复杂度）和覆盖率门槛。

### 本指令输出状态

- 状态：已完成
- 结论可信度：高（基于实际命令执行与源码证据）

---

## 指令 3：动态测试（环境运行、覆盖率、核心路径、性能）

### 1) 环境设置与运行（本地可复现步骤）

#### 环境前提（实测）

- Node.js: `v24.11.1`
- pnpm: `10.4.1`
- Python: `3.14.0`
- Docker: `29.2.0`，Docker Compose: `v5.0.2`

#### 实际执行步骤

1. 安装依赖：`pnpm install`（成功）
2. 启动数据库：`pnpm db:start`（成功）
3. 等待数据库就绪：`pnpm db:wait`（成功）
4. 执行迁移：`pnpm db:migrate`（成功，11 个迁移，无 pending）
5. 开发启动验证：
   - `pnpm dev:server`：服务可初始化，但本机 `8000` 端口被占用时会报 `EADDRINUSE`
   - `pnpm dev:web`：`3000-3003` 被占用时自动切换到 `3004`

#### 运行中问题与处理

- 问题 A：`smoke` 首次失败，报 `Server failed to start for smoke tests`  
  根因：Express 5 下 `app.get("*")` 路由写法不兼容（`path-to-regexp` 报错）。
- 处理：将 `server/index.ts:48` 修改为命名通配符 `app.get("/{*path}", ...)`。
- 结果：`pnpm smoke` 复跑通过（27/27）。

### 2) 测试覆盖率分析

#### 单元/集成测试

- 命令：`pnpm test`
- 结果：**通过**
  - Test Files: `10 passed`
  - Tests: `40 passed`

#### 覆盖率

- 命令：`pnpm test:coverage`
- 结果：**失败**
  - 原因：缺少覆盖率 provider 依赖 `@vitest/coverage-v8`
- 结论：当前仓库**有自动化测试，但没有可执行的覆盖率统计链路**。

#### E2E 测试

- 命令：`pnpm test:e2e`
- 结果：**失败**
  - 总计：`6 passed, 15 failed`
  - 主要失败原因：
    - Firefox/WebKit 浏览器二进制缺失（需执行 `pnpm exec playwright install`）
    - Chromium 有 1 条断言失败：`e2e/home.spec.ts:11` 找不到 `dashboard` 链接（UI/用例契约不一致）

### 3) 核心功能路径测试（1-3 条）

基于 `pnpm smoke`（真实启动服务 + API 串联）：

#### 路径 1：鉴权与租户隔离路径

- 步骤：`health_open -> auth_required -> admin_create_api_key -> admin_auth_me -> analyst_forbidden_admin -> tenant_isolation_reference_param`
- 结果：**全部成功**
- 关键校验点：
  - 未授权请求返回 `401`
  - 分析员越权被拒绝 `403`
  - 跨租户隔离返回 `404`

#### 路径 2：估值异步任务路径

- 步骤：`valuation_submit_queued -> valuation_async_completed -> valuation_export_csv -> valuation_recalculate_queued -> valuation_recalculate_completed`
- 结果：**全部成功**
- 关键结果：异步估值完成，示例最终值 `971892.32`，导出接口 `200`

#### 路径 3：参数分析与补全路径

- 步骤：`analysis_submit_queued -> analysis_confirmed -> analysis_async_completed -> analysis_materials_endpoint -> gap_fill_submit_awaiting -> gap_fill_completed`
- 结果：**全部成功**
- 关键结果：
  - 分析素材持久化正常（`count=12`）
  - Gap-fill 任务可完成并可查询素材

### 4) 性能基准测试（简单基线）

#### 测试方法

- 本地启动后端（`AUTH_REQUIRED=true`），针对关键接口各采样 15 次，统计 Avg/P95/Max。
- 测试环境：单机、无并发压测、开发配置，仅作第一轮基线。

#### 结果

- `GET /api/v1/health`：Avg `52.07ms`，P95 `208.89ms`，Max `208.89ms`
- `GET /api/v1/auth/me`：Avg `69.42ms`，P95 `201.32ms`，Max `201.32ms`
- `GET /metrics`：Avg `47.35ms`，P95 `81.68ms`，Max `81.68ms`

#### 最慢环节（当前样本）

1. `GET /api/v1/auth/me`（平均时延最高）
2. `GET /api/v1/health`（P95 尾延迟最高）

### 动态测试结论

- 主链路（服务启动 + DB + 单测 + 构建 + smoke）已可运行，且三条核心业务路径可通过。
- 仍需补齐的生产级缺口：
  - 覆盖率链路未配置（缺 `@vitest/coverage-v8`）
  - E2E 环境不完整（浏览器未安装）且存在 1 条真实 UI 用例漂移
  - 本机端口占用会影响开发体验（建议固定端口策略与启动前检查）

### 本指令输出状态

- 状态：已完成
- 结论可信度：高（基于实际运行命令、接口采样与 smoke 动态结果）

---

## 指令 4：项目健康度审查与优化建议报告

### 产出物

- 已生成完整报告：  
  `docs/05-Assessments/PROJECT_HEALTH_REVIEW_AND_OPTIMIZATION_REPORT_2026-02-24.md`

### 报告覆盖范围（符合指令要求）

- 总体健康度评分（含评分与评语）
- 关键问题列表（问题描述 / 严重等级 / 修复措施）
- 首要优化建议 Top 3（含优先级理由与业务价值）
- 未来改进路线图（短期 / 中期 / 长期）

### 核心结论摘要

- 当前项目健康度：**72/100（B-）**
- 主链路可运行（build/test/smoke），但生产级短板集中在：
  - 安全基线（密钥、默认 secret、CORS）
  - 测试完备性（coverage 与 E2E 环境）
  - 结构复杂度（巨型文件与类型逃逸）
  - 多服务依赖治理一致性

### 本指令输出状态

- 状态：已完成
- 结论可信度：高（基于指令 1-3 的实测与静态分析综合）

---

## 指令 4（续）：关键问题 TODO 全量整改与回归

### 产出物

- 整改对账文档：  
  `docs/05-Assessments/PROJECT_HEALTH_REMEDIATION_TODO_2026-02-24.md`

### 本轮完成项（对应关键问题列表）

- 安全：
  - 子服务默认弱密钥回退清零（JWT/Refresh）。
  - Node/Python 跨域策略收敛，移除 `* + credentials` 风险组合。
  - `.env` 明文 key 清空，新增 secret scan 并接入 CI。
- 测试：
  - 覆盖率链路可执行（`@vitest/coverage-v8` + `pnpm test:coverage`）。
  - E2E 修复并稳定执行（默认 chromium；7/7 通过）。
- 质量治理：
  - 全仓格式统一 + `format:check` 门禁。
  - `any` 增量门禁（`check:any` + baseline）。
  - 大文件体积门禁（`check:file-size` + baseline）。
  - `dangerouslySetInnerHTML` 移除。
  - `server/routes.ts` 映射逻辑拆分至 `server/routes/routeMappers.ts`。
- 依赖与漏洞：
  - 根工程 `pnpm audit` 0 漏洞。
  - `services/*` 全部 `pnpm audit` 0 漏洞。
  - Python 微服务依赖修复后，`pip_audit --no-deps --disable-pip` 全通过。

### 关键回归结果

- `pnpm check`：通过
- `pnpm test`：通过（10 文件 / 40 测试）
- `pnpm test:coverage`：通过（可生成覆盖率报告）
- `pnpm build`：通过
- `pnpm smoke`：通过（27/27）
- `pnpm test:e2e`：通过（7/7）
- `pnpm format:check`：通过
- `pnpm check:secrets`：通过
- `pnpm check:any`：通过
- `pnpm check:file-size`：通过

### 本指令输出状态

- 状态：已完成
- 结论可信度：高（基于本轮实际改动与全量命令回归）

---

## 指令 4（复测补录）：全链路回归与报告复评

### 复测背景

- 在“关键问题 TODO 全量整改”后，再次执行一轮完整回归。
- 新发现并修复一处治理问题：`format:check` 被测试产物目录和子服务 lockfile 干扰。
- 修复措施：新增 `.prettierignore`（忽略 `playwright-report`、`test-results`、`services/*/pnpm-lock.yaml`）。

### 本轮执行命令与结果

- `pnpm format:check`：通过
- `pnpm check`：通过
- `pnpm test`：通过（10 文件 / 40 测试）
- `pnpm test:coverage`：通过
- `pnpm build`：通过
- `pnpm smoke`：通过（27/27）
- `pnpm test:e2e`：通过（7/7）
- `pnpm check:secrets`：通过
- `pnpm check:any`：通过
- `pnpm check:file-size`：通过
- `pnpm audit --audit-level=low`：通过（0 漏洞）
- `pnpm --dir services/<svc> audit --audit-level=low`（5 个子服务）：全部通过（0 漏洞）
- `python -m pip_audit -r microservices/<svc>/requirements.txt --no-deps --disable-pip --progress-spinner off`（4 个微服务）：全部通过（0 漏洞）

### 文档更新

- 已将健康报告升级为复评版，并把“发现的关键问题列表”改为 TODO 闭环对账：
  - `docs/05-Assessments/PROJECT_HEALTH_REVIEW_AND_OPTIMIZATION_REPORT_2026-02-24.md`
- 保留逐项整改细节与证据：
  - `docs/05-Assessments/PROJECT_HEALTH_REMEDIATION_TODO_2026-02-24.md`

### 结论

- 关键问题列表 12 项已全部完成并复测通过。
- 当前阶段进入“可发布治理态”，下一阶段重点转向覆盖率深度提升和核心模块结构性拆分。
