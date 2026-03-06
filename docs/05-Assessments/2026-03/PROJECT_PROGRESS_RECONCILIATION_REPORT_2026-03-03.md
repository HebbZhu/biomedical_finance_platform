# 项目进展对账报告（产品范围 / 代码现状 / 评估文档）

日期：2026-03-03

## 1. 对账基准

- 产品范围与模块映射：`docs/01-Product/PRODUCT_SCOPE_AND_MODULE_MAP.md`
- PRD（v2.0）：`docs/01-Product/PRODUCT_REQUIREMENTS_PRD_v2.0_2026-03-01.md`
- 重构方案（v1.0）：`docs/02-Architecture/Reconstruction/RECONSTRUCTION_FULL_PACKAGE_v1.0.md`
- 健康评估报告：`docs/05-Assessments/2026-02/PROJECT_HEALTH_REVIEW_AND_OPTIMIZATION_REPORT_2026-02-24.md`

## 2. 结论摘要

- **用户端前台 + 团队内控后台的“双前端”形态已成立**：
  - 用户端：`/app/*` 路由（业务子系统+既有业务域）。
  - 团队内控：`/platform/*` 路由（权限、审计、运营、数据治理）。
- **六大业务子系统的 P0 框架已落地到前后端**（四大核心子系统可用、两大子系统占位）。
- **后端仍以单体 `server` 提供主要 API**，`services/*-svc` 为独立服务骨架（部分仍为 mock 或未接入网关）。
- **P1/P2 规划功能仍缺口较大**：路径分析、图谱导出、监测报告、招商概览等尚未对齐。

## 3. 子系统对账结果（范围 vs 代码）

| 子系统 | 规划范围（P0） | 当前前端 | 当前后端 | 对账结论 |
| --- | --- | --- | --- | --- |
| 产业态势 | 大屏/热点/评分 | 已完成 `/app/industry-status/*` 三页 | `/api/v1/industry-status/*` 已实现 | **P0 已对齐**；P1（tech-tracks/capital-flow）缺口 |
| 产业图谱 | 图谱探索 | 已完成 `/app/industry-map/explore` | `/api/v1/graph/data` 已实现 | **P0 已对齐**；P1（路径分析/导出）缺口 |
| 运行监测 | 企业/规则/事件 | 已完成 `/app/operation-monitoring/*` | `/api/v1/monitoring/*` 已实现 | **P0 已对齐**；/reports 未落地 |
| 产业招商 | 画像/筛选/项目 | 已完成 `/app/investment-attraction/*` | `/api/v1/investment-attraction/*` 已实现 | **P0 基本对齐**；缺招商概览页 |
| 政策服务 | 占位 | 占位页 `/app/policy-service` | `/api/v1/policy/status`（固定返回） | **占位完成** |
| 企业服务 | 占位 | 占位页 `/app/enterprise-service` | `/api/v1/enterprise-service/status`（固定返回） | **占位完成** |

## 4. 前后端路由与 API 对齐清单

### 4.1 已对齐（页面与 API 完整打通）

