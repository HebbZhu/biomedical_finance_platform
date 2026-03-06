# 四大子系统工程验收清单（可执行）

## 使用方式

自动验收（结构完整性）：

```bash
pnpm qa:subsystems:checklist
```

该命令检查：
- 页面文件、微服务骨架文件是否齐全
- 前端路由是否挂载
- 导航是否包含四大子系统 + 两个占位子系统
- API Client 是否包含关键端点
- 后端路由挂载和核心 handler 是否存在
- seed 是否包含四大子系统演示数据 marker
- 关键交付文档是否存在

## 阶段 A：结构验收（自动）

- [ ] `pnpm qa:subsystems:checklist` 返回 0
- [ ] 输出中 `failed: 0`

## 阶段 B：数据链路验收（半自动）

执行：

```bash
pnpm db:start
pnpm db:migrate
pnpm db:seed
pnpm dev
```

- [ ] `IndustryHotspot` 有 `demo-hotspot-*` 记录
- [ ] `GraphNode` 有 `demo-node-*` 记录
- [ ] `MonitoredCompany` 有 `demo-monitor-*` 记录
- [ ] `InvestmentProfile` 有 `demo-investment-profile` 记录

## 阶段 C：接口验收（手工 + 网络面板）

- [ ] `/api/v1/industry-status/overview` 返回 `trendIndex/hotspotsSummary`
- [ ] `/api/v1/graph/data` 返回 `nodes/edges`
- [ ] `/api/v1/monitoring/companies` 返回 `items/total`
- [ ] `/api/v1/investment-attraction/profiles` 返回 `items/total`

## 阶段 D：前端验收（业务动作）

- [ ] `/app/industry-status/dashboard` 指标卡和趋势图有内容
- [ ] `/app/industry-map/explore` 图谱可拖拽缩放，点击节点显示详情
- [ ] `/app/operation-monitoring/alerts` 可创建、编辑、启停、删除规则
- [ ] `/app/investment-attraction/target-selection` 可筛选目标并加入项目

## 阶段 E：回归门槛（发布前）

- [ ] `pnpm check`
- [ ] `pnpm test`
- [ ] `pnpm smoke`（若本地环境可执行）

## 判定标准

- 所有 A/B/C/D 通过才可视为“四大子系统 P0 闭环通过”。
- E 为发布门槛，若 E 未通过，只能进入测试环境，不可进入生产。
