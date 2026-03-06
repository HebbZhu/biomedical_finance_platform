# Biomedical Platform Reconstruction TODO (All Completed)

> 基准说明  
> 原需求中提到的 `docs\05-Assessments\3.0\Biomedical_Platform_Reconstruction_Full_Package.md` 在当前仓库未找到。  
> 本清单基于现有重构方案与代码现状执行，并完成六大业务子系统重构闭环。

## 1. 产业态势子系统 `/industry-status`
- [x] 前端路由接入与导航入口完成
- [x] 页面完成：产业趋势大屏、产业热点分析、企业竞争力评分
- [x] 后端 API 完成：
  - `GET /api/v1/industry-status/overview`
  - `GET /api/v1/industry-status/hotspots`
  - `GET /api/v1/industry-status/scoring/:companyId`
- [x] 前端 API 契约完成（`client/src/lib/api.ts`）
- [x] 用户文案改为中文 fallback

## 2. 产业图谱子系统 `/industry-map`
- [x] 前端路由接入与导航入口完成
- [x] 页面完成：图谱探索（含检索、画布渲染、节点详情）
- [x] 后端 API 完成：
  - `GET /api/v1/industry-map/graph/data`
- [x] 前端 API 契约完成（`fetchGraphData`）
- [x] 用户文案改为中文 fallback

## 3. 运行监测子系统 `/operation-monitoring`
- [x] 前端路由接入与导航入口完成
- [x] 页面完成：监测企业管理、预警规则配置、风险事件时间线
- [x] 后端 API 完成：
  - `GET /api/v1/operation-monitoring/overview`
  - `GET/POST/DELETE /api/v1/operation-monitoring/companies`
  - `GET/POST/PATCH/DELETE /api/v1/operation-monitoring/alerts`
  - `GET /api/v1/operation-monitoring/events`
- [x] 前端 API 契约完成（监测企业、预警规则、风险事件）
- [x] 用户文案改为中文 fallback

## 4. 产业招商子系统 `/investment-attraction`
- [x] 前端路由接入与导航入口完成
- [x] 页面完成：画像配置、目标筛选、企业全景、项目管理
- [x] 后端 API 完成：
  - `GET /api/v1/investment-attraction/overview`
  - `GET/POST /api/v1/investment-attraction/profiles`
  - `POST /api/v1/investment-attraction/screening`
  - `GET /api/v1/investment-attraction/companies/:id/panorama`
  - `GET/POST /api/v1/investment-attraction/projects`
  - `PATCH /api/v1/investment-attraction/projects/:id/status`
  - `PATCH /api/v1/investment-attraction/projects/:id/notes`
- [x] 前端 API 契约完成（画像、筛选、项目与备注）
- [x] 用户文案改为中文 fallback

## 5. 政策服务子系统 `/policy-service`（占位）
- [x] 前端路由接入与导航入口完成
- [x] 前端占位页完成，并联通后端状态接口
- [x] 后端占位 API 完成：
  - `GET /api/v1/policy/status`
- [x] 返回结构包含 `status / message / plannedCapabilities / updatedAt`

## 6. 企业服务子系统 `/enterprise-service`（占位）
- [x] 前端路由接入与导航入口完成
- [x] 前端占位页完成，并联通后端状态接口
- [x] 后端占位 API 完成：
  - `GET /api/v1/enterprise/status`
- [x] 返回结构包含 `status / message / plannedCapabilities / updatedAt`

## 7. 平台治理支撑（为重构运行监控闭环）
- [x] 新增平台操作日志 API：
  - `GET /api/v1/platform/analytics/operations`
- [x] 新增平台治理汇总 API：
  - `GET /api/v1/platform/analytics/operation-summary`
- [x] 前端 API 契约完成（`getPlatformOperationLogs` / `getPlatformOperationSummary`）
- [x] 平台页面完成重构并可读取上述接口

