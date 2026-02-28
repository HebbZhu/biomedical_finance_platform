# IE 抽取引擎接入蓝图（2026-02-24）

## 1. 背景与目标

当前知识抽取链路可运行，但在关系发现环节仍存在生产级风险：

- 规则抽取使用随机置信度，结果不可复现。
- 文档场景仍有模拟文本路径。
- 图查询中路径/子图接口仍是占位返回。

目标是引入一个可训练、可解释、可审计的 `IE Extractor Service`，补强结构化抽取能力，同时保持现有治理与数据底座不变。

## 2. 架构决策

1. 只参考 PointerNet 项目思路，不直接拷贝代码到生产。
2. Prisma 继续作为唯一真源，不新增并行数据模型。
3. 抽取引擎是可插拔 Worker，不替代平台治理 Agent。
4. 采用双阶段上线：`Shadow -> Cutover`，全程可回退。

## 3. 目标架构（接入点）

```text
Source Ingestion
  -> Document/Article
  -> IE Extractor Service (NER/RE/EE)
  -> Entity Resolution (简称/别名/工商锚点)
  -> Knowledge Governance (本体白名单/禁用关系)
  -> Temporal Relation + KnowledgeItem 落库
  -> Review Queue (低置信度/冲突)
```

## 4. 组件边界

- 新服务：`microservices/ie-extractor`（Python，独立部署）
- 新客户端：`server/services/ie-extractor-client.ts`（统一重试、超时、降级）
- 现有治理复用：
  - `server/services/governance/*`
  - `server/services/entity-resolution/*`
  - `server/services/knowledge-governance.ts`

## 5. 数据落库映射（Prisma）

- 实体：`Company` / `Drug` / `ClinicalTrial`（先匹配再 upsert）
- 关系：`TemporalRelation`（含 version、source、sourceRef、evidence）
- 证据条目：`KnowledgeItem`（摘要 + 来源 + 抽取版本）

强制字段（缺失则不入高可信层）：

- `sourceType`
- `sourceRef`
- `sourceUrl`（Disclosure 必填）
- `evidenceSpan`（Disclosure 必填）
- `extractorVersion`
- `confidence`

## 6. 运行模式

### 6.1 Shadow 模式（先上）

- 新旧抽取并行执行。
- 仅新引擎结果入评估表，不进入主图谱。
- 按 A/B 指标周评估。

### 6.2 Cutover 模式（后上）

- 先切知识图谱域（文章/文档），估值域保持原链路。
- 支持按租户、按任务类型、按模式（research/disclosure）切流。
- 失败自动回退旧链路并打告警标签。

## 7. 上线顺序

1. POC：离线评测（固定样本）
2. Shadow：在线并跑（不影响生产结果）
3. Cutover-Research：研究模式切流
4. Cutover-Disclosure：披露模式切流（严格门禁）

## 8. 明确不做

- 不在本阶段替换估值引擎。
- 不在本阶段拆分第二套治理系统。
- 不在本阶段引入新的图数据库。

## 9. 你需要补充的业务输入

1. 实体金标准样本：每类至少 100 条（标准名-别名-主键）。
2. 冲突简称样本：同简称多主体，至少 20 条。
3. 试点评测范围：百济神州、恒瑞医药、英矽智能；NSCLC、肺纤维化。
4. 披露模式证据口径：可接受来源清单与最小证据粒度。
