# 项目开发情况深度评估（2026-02-23）

评估时间：2026-02-23
评估范围：代码实现状态、测试与构建、数据模型、工程治理、发布风险

## 1. 执行摘要

当前项目属于 **“功能面较广、工程一致性不足”** 阶段：

- 产品能力已形成可演示闭环（估值、知识、内容、Agent、图谱）。
- 主构建可通过，但类型检查仍大面积失败，导致“可交付性”受限。
- 测试存在但深度不足，主要覆盖基础校验和轻量流程。
- 安全审计暴露多项高风险依赖问题，发布门禁需强化。

综合成熟度评分（100分）：

- 业务功能完成度：82
- 架构可演进性：74
- 工程稳定性：61
- 测试完备度：58
- 安全与合规准备度：52
- 版本治理成熟度：80
- 综合：68（可持续推进，但不建议直接扩大上线范围）

## 2. 量化现状

### 2.1 规模与覆盖

- 代码文件总量（`server/client/shared/prisma/e2e`）：220
- 前端页面：18（`client/src/pages`）
- 前端路由：16（`client/src/App.tsx`）
- 前端组件（TSX）：69（`client/src/components`）
- API Handler 总数：149
  - 其中 `server/routes.ts`：47
  - `server/routes/*.ts` 合计：102
- Prisma 模型：36（`prisma/schema.prisma`）
- Prisma 迁移目录：11（`prisma/migrations`）

### 2.2 构建与测试

- `pnpm build`：通过（2026-02-23）
- `pnpm check`：失败（大量 TS 错误）
- `pnpm test`：通过（4 个测试文件 / 28 个测试）
- Playwright 用例清单：21（2 文件 x 3 浏览器）

### 2.3 安全审计

- `pnpm audit --audit-level=moderate`：失败
- 漏洞总数：29（14 high / 14 moderate / 1 low）
- 高风险集中在：`pnpm`、`jspdf`、`axios`、`qs/tar` 等依赖链

## 3. 核心阻塞项（按严重级别）

### P0（立即阻塞）

1. 类型系统断裂，`check` 不可用

- 前端契约漂移：`client/src/lib/validation.ts`、`client/src/pages/*`
- 后端模型漂移：`server/routes/*` 与 `prisma/schema.prisma` 不一致
- 实验模块模型缺失：`server/services/ab-testing/ab-testing-service.ts` 使用的 Prisma model 在 schema 中不存在

2. CI 与本地工具版本策略不一致

- `package.json` 声明 `pnpm@10.x`
- `.github/workflows/ci.yml` 使用 pnpm v8
- 结果：依赖解析与脚本行为存在不确定性

3. 安全基线不过关

- 审计存在 14 个 high 风险项，当前不适合进入严格生产发布节奏

### P1（高优先）

1. 路由聚合过重

- `server/routes.ts` 约 73KB，包含 47 个 handler，维护与回归成本偏高

2. Request 上下文类型未统一

- `server/routes/temporal-graph.ts`、`server/routes/user-feedback.ts` 使用 `req.tenantId`
- 但项目中缺少 Express Request 类型扩展声明

3. 测试有效性不足

- `server/test/api-integration.test.ts` 使用本地临时 express app，不覆盖真实业务路由
- E2E 主要是页面可达与导航校验，缺少业务断言

### P2（中期优化）

1. 前端包体偏大

- 主 chunk 约 2.1MB（minified），需要按业务模块分包

2. 实验性模块与主线耦合

- `ab-testing`、`temporal-graph`、`user-feedback` 仍在“代码存在但工程闭环不足”状态

## 4. 模块成熟度分层

### A 层（可持续迭代）

- 主估值流程（任务提交、状态、结果、导出）
- 文档上传与片段抽取基础链路
- 认证与错误处理框架（具备统一入口）

### B 层（可用但需加固）

- 公司/文章/图谱等扩展能力
- 知识聊天与参数建议编排
- 多租户与审计字段应用

### C 层（研发态，需收敛）

- A/B 测试、时序图、用户反馈优化等实验模块
- 与 Prisma Schema 和类型系统的一致性尚未建立

## 5. 两阶段纠偏路线

### 阶段1（1-2周）：恢复工程可交付基线

1. 目标：`pnpm check` 全绿

- 修复 `client/src/lib/validation.ts` 的 Zod v4 API 不兼容
- 补齐/修正 API 类型导出（`client/src/lib/api.ts`）
- 统一前端字段契约（articles/companies/agent 相关）

2. 目标：Prisma 与服务一致

- 对齐 `ab-testing` / `user-feedback` / `temporal` 模块的模型和字段
- 删除或 feature-flag 隔离未准备好的路径

3. 目标：CI 一致性

- 将 CI pnpm 版本与 `packageManager` 统一

### 阶段2（2-4周）：提升发布可靠性

1. 安全修复

- 先处理 high 漏洞，优先 `pnpm`、`jspdf`、`axios` 相关链路

2. 测试提质

- 新增真实业务 API 集成测试（非 mock app）
- E2E 增加“估值主流程 + 文档知识链路”断言

3. 结构优化

- 拆分 `server/routes.ts` 到领域路由
- 前端主 bundle 按页面/模块拆包

## 6. 当前发布建议

- 不建议直接扩大生产发布范围。
- 可继续小范围灰度/内测，但前提是先完成阶段1。
- 推荐以“恢复 check + 漏洞高危清零”作为下一版本入口条件。

## 7. 证据文件（关键）

- CI 配置：`.github/workflows/ci.yml`
- 构建入口：`package.json`
- 类型检查核心失败点：`client/src/lib/validation.ts`, `server/services/ab-testing/ab-testing-service.ts`, `server/routes/temporal-graph.ts`, `server/routes/user-feedback.ts`
- 路由聚合热点：`server/routes.ts`
- 数据模型基线：`prisma/schema.prisma`
- 测试样本：`server/test/api-integration.test.ts`, `e2e/home.spec.ts`, `e2e/forms.spec.ts`
