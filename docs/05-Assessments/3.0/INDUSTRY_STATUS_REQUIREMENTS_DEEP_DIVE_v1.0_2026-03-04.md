# Industry Status Requirements Deep Dive v1.0 (2026-03-04)

## 0. 目标与范围

本文件用于将“产业态势子系统”从看板展示能力提升为可支撑产业研判的业务系统。

- 子系统路径：`/industry-status`
- 核心目标：形成“趋势识别 -> 热点解释 -> 赛道判断 -> 资本验证 -> 输出结论”闭环
- 服务对象：产业研究员、战略分析师、招商与投资决策团队

## 1. 核心角色与决策场景

| 角色 | 高频决策问题 | 决策时限 | 系统必须输出 |
| --- | --- | --- | --- |
| 产业研究员 | 当前产业温度是否进入拐点？ | 日度 | 趋势指数、驱动因子、证据来源 |
| 战略分析师 | 哪些技术赛道值得重点跟踪？ | 周度 | 赛道热度、阶段、龙头企业、资本匹配 |
| 招商负责人 | 下阶段优先引入哪个细分方向？ | 周会前 | 赛道优先级清单、区域竞争格局、项目建议 |
| 管理层 | 我们的产业判断是否偏离市场？ | 月度 | 趋势回溯、预测偏差、关键假设变化 |

## 2. 当前实现与真实场景差距

### 2.1 已具备能力
- 产业趋势总览（`overview`）
- 产业热点列表（`hotspots`）
- 企业竞争力评分（`scoring`）
- 技术赛道列表/详情（`tech-tracks`）
- 资本流向分析（`capital-flow`）

### 2.2 关键缺口
1. 指标口径未固化：趋势指数构成、权重、更新机制不透明。
2. 热点解释不足：缺少“为何成为热点”的证据链与事件关联。
3. 赛道对比薄弱：缺少赛道间横向比较与阶段迁移轨迹。
4. 资本信号未结构化：资金轮次、金额、投资方偏好未形成可比较画像。
5. 结论输出能力弱：无法自动生成研究结论摘要与行动建议。

## 3. MVP 需求清单（真实可用）

### 3.1 指标体系
- 固化趋势指数公式：政策、资本、技术、市场四维权重可配置并版本化。
- 每次指数计算必须落库：输入样本、参数版本、计算时间、责任人。

### 3.2 热点与赛道研判
- 热点必须绑定证据：来源类型、发布时间、可信度评分。
- 支持赛道对比：热度、增长率、资本活跃度、企业活跃度并排比较。
- 支持阶段迁移识别：萌芽 -> 成长期 -> 成熟期的变化检测。

### 3.3 资本流向分析
- 增加资金结构分析：轮次分布、金额区间、投资方类型、区域分布。
- 输出“资本偏好标签”：早期偏好/中后期偏好、赛道聚焦度。

### 3.4 结论输出
- 自动生成研判摘要：本周结论、核心证据、风险提示、建议动作。
- 支持导出研究简报（JSON/PDF）。

## 4. 数据模型改造建议（Prisma）

1. `IndustryHotspot`
- 新增：`evidenceRefs Json`、`confidence Float`、`impactScore Float`

2. `TechTrack`
- 新增：`growthRate Float`、`capitalActivity Float`、`enterpriseActivity Float`
- 新增：`stageHistory Json`

3. `CapitalFlowEvent`
- 新增：`investorType`、`region`、`isLeadInvestor`

4. 新增 `IndustryTrendSnapshot`
- 字段：`date`、`indexValue`、`dimensionScores Json`、`modelVersion`

## 5. API 契约改造建议

### 5.1 增强现有接口
- `GET /api/v1/industry-status/overview`
  - 增加：`dimensions`、`modelVersion`、`confidence`
- `GET /api/v1/industry-status/hotspots`
  - 增加：`confidence`、`evidenceRefs`
- `GET /api/v1/industry-status/tech-tracks`
  - 增加：`growthRate/capitalActivity/enterpriseActivity`

### 5.2 新增接口
1. `GET /api/v1/industry-status/track-comparison`
2. `GET /api/v1/industry-status/trend-history`
3. `POST /api/v1/industry-status/insight-brief`
4. `GET /api/v1/industry-status/insight-brief/:id/export`

## 6. 页面改造建议

1. 趋势大屏：增加维度拆解、历史趋势、参数版本说明。
2. 热点页：增加证据抽屉、可信度标签、关联赛道跳转。
3. 技术赛道页：增加赛道对比模式与阶段迁移图。
4. 资本流向页：增加投资方画像和区域热力分析。
5. 新增“研判简报”页面：展示系统结论与人工复核结果。

## 7. 验收标准（量化）

1. 指标可解释性：100% 指标有公式、参数和版本记录。
2. 热点证据完整率 >= 95%。
3. 赛道比较数据覆盖率 >= 90%（重点赛道范围）。
4. 资本事件结构化字段完整率 >= 95%。
5. 研判简报生成成功率 >= 99%。

## 8. 分阶段实施建议

### P0（2 周）
- 固化趋势指数与版本化
- 热点证据链字段与展示
- 赛道基础对比能力

### P1（2~4 周）
- 资本偏好画像
- 阶段迁移分析
- 研判简报自动生成

### P2（后续）
- 趋势预测模型与偏差评估
- 多地区联动竞争格局分析

## 9. 立即可执行任务

1. 增加 `trend-history`、`track-comparison` 接口。
2. 补齐热点证据字段并回填历史数据。
3. 前端增加赛道对比与简报页面骨架。
4. 建立周度验收报表（指标覆盖、证据完整、结论偏差）。
