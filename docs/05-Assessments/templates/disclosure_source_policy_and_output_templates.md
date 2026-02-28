# Disclosure 来源策略与对外输出模板

## 1. 来源分级（可用/禁用）

## 1.1 可用（Allowed）

### A1：监管与法定披露（优先）

- NMPA / FDA / EMA / PMDA 官方站点
- 上交所 / 深交所 / 港交所 / SEC 正式披露
- 临床注册库：clinicaltrials.gov / ChiCTR

### A2：公司官方公开信息（可用）

- 公司 IR 官网公告（需原文链接）
- 官方新闻稿（需原文链接 + 时间戳）

### A3：高质量二级来源（受限可用）

- 券商/行业报告（需可追溯发布机构）
- 学术论文数据库（PubMed/期刊官网）

## 1.2 禁用（Denied）

- 无原始链接的转载或聚合页
- 论坛/匿名社媒爆料
- AI 生成内容且无法追溯来源
- “据市场传闻”类表述

## 1.3 规则

1. Disclosure 模式每条核心结论至少 1 条 A1/A2 证据。
2. 仅 A3 证据的结论必须标记“低置信度，不可对外定性表述”。
3. 来源不可用则整段阻断，不降级发布。

---

## 2. 对外输出模板（重点保障）

## 2.1 长文模板（Long-form）

### 必备字段

- `title`
- `executive_summary`
- `core_claims[]`
- `evidence_table[]`（claim_id, source_ref, evidence_span, as_of_date, tier）
- `methodology`
- `risk_disclaimer`

### 结构

1. 结论摘要（先给边界与不确定性）
2. 公司与管线事实
3. 参数假设与估值区间
4. 风险与反证
5. 证据附录

## 2.2 短图文模板（Short graphic post）

### 必备字段

- `headline`
- `key_points`（3-5 条）
- `fact_card[]`（每点 1 条证据）
- `disclaimer`

### 结构

1. 一句话结论
2. 三张信息卡（事实-证据）
3. 风险提示

## 2.3 播客稿模板（Podcast）

### 单人口播

- `opening`
- `three_core_points`
- `evidence_mentions[]`
- `closing_disclaimer`

### 双人对话

- `host_prompt`
- `guest_response`
- `challenge_question`
- `evidence_response`
- `closing`

### 播客硬约束

1. 每个关键观点必须有口播证据标记（来源+日期）。
2. 不允许“确定性结论”覆盖“证据不足”的内容。
