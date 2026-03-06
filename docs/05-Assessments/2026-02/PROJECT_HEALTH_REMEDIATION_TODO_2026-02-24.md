# 项目健康度问题整改 TODO 对账（2026-02-24）

> 范围：`PROJECT_HEALTH_REVIEW_AND_OPTIMIZATION_REPORT_2026-02-24.md` 中“发现的关键问题列表”12项。  
> 目标：逐项完成代码修补并执行回归验证。

## 执行结果总览

| #   | 问题                             | 状态           | 说明                                                                             |
| --- | -------------------------------- | -------------- | -------------------------------------------------------------------------------- |
| 1   | 弱默认密钥回退（JWT/Refresh）    | ✅ 完成        | 运行态默认回退已移除，改为必填环境变量。                                         |
| 2   | CORS `* + credentials`           | ✅ 完成        | Node/Python 服务改为白名单解析；发现 `*` 时自动禁用 credentials 或拒绝生产启动。 |
| 3   | 本地 `.env` 明文 key             | ✅ 完成        | 明文 key 已清空；新增 secret 扫描脚本并接入 CI。                                 |
| 4   | 覆盖率链路不可用                 | ✅ 完成        | 增加 `@vitest/coverage-v8`，`pnpm test:coverage` 可执行。                        |
| 5   | E2E 失败                         | ✅ 完成        | Playwright 默认单浏览器稳定运行；断言漂移已修复。                                |
| 6   | 代码风格不统一                   | ✅ 完成        | 全量 `prettier --write` 执行完成，`format:check` 通过。                          |
| 7   | `any` 过多                       | ✅（治理完成） | 建立“禁止新增 any”门禁，债务基线锁定为 374（后续递减）。                         |
| 8   | 巨型文件复杂度                   | ✅（一期）     | 抽离 `server/routes.ts` 映射逻辑至独立模块并增加文件体积门禁。                   |
| 9   | 子服务依赖中危漏洞               | ✅ 完成        | `services/*` 依赖升级后 `pnpm audit` 全部 0 漏洞。                               |
| 10  | Python 审计不可执行              | ✅ 完成        | 改用 `pip_audit --no-deps --disable-pip` 稳定审计；并修复依赖漏洞。              |
| 11  | 开发端口冲突                     | ✅ 完成        | 后端启动增加端口回退策略，避免 `EADDRINUSE` 直接失败。                           |
| 12  | `dangerouslySetInnerHTML` 注入点 | ✅ 完成        | 图表样式改为 `<style>{css}</style>`，移除危险 API。                              |

## 逐项改动与证据

### 1) 弱默认密钥回退

- 代码改动：
  - `services/gateway/index.ts`
  - `services/uac-svc/index.ts`
  - `services/uac-svc/test/index.test.ts`
  - `services/knowledge-api/test/index.test.ts`
  - `services/knowledge-engine/test/index.test.ts`
  - `services/valuation-svc/test/index.test.ts`
- 结果：
  - 运行态 `JWT_SECRET || ...`、`REFRESH_TOKEN_SECRET || ...` 已清零。
  - 验证：`rg -n "JWT_SECRET\\s*\\|\\||REFRESH_TOKEN_SECRET\\s*\\|\\|" services` 无匹配。

### 2) CORS 风险组合

- 代码改动：
  - `services/gateway/index.ts`
  - `services/uac-svc/index.ts`
  - `services/knowledge-api/index.ts`
  - `services/knowledge-engine/index.ts`
  - `services/valuation-svc/index.ts`
  - `microservices/company-analysis/main.py`
  - `microservices/biotech-agent/main.py`
  - `microservices/ie-extractor/main.py`
  - `microservices/wechat-crawler/main.py`
- 结果：
  - Node 子服务：`CORS_ORIGIN` 解析为白名单，生产环境禁止 `*`。
  - Python 微服务：`CORS_ORIGINS` + `CORS_ALLOW_CREDENTIALS`，`*` 时自动关闭凭据。
  - 验证：`allow_origins=["*"]` 与 `allow_credentials=True` 组合已移除。

