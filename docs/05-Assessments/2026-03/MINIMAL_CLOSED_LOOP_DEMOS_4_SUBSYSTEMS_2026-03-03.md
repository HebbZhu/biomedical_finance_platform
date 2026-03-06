# 四大子系统最小闭环演示样例（数据到页面可追溯）

## 目的

用一套最小步骤验证四大子系统已经具备 `Seed 数据 -> 后端 API -> 前端页面` 的完整闭环，不依赖手工造数。

## 演示准备

```bash
pnpm db:start
pnpm db:migrate
pnpm db:seed
pnpm dev
```

访问用户端：`/app/*` 路由（例如 `http://localhost:3001/app/industry-status/dashboard`）。

## 样例一：产业态势子系统

- Seed 记录（`prisma/seed.ts`）：
- `IndustryHotspot.id = demo-hotspot-pd1`
- `TechTrack.id = demo-track-pd1`
- `CapitalFlowEvent.id = demo-capital-${company.id}`
- `CompanyScore.id = demo-company-score-${company.id}`
- API：
- `GET /api/v1/industry-status/overview`
- `GET /api/v1/industry-status/hotspots`
- `GET /api/v1/industry-status/scoring/:companyId`
- 前端页面：
- `/app/industry-status/dashboard` -> `IndustryStatusDashboard.tsx`
- `/app/industry-status/hotspots` -> `IndustryHotspotsPage.tsx`
- `/app/industry-status/company-scoring` -> `CompanyScoringPage.tsx`

可追溯验证步骤：
1. SQL 验证热点数据存在：
```sql
select id,title,score,trend from "IndustryHotspot" where id='demo-hotspot-pd1';
```
2. 页面打开 `/app/industry-status/dashboard`，确认“产业趋势指数/热点趋势图/热点摘要”有内容。
3. 用下列 SQL 取一个可用 `companyId`：
```sql
select id,name from "Company" order by "updatedAt" desc limit 1;
```
4. 在 `/app/industry-status/company-scoring` 输入该 `companyId`，应展示总分和维度评分。

## 样例二：产业图谱子系统

- Seed 记录（`prisma/seed.ts`）：
- `GraphNode.id = demo-node-company-${company.id}`
- `GraphNode.id = demo-node-drug-pd1-combo`
- `GraphEdge.id = demo-edge-develops-${companyNode.id}`
- API：
- `GET /api/v1/graph/data`
- 前端页面：
- `/app/industry-map/explore` -> `IndustryMapExplorePage.tsx`

可追溯验证步骤：
1. SQL 验证图节点/边存在：
```sql
select id,type,name from "GraphNode" where id like 'demo-node-%' limit 5;
select id,"sourceId","targetId",type from "GraphEdge" where id like 'demo-edge-%' limit 5;
```
2. 页面打开 `/app/industry-map/explore`，确认画布有节点和连线。
3. 点击任意节点，右侧详情面板应显示 `name/type/properties`。

## 样例三：运行监测子系统

- Seed 记录（`prisma/seed.ts`）：
- `MonitoredCompany.id = demo-monitor-${company.id}`
- `AlertRule.id = demo-alert-rule-1`
- `RiskEvent.id = demo-risk-${company.id}`
- `Alert.id = demo-alert-${company.id}`
- API：
- `GET /api/v1/monitoring/companies`
- `POST /api/v1/monitoring/companies`
- `GET /api/v1/monitoring/alerts`
- `POST /api/v1/monitoring/alerts`
- `GET /api/v1/monitoring/events`
- 前端页面：
- `/app/operation-monitoring/companies` -> `MonitoredCompaniesPage.tsx`
- `/app/operation-monitoring/alerts` -> `AlertRulesPage.tsx`
- `/app/operation-monitoring/events` -> `RiskEventsPage.tsx`

可追溯验证步骤：
1. SQL 验证监测对象和风险事件：
```sql
select id,"companyId",status from "MonitoredCompany" where id like 'demo-monitor-%';
select id,"companyId",severity,title from "RiskEvent" where id like 'demo-risk-%';
```
2. 页面打开 `/app/operation-monitoring/companies`，确认列表有监测企业。
3. 页面打开 `/app/operation-monitoring/events`，确认时间线中有风险事件。
4. 在 `/app/operation-monitoring/alerts` 新建一条规则，刷新后列表应可见。

## 样例四：产业招商子系统

- Seed 记录（`prisma/seed.ts`）：
- `InvestmentProfile.id = demo-investment-profile`
- `InvestmentProject.id = demo-investment-project-${company.id}`
- API：
- `GET /api/v1/investment-attraction/profiles`
- `POST /api/v1/investment-attraction/profiles`
- `POST /api/v1/investment-attraction/screening`
- `GET /api/v1/investment-attraction/projects`
- `POST /api/v1/investment-attraction/projects`
- 前端页面：
- `/app/investment-attraction/profile-config` -> `InvestmentProfileConfigPage.tsx`
- `/app/investment-attraction/target-selection` -> `TargetSelectionPage.tsx`
- `/app/investment-attraction/project-management` -> `ProjectManagementPage.tsx`
- `/app/investment-attraction/company-panorama/:id` -> `CompanyPanoramaPage.tsx`

可追溯验证步骤：
1. SQL 验证画像和项目：
```sql
select id,name from "InvestmentProfile" where id='demo-investment-profile';
select id,name,status from "InvestmentProject" where id like 'demo-investment-project-%';
```
2. 页面打开 `/app/investment-attraction/profile-config`，应可看到 seed 画像模板。
3. 打开 `/app/investment-attraction/target-selection`，点击“开始筛选”，应返回目标企业列表。
4. 将目标企业加入项目后，打开 `/app/investment-attraction/project-management`，应能看到新增项目并可更新状态。

## 演示通过标准（最小）

1. 四个子系统页面均非空白，可展示 seed 数据。
2. 每个子系统至少 1 条核心 API 能返回非空数据。
3. 每个子系统至少 1 个页面动作能触发数据变更（新增/筛选/状态更新）。
