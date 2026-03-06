# Enterprise Service Requirements Deep Dive v1.0 (2026-03-04)

## 0. 目标与范围

本文件用于将“企业服务子系统”从占位页推进为可支撑企业诉求受理与闭环服务的平台。

- 子系统路径：`/enterprise-service`
- 当前状态：占位
- 目标闭环：诉求提交 -> 分拨办理 -> 进度反馈 -> 结果确认 -> 满意度复盘

## 1. 核心角色与决策场景

| 角色 | 高频决策问题 | 决策时限 | 系统必须输出 |
| --- | --- | --- | --- |
| 企业代表 | 我的诉求是否被受理并推进？ | T+0 | 受理状态、责任部门、预计完成时间 |
| 服务专员 | 当前应优先处理哪些企业诉求？ | 日度 | 优先级队列、超时预警、依赖事项 |
| 部门负责人 | 办理效率和质量是否达标？ | 周度 | 响应时效、办结率、满意度 |
| 管理层 | 企业服务是否改善营商体验？ | 月度 | 诉求分类、解决周期、复发率 |

## 2. 关键需求缺口

1. 诉求标准化缺失：诉求分类、优先级、SLA 规则未定义。
2. 分拨机制缺失：跨部门协作链路与责任归属不清晰。
3. 进度透明度不足：企业端无法持续查看处理进度。
4. 质量反馈缺失：缺少满意度与复发问题追踪。
5. 管理分析缺失：无法评估服务效率与瓶颈。

## 3. MVP 需求清单

### 3.1 诉求受理
- 诉求分类：政策咨询、资金申请、人才服务、场地资源、审批协调等。
- 提交要素：标题、详情、紧急程度、附件、联系人、期望完成时间。

### 3.2 分拨与办理
- 自动分拨规则：按诉求类型、区域、企业等级路由到责任部门。
- 办理状态：`new` -> `assigned` -> `in-progress` -> `resolved` -> `closed`。
- SLA 管理：超时自动预警与升级。

### 3.3 企业侧透明反馈
- 企业可见：处理节点、责任人、下一步动作、预计完成时间。
- 支持补充材料与在线沟通记录。

### 3.4 质量与复盘
- 办结后评价：满意度评分、意见反馈。
- 复发问题标记：相同问题重复提交自动识别。

## 4. 数据模型建议

1. 新增 `EnterpriseRequest`
- 字段：`companyId`、`category`、`title`、`content`、`priority`、`status`、`slaDueAt`

2. 新增 `EnterpriseRequestAssignment`
- 字段：`requestId`、`department`、`assigneeId`、`assignedAt`

3. 新增 `EnterpriseRequestLog`
- 字段：`requestId`、`action`、`actor`、`message`、`createdAt`

4. 新增 `EnterpriseSatisfaction`
- 字段：`requestId`、`score`、`comment`、`submittedAt`

## 5. API 契约建议

1. `POST /api/v1/enterprise/requests`
2. `GET /api/v1/enterprise/requests`
3. `PATCH /api/v1/enterprise/requests/:id/status`
4. `POST /api/v1/enterprise/requests/:id/assign`
5. `POST /api/v1/enterprise/requests/:id/comments`
6. `POST /api/v1/enterprise/requests/:id/satisfaction`
7. `GET /api/v1/enterprise/metrics`

## 6. 页面建议

1. 企业服务首页：待办、超时、办结概览。
2. 诉求提交页：分类模板与附件上传。
3. 诉求办理台：分拨、协同、状态流转、日志。
4. 企业端进度页：可视化时间线与反馈入口。
5. 运营分析页：SLA 达标率、满意度、高频问题。

## 7. 验收标准

1. 诉求受理成功率 >= 99%。
2. 首次响应时长中位数 <= 4 小时。
3. SLA 达标率 >= 90%。
4. 办结后满意度收集率 >= 80%。
5. 重复诉求识别准确率 >= 85%。

## 8. 分阶段建议

### P0（2 周）
- 诉求提交与办理流转
- 分拨与责任人机制
- 基础 SLA 指标

### P1（2~4 周）
- 企业端进度可视化
- 满意度评价与复发识别
- 管理看板

### P2（后续）
- 智能分拨与智能回复建议
- 服务效能预测与瓶颈诊断

## 9. 立即可执行任务

1. 新增企业诉求核心数据模型。
2. 打通诉求提交/分拨/状态流转接口。
3. 新增服务办理台与企业进度页。
4. 补充 SLA 与满意度统计指标。
