# Operation Monitoring Requirements Deep Dive v1.0 (2026-03-04)

## 0. 目标与范围

本文件用于把“运行监测子系统”从“结构可用”提升到“业务可用”。

- 子系统路径：`/operation-monitoring`
- 当前目标：形成可执行的真实业务闭环，支撑投研/风控日常监测决策
- 闭环定义：监测对象入池 -> 风险信号触发 -> 事件研判 -> 告警分级 -> 报告输出 -> 跟踪复盘

## 1. 核心角色与决策场景

| 角色 | 高频决策问题 | 决策时限 | 系统必须输出 |
| --- | --- | --- | --- |
| 投研分析师 | 这家公司是否进入风险观察名单？ | T+0 | 风险证据、历史事件、同类对比 |
| 风控经理 | 告警是否需要升级处置？ | 30 分钟内 | 风险等级、触发规则、影响范围 |
| 业务负责人 | 本周重点风险企业和处置进展是什么？ | 周会前 | 周报、企业清单、未闭环事项 |
| 管理层 | 风险监测体系是否有效？ | 月度 | 误报率、漏报率、响应时效、覆盖率 |

## 2. 当前实现与真实场景差距

### 2.1 已具备能力（代码层）
- 监测企业管理：增删查
- 预警规则管理：增删改查
- 风险事件列表：按严重度和时间过滤
- 监测总览：企业数、预警数、风险分布
- 监测报告：支持生成与列表展示

### 2.2 关键缺口（必须补齐）
1. 风险信号源单一：缺少工商变更、舆情、裁判文书、监管处罚等多源信号接入。
2. 规则语义不足：当前仅支持简单阈值，缺少组合条件、时间窗口、抑制策略。
3. 事件治理不足：缺少事件去重归并、同源聚类、事件升级/降级机制。
4. 告警分发缺失：缺少通知渠道、责任人绑定、SLA 超时升级。
5. 报告模板薄弱：缺少周报/月报模板、结论摘要、处置建议与证据引用。
6. 质量指标缺失：未沉淀误报率、漏报率、响应时长等运行指标。

## 3. MVP（真实可用）需求清单

### 3.1 监测对象管理
- 支持批量入池（CSV/Excel）与标签分组（赛道、区域、优先级）。
- 支持负责人字段（ownerId）、监测策略模板绑定（profileId）。
- 支持状态流转：`active` -> `paused` -> `archived`，并记录审计日志。

### 3.2 风险规则引擎
- 支持规则表达式：`AND/OR`、比较符、时间窗口、权重评分。
- 支持去噪策略：同类事件冷却时间、最小触发阈值、白名单。
- 支持规则版本化：每次变更保留版本与生效时间。

### 3.3 风险事件中心
- 统一事件模型：`sourceType/sourceRef/eventType/severity/impactScope/confidence`。
- 自动去重归并：相同企业 + 相同事件类型 + 时间窗口内聚合为单事件。
- 支持事件生命周期：`new` -> `triaged` -> `investigating` -> `resolved`。

### 3.4 告警与协同
- 告警与规则、事件、责任人绑定。
- 告警 SLA：高风险 30 分钟、中风险 4 小时、低风险 1 个工作日。
- 超时自动升级：通知上级负责人并打标“超时未处理”。

### 3.5 报告与复盘
- 报告类型：`daily-brief`、`weekly`、`monthly`、`incident`。
- 报告内容必须包含：风险摘要、Top 事件、处置动作、未闭环事项、证据链接。
- 支持导出：JSON（系统消费）+ PDF（业务汇报）。

## 4. 数据模型改造建议（Prisma）

> 基于现有 `MonitoredCompany / AlertRule / Alert / RiskEvent / MonitoringReport` 扩展，不破坏已上线能力。

1. `MonitoredCompany`
- 新增：`ownerId`、`priority`、`tags Json`、`profileId`、`lastReviewedAt`

2. `AlertRule`
- 新增：`expression Json`、`windowMinutes Int`、`cooldownMinutes Int`、`version Int`

3. `RiskEvent`
- 新增：`sourceType`、`sourceRef`、`confidence Float`、`status`、`impactScope Json`
- 新增索引：`@@index([tenantId, status, occurredAt])`

4. `Alert`
- 新增：`assigneeId`、`slaDueAt`、`escalationLevel Int`、`acknowledgedAt`

5. `MonitoringReport`
- 新增：`periodStart`、`periodEnd`、`templateVersion`、`evidenceRefs Json`

## 5. API 契约改造建议（在现有接口上增量）

### 5.1 保留并增强
- `GET /api/v1/operation-monitoring/overview`
  - 增加：`avgResponseMinutes`、`falsePositiveRate`、`coverageRate`
- `GET /api/v1/operation-monitoring/events`
  - 增加筛选：`status`、`sourceType`、`ownerId`

### 5.2 新增接口
1. `POST /api/v1/operation-monitoring/companies/batch`
- 批量导入监测对象

2. `POST /api/v1/operation-monitoring/rules/validate`
- 规则表达式校验与样本回放

3. `PATCH /api/v1/operation-monitoring/events/:id/status`
- 风险事件流转与处置备注

4. `POST /api/v1/operation-monitoring/alerts/:id/ack`
- 告警确认与接单

5. `GET /api/v1/operation-monitoring/metrics`
- 误报率、漏报率、SLA 达标率、趋势指标

6. `GET /api/v1/operation-monitoring/reports/:id/export`
- 报告导出（PDF/JSON）

## 6. 前端页面改造建议

1. `监测总览` 页面
- 增加 SLA 指标卡、误报率趋势、未闭环告警清单。

2. `监测企业管理` 页面
- 增加批量导入、标签分组、负责人分配、策略模板绑定。

3. `预警规则配置` 页面
- 增加规则表达式编辑器、规则测试回放、版本对比。

4. `风险事件时间线` 页面
- 增加事件状态流转、证据查看、归并关系展示。

5. `监测报告` 页面
- 增加报告模板选择、导出按钮、证据引用明细。

## 7. 验收标准（必须量化）

1. 告警时效
- 高风险事件告警生成延迟 <= 5 分钟。

2. 处理时效
- 高风险告警 30 分钟内确认率 >= 95%。

3. 质量
- 误报率 <= 20%，漏报率 <= 10%（以人工抽检口径）。

4. 覆盖
- 重点企业监测覆盖率 >= 95%。

5. 报告可用性
- 周报生成成功率 >= 99%，报告包含完整证据链。

## 8. 分阶段实施建议

### P0（2 周）
- 规则表达式增强（基础 AND/OR + 时间窗口）
- 事件状态流转
- 报告模板升级（weekly/monthly）
- 指标补齐（SLA、误报率）

### P1（2~4 周）
- 批量入池 + 负责人体系
- 告警确认与升级机制
- 报告导出（PDF）

### P2（后续）
- 多源风险信号接入
- 智能归并与风险评分模型
- 处置建议自动生成

## 9. 立即可执行开发任务（工程待办）

1. 后端
- 增加事件状态流转接口与审计记录
- 增加指标接口 `GET /operation-monitoring/metrics`
- 增加报告导出接口

2. 前端
- 监测总览补充 SLA/误报率卡片
- 风险事件页增加状态流转操作
- 报告页增加模板与导出操作

3. 数据与测试
- 准备 50 家企业监测样本数据
- 构建风险事件回放用例集（高/中/低）
- 增加接口级与页面级验收脚本

---

本版本结论：运行监测子系统已经具备“结构可运行”基础，但尚未达到“真实业务决策可依赖”标准。以上改造按 P0 优先完成后，可进入业务试运行。