| 前端路由 | 页面组件 | 调用 API | 后端端点 | 状态 |
| --- | --- | --- | --- | --- |
| `/app/industry-status/dashboard` | `IndustryStatusDashboard` | `getIndustryStatusOverview()` | `GET /api/v1/industry-status/overview` | 对齐 |
| `/app/industry-status/hotspots` | `IndustryHotspotsPage` | `getIndustryHotspots()` | `GET /api/v1/industry-status/hotspots` | 对齐 |
| `/app/industry-status/company-scoring` | `CompanyScoringPage` | `getIndustryCompanyScore()` | `GET /api/v1/industry-status/scoring/:companyId` | 对齐 |
| `/app/industry-map/explore` | `IndustryMapExplorePage` | `fetchGraphData()` | `GET /api/v1/graph/data` | 对齐 |
| `/app/operation-monitoring/companies` | `MonitoredCompaniesPage` | `list/create/removeMonitoredCompany()` | `GET/POST/DELETE /api/v1/monitoring/companies` | 对齐 |
| `/app/operation-monitoring/alerts` | `AlertRulesPage` | `list/create/update/deleteMonitoringAlertRule()` | `GET/POST/PATCH/DELETE /api/v1/monitoring/alerts` | 对齐 |
| `/app/operation-monitoring/events` | `RiskEventsPage` | `listRiskEvents()` | `GET /api/v1/monitoring/events` | 对齐 |
| `/app/investment-attraction/profile-config` | `InvestmentProfileConfigPage` | `list/createInvestmentProfile()` | `GET/POST /api/v1/investment-attraction/profiles` | 对齐 |
| `/app/investment-attraction/target-selection` | `TargetSelectionPage` | `runTargetScreening()` | `POST /api/v1/investment-attraction/screening` | 对齐 |
| `/app/investment-attraction/company-panorama/:id` | `CompanyPanoramaPage` | `getInvestmentCompanyPanorama()` | `GET /api/v1/investment-attraction/companies/:id/panorama` | 对齐 |
| `/app/investment-attraction/project-management` | `ProjectManagementPage` | `list/create/updateProjectStatus/appendNote()` | `GET/POST/PATCH /api/v1/investment-attraction/projects` | 对齐 |

### 4.2 空页面 / 空接口（占位或未接入）

**空页面**
- `/app/policy-service` → `PolicyServicePlaceholder`（仅占位）
- `/app/enterprise-service` → `EnterpriseServicePlaceholder`（仅占位）
- `/app/knowledge` 中「知识条目管理」板块标注“功能开发中”（局部空模块）

**空接口（返回固定文案或 mock）**
- `GET /api/v1/policy/status` → 固定“开发中”
- `GET /api/v1/enterprise-service/status` → 固定“开发中”
- `services/industry-status-svc/*` → mock 数据（未接入主网关）

### 4.3 缺失对齐（计划存在但未落地）

**前端缺失（规划有页面，代码未实现）**
- `/app/operation-monitoring/dashboard`（规划为监测总览）
- `/app/investment-attraction/dashboard`（规划为招商概览）
- `/app/industry-map/path-analysis`、`/app/industry-map/my-graphs`（规划存在）
- `/app/industry-status/tech-tracks`、`/app/industry-status/capital-flow`（规划存在）

**后端缺失（规划有 API，当前 server 未提供）**
- `GET /api/v1/industry-status/tech-tracks` / `GET /api/v1/industry-status/capital-flow`
- `POST /api/v1/graph/path-analysis` / `GET /api/v1/graph/export`
- `POST /api/v1/monitoring/reports`（主 server 未提供；仅在 `services/operation-monitoring-svc` 中存在）

**前后端“有接口但未被页面消费”**
- `GET /api/v1/monitoring/overview`（无对应前端 dashboard 页面）
- `GET /api/v1/investment-attraction/overview`（无对应前端 dashboard 页面）

## 5. 关键差距与风险

- **微服务分拆尚未生效**：`services/*-svc` 未通过网关统一接入，主 API 仍集中在 `server`。
- **图谱、监测报告、招商概览未形成闭环**：数据展示存在，但缺少“汇总型看板/报告输出”。
- **政策/企业服务仍是占位**：需要明确 P1/P2 的具体数据源与后台管理能力。

## 6. 建议的最小收敛动作（不改范围，只做对齐）

1. 补齐三类“缺失对齐”页面：监测总览、招商概览、图谱路径分析（先前端空壳+接口协议）。
2. 补齐三类“缺失 API”：tech-tracks、capital-flow、monitoring/reports（先返回真实数据/最小可用聚合）。
3. 明确微服务与单体服务的边界：短期仍走 `server`，微服务只保留为后续拆分目标。

---

该报告基于现有代码与文档对账生成，如需更细粒度（按功能点/用户旅程/数据来源）拆解，我可以继续补一版“任务级对账清单”。