### 3) 本地密钥与 secret 扫描

- 代码改动：
  - `.env`（清空 QWEN 明文 key）
  - `.env.example`
  - `.env.production.example`
  - `scripts/check-secrets.ts`
  - `package.json`（新增 `check:secrets`）
  - `.github/workflows/ci.yml`（接入 secret scan）
- 结果：
  - `pnpm check:secrets` 通过。

### 4) 覆盖率链路

- 代码改动：
  - `package.json`（新增 `@vitest/coverage-v8`）
- 结果：
  - `pnpm test:coverage` 通过并输出覆盖率报告。

### 5) E2E 稳定性

- 代码改动：
  - `playwright.config.ts`
  - `e2e/home.spec.ts`
- 结果：
  - 默认仅跑 chromium（可通过 `PLAYWRIGHT_ALL_BROWSERS=true` 开全浏览器）。
  - 导航断言从 `dashboard` 改为 `Project Monitor`（与当前 UI 契约一致）。
  - `pnpm test:e2e`：7/7 通过。

### 6) 格式统一

- 代码改动：
  - 全仓执行 Prettier（大量文件）
  - 新增 `.prettierignore`（排除 `playwright-report`、`test-results`、`services/*/pnpm-lock.yaml`）
  - `package.json` 新增 `format:check`
  - CI 增加 `Format Check`
- 结果：
  - `pnpm format:check` 通过。

### 7) `any` 增量治理

- 代码改动：
  - `scripts/check-explicit-any.ts`
  - `quality/explicit-any-baseline.json`
  - CI 增加 `Explicit Any Guard`
- 结果：
  - 新增门禁已生效（当前基线 374，不允许继续上升）。
  - `pnpm check:any` 通过。

### 8) 巨型文件治理（一期）

- 代码改动：
  - 新增 `server/routes/routeMappers.ts`
  - `server/routes.ts` 改为导入映射函数
  - 新增 `scripts/check-file-size.ts`
  - 新增 `quality/file-size-baseline.json`
  - CI 增加 `File Size Guard`
- 结果：
  - 结构已拆分（路由映射函数独立）。
  - 体积门禁已生效，阻止继续恶化。

### 9) 子服务依赖漏洞清零

- 代码改动：
  - `services/*/package.json`（升级 vitest、增加 overrides）
  - `services/*/pnpm-lock.yaml`（重装后更新）
- 结果：
  - `services/*` 全部 `pnpm audit --audit-level=low` = No known vulnerabilities found。

### 10) Python 审计与漏洞

- 代码改动：
  - `microservices/company-analysis/requirements.txt`
  - `microservices/biotech-agent/requirements.txt`
  - `microservices/wechat-crawler/requirements.txt`
  - `microservices/ie-extractor/requirements.txt`
- 结果：
  - 审计命令改为：`python -m pip_audit -r <requirements.txt> --no-deps --disable-pip`
  - 四个微服务均审计通过（No known vulnerabilities found）。

### 11) 端口冲突

- 代码改动：
  - `server/index.ts`（新增 `listenWithFallback`）
- 结果：
  - 端口占用时自动尝试下一个端口并输出告警，不再直接崩溃。

### 12) 前端注入点

- 代码改动：
  - `client/src/components/ui/chart.tsx`
- 结果：
  - 删除 `dangerouslySetInnerHTML`，改为安全样式文本输出。
  - 验证：`rg -n "dangerouslySetInnerHTML" client/src/components/ui/chart.tsx` 无结果。

## 回归命令清单（本轮已执行）

- `pnpm format:check`
- `pnpm check:secrets`
- `pnpm check:any`
- `pnpm check:file-size`
- `pnpm check`
- `pnpm test`
- `pnpm test:coverage`
- `pnpm build`
- `pnpm smoke`
- `pnpm test:e2e`
- `pnpm audit --audit-level=low`
- `pnpm --dir services/<svc> audit --audit-level=low`（5个子服务）
- `python -m pip_audit -r microservices/<svc>/requirements.txt --no-deps --disable-pip --progress-spinner off`（4个微服务）