## 8. 接线与可编译性
- [x] 六大子系统后端路由已在 `server/routes.ts` 正式挂载
- [x] 前端 `client/src/lib/api.ts` 新增全部缺失方法与类型
- [x] 修复 `client/src/locales/zh-CN.ts` 重复键导致的编译阻断
- [x] 全量 TypeScript 检查通过：`pnpm exec tsc --noEmit --pretty false`

## 9. P1 补齐（2026-03-04 第二轮）
- [x] 产业态势：新增技术赛道分析（列表/详情）与资本流向分析 API + 页面
- [x] 产业图谱：新增关系路径分析 API + 页面
- [x] 运行监测：新增监测总览页面、监测报告 API（列表/生成）与报告页面
- [x] 产业招商：新增招商概览页面并接入统计与项目概览
- [x] 前端路由与侧边导航完成新增入口接线
- [x] 全量 TypeScript 检查通过：`pnpm exec tsc --noEmit --pretty false`

## 10. 六大子系统需求深挖（真实场景导向）

### 10.1 深挖工作流（统一执行标准）
- [ ] 明确子系统核心决策问题（谁在何时基于什么证据做什么决策）
- [ ] 梳理角色与流程（输入、处理、输出、协同、时限）
- [ ] 定义可量化验收指标（准确率、时效、覆盖率、误报率、转化率）
- [ ] 固化数据边界（来源、更新频率、质量门槛、追溯字段）
- [ ] 形成 API/页面差距清单与版本化改造计划（P0/P1/P2）

### 10.2 子系统深挖任务
- [x] 产业态势子系统：真实研判场景、指标口径、洞察输出标准
- [x] 产业图谱子系统：路径分析可信度、图谱导出、图谱运营机制
- [x] 运行监测子系统：风险监测闭环与报告标准
- [x] 产业招商子系统：招商转化漏斗、项目推进机制、协同闭环
- [x] 政策服务子系统（占位转实装）：政策匹配引擎与申报工作台需求
- [x] 企业服务子系统（占位转实装）：诉求分拨、进度跟踪、满意度闭环

### 10.3 当前已产出
- [x] 跨主体需求分析总纲（v1.0）：
  `docs/05-Assessments/3.0/MULTI_STAKEHOLDER_DECISION_REQUIREMENTS_MATRIX_v1.0_2026-03-05.md`
- [x] 产业态势子系统深挖文档（v1.0）：
  `docs/05-Assessments/3.0/INDUSTRY_STATUS_REQUIREMENTS_DEEP_DIVE_v1.0_2026-03-04.md`
- [x] 产业图谱子系统深挖文档（v1.0）：
  `docs/05-Assessments/3.0/INDUSTRY_MAP_REQUIREMENTS_DEEP_DIVE_v1.0_2026-03-04.md`
- [x] 运行监测子系统深挖文档（v1.0）：
  `docs/05-Assessments/3.0/OPERATION_MONITORING_REQUIREMENTS_DEEP_DIVE_v1.0_2026-03-04.md`
- [x] 产业招商子系统深挖文档（v1.0）：
  `docs/05-Assessments/3.0/INVESTMENT_ATTRACTION_REQUIREMENTS_DEEP_DIVE_v1.0_2026-03-04.md`
- [x] 政策服务子系统深挖文档（v1.0）：
  `docs/05-Assessments/3.0/POLICY_SERVICE_REQUIREMENTS_DEEP_DIVE_v1.0_2026-03-04.md`
- [x] 企业服务子系统深挖文档（v1.0）：
  `docs/05-Assessments/3.0/ENTERPRISE_SERVICE_REQUIREMENTS_DEEP_DIVE_v1.0_2026-03-04.md`

### 10.4 下一步升级方向（v2.0）
- [ ] 六大子系统文档升级为“分主体 + 分层级 + 分标签 + 分推荐策略”结构
- [ ] 完成主体模板（政府园区/药企/投资机构）参数化配置草案
- [ ] 完成领域标签词表与技术标签词表（v1）
- [ ] 明确推荐策略的组织优先级与人工复核边界
