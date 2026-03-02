# 路由职责清单（Route Ownership Matrix）

更新时间：2026-03-01

## 目标

- 每条线上接口在运行时必须只有一个实现（Single Runtime Owner）。
- 统一 API 前缀为 `/api/v1/*`，禁止新增 `/api/*` 无版本路径。

## 运行时唯一归属（当前）

- `server/routes.ts`（主聚合+主实现）
  - `/api/v1/health`
  - `/api/v1/auth/me`
  - `/api/v1/analytics/*`
  - `/api/v1/parameters/*`
  - `/api/v1/reference-params/*`
  - `/api/v1/documents/*`
  - `/api/v1/knowledge/*`
  - `/api/v1/admin/api-keys*`
  - 以及主服务内其余业务域（valuation/content/research/agents 等）
- `server/routes/public-auth-routes.ts`
  - `/api/v1/auth/login`
  - `/api/v1/auth/register`
  - `/api/v1/auth/refresh-token`
- 独立子路由（通过 `router.use` 挂载）
  - `/api/v1/scoring/*` -> `server/routes/scoring.ts`
  - `/api/v1/hotspot/*` -> `server/routes/hotspot.ts`
  - `/api/v1/notifications/*` -> `server/routes/notification.ts`
  - 其余已挂载子路由保持原归属（articles/companies/agents/...）

## 去重策略（已执行）

- 已取消 `server/routes.ts` 对以下重复实现子路由的挂载，避免双实现漂移：
  - `knowledge-routes.ts`
  - `documents-routes.ts`
  - `reference-params-routes.ts`
  - `admin-routes.ts`
- 上述文件保留为后续“彻底拆分 `routes.ts`”的迁移素材，不参与当前运行时路由解析。

## 变更要求

- 新增接口时必须先更新本清单，再提交代码。
- 若迁移某域到独立子路由，需同时：
  - 从 `server/routes.ts` 移除旧实现；
  - 保证回归测试覆盖；
  - 在本清单中更新 owner。

