# 双端分层执行与运行手册（User App / Platform Console）

## 1. 架构目标

- 用户端：`/app/*`，聚焦业务流程与任务执行。
- 平台端：`/platform/*`，聚焦全局观察、数据治理、审核、用户操作日志。
- API：统一 `/api/v1/*`，平台治理能力聚合在 `/api/v1/platform/*`。

## 2. 入口与路由规则

- 用户登录：`/login`，登录成功跳转 `/app/chat`。
- 平台登录：`/platform/login`，登录成功跳转 `/platform`。
- 旧路径兼容：历史用户路径（如 `/chat`、`/industry-status/*`）全部重定向到 `/app/*`。

## 3. 权限矩阵（最小可用）

- `admin`：
  - 默认具备 `platform.access`、`governance.review`、`scheduler.manage`、`analytics.view`、`access.manage`。
- `analyst`：
  - 可按角色配置赋予部分能力。
- `founder/super-admin`：
  - 在 `platform.access` 基础上可跨租户操作和查看超级管理能力。

## 4. 平台端信息架构

- 全局观察：
  - `/platform/analytics`
  - `/platform/data-governance`
- 数据与审核：
  - `/platform/transactions/governance`
  - `/platform/access`
- 用户日志：
  - `/platform/operations`
- 调度与采集：
  - `/platform/wechat-scheduler`
  - `/platform/wechat-groups`
  - `/platform/super-admin`（仅 super-admin）

## 5. 用户操作日志（核心要求）

已接入后端自动审计中间件，对所有已认证 API 请求记录：

- 谁：`actorName`（优先用户邮箱），`userId`
- 何时：`createdAt`
- 在哪：`appSurface`（user/platform），`requestPath`，`pagePath`
- 做了什么：`requestMethod`，`actionKind`（read/write）
- 查了什么：`metadata.query`
- 填了什么：`metadata.payload`（敏感字段脱敏）
- 结果：`statusCode`，`statusClass`，`durationMs`

查询接口：

- 列表：`GET /api/v1/platform/analytics/operations`
- 汇总：`GET /api/v1/platform/analytics/operations/summary`

## 6. 安全与合规策略

- 敏感字段自动脱敏：`password`、`token`、`secret`、`authorization`、`api_key` 等。
- 限制日志体积：最大深度、字符串截断、数组和对象键数量上限。
- 审计写入失败仅告警，不阻塞业务请求。

## 7. 验收脚本

- 新增脚本：`pnpm smoke:dual-surface`
- 覆盖点：
  - 健康检查
  - 用户登录
  - 鉴权上下文读取
  - 平台操作日志接口可达性

## 8. 端口与运行约束

- 后端开发端口：`8000`（仅 API）
- 前端开发端口：`3000` 或冲突时自动回退（如 `3001`）
- 当 `NODE_ENV !== production` 时，后端不再回退静态前端页面，避免端口混淆。

## 9. 运行检查清单

- [ ] `pnpm check` 通过
- [ ] 用户端可从 `/login -> /app/chat`
- [ ] 平台端可从 `/platform/login -> /platform`
- [ ] `/platform/operations` 可按用户/方法/路径筛选
- [ ] 关键写操作可在日志中看到 `metadata.payload`
- [ ] 关键查询可在日志中看到 `metadata.query`

