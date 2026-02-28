# Week1 数据标准与模板（2026-02-24）

## 0. 已完成（你让我“能做的先做”）

1. 已读取并校验你提供的两个文件：
   - `alias_whitelist.csv`：106 行，核心字段完整，无重复行。
   - `conflict_aliases.csv`：60 行，28 个简称，27 个简称存在多候选冲突。
2. 已接入系统（不再只靠硬编码）：
   - 白名单/冲突集 CSV 已纳入仓库：
     - `server/data/entity-resolution/alias_whitelist.csv`
     - `server/data/entity-resolution/conflict_aliases.csv`
   - 实体简称策略改为“优先读 CSV，失败回退 fallback”。

---

## 1. 每类实体金标：需要哪些领域、字段、逻辑

### 1.1 覆盖领域（先冻结 15 类）

- company（企业）
- person（人物）
- drug（药物）
- molecule（分子）
- target（靶点）
- indication（适应症）
- clinical_trial（临床试验）
- regulatory_event（监管事件）
- transaction（交易/融资）
- patent（专利）
- paper（论文）
- institution（机构）
- platform_technology（技术平台）
- time（时间）
- geography（地理）

### 1.2 字段逻辑（按“一个别名一行”，生产版）

模板文件：`docs/05-Assessments/templates/entity_gold_standard_template.csv`

- `entity_type`：15 类之一（必填）
- `canonical_id`：同一实体全局唯一主键（必填）
- `canonical_name`：标准名（必填）
- `alias`：别名/简称/英文名/历史名（必填）
- `alias_type`：`short_name|english_name|historical_name|ticker_name|spelling_variant|brand_name|code|database_id|date_literal`（必填）
- `language`：`zh|en|mixed`（必填）
- 兼容策略：历史值 `alias_type=other`、`language=iso` 可读入但会告警，要求后续迁移到标准值。
- `region`：`CN|US|EU|GLOBAL...`（建议）
- `external_key_type`：如 `uscc|stock_code|nct_id|doi|patent_no|mesh_id`（强建议）
- `external_key_value`：外部主键值（强建议）
- `parent_canonical_id`：层级归属（可选，如子公司挂母公司）
- `source_ref`：来源引用（必填）
- `source_tier`：`tier1|tier2|tier3`（必填，tier1 为强证据）
- `review_status`：`approved|pending|rejected`（必填）
- `reviewer`：审核人（建议）
- `effective_from/effective_to`：生效区间（可选）
- `updated_at`：更新时间（必填）

### 1.3 质量判定逻辑（生产门禁）

1. 同 `entity_type + canonical_id` 下允许多 alias。
2. 不允许同 `entity_type + alias + language` 同时映射多个 `canonical_id` 且无冲突标记。
3. 同 `entity_type + alias + language` 若映射多个 `canonical_id`，必须显式标注冲突（`notes` 含 `conflict_allowed=true`），否则阻断。
4. `source_tier=tier1` 不允许 `pending`，必须 `approved/rejected`。
5. `source_tier=tier2/tier3` 允许 `pending`，进入待审队列。
6. `alias_type=database_id` 时，`external_key_type + external_key_value` 必填。
7. `updated_at` 必须 ISO8601（如 `2026-02-24T00:00:00Z`），`effective_from/effective_to` 使用 `YYYY-MM-DD`。
8. 推荐门槛（发布前）：`external_key` 填写率 >= 80%，`approved` 比例 >= 95%。

### 1.4 canonical_id 命名规范（生产建议）

- company: `company_*`
- person: `person_*`
- drug: `drug_*`
- molecule: `mol_*`
- target: `target_*`
- indication: `indication_*`
- clinical*trial: `trial*\*`
- regulatory*event: `reg*\*`
- transaction: `txn_*`
- patent: `patent_*`
- paper: `paper_*`
- institution: `institution_*`
- platform*technology: `tech*\*`
- time: `time_*`
- geography: `geo_*`

---

## 2. NSCLC / 肺纤维化“真值对照表”初版：字段与逻辑

模板文件：

- `docs/05-Assessments/templates/disease_truth_table_nsclc_v0.csv`
- `docs/05-Assessments/templates/disease_truth_table_ipf_v0.csv`

### 2.1 领域范围

- 疾病流行病学
- 诊疗路径与标准治疗
- 管线临床阶段
- 竞争格局
- 商业化参数（价格、渗透率、治疗时长）
- 估值关键参数（PoS、折现率、峰值销售）

### 2.2 字段逻辑

- `disease_area`：`NSCLC` / `IPF`（必填）
- `company_name`、`pipeline_name`、`asset_code`（必填）
- `modality`、`target`、`line_of_therapy`（建议）
- `region`（必填）
- `parameter_key`：如 `pos_p1|pos_p2|pos_p3|pos_nda|peak_market_share|price_per_patient|discount_rate`（必填）
- `value`、`unit`（必填）
- `lower_bound`、`upper_bound`（必填，用于可接受区间）
- `as_of_date`（必填）
- `source_type`、`source_ref`、`evidence_span`（披露模式必填）
- `evidence_tier`：`tier1|tier2|tier3`（必填）
- `status`：`confirmed|draft|needs_review`（必填）
- `reviewer`、`notes`（建议）

### 2.3 真值冲突处理逻辑

1. 同参数多来源冲突时不取平均，先按 `evidence_tier` 分层。
2. tier1 不一致时进入冲突队列，输出区间并标注争议原因。
3. `Disclosure` 必须给出最终采用值 + 区间 + 未采用值原因。

---

## 3. 三家试点公司必须抽取字段清单（优先级）

模板文件：`docs/05-Assessments/templates/pilot_company_mandatory_fields.csv`

### 3.1 覆盖对象

- 百济神州
- 恒瑞医药
- 英矽智能

### 3.2 字段优先级逻辑

- `P0（必须）`：没有就无法估值/无法审稿
- `P1（高优）`：显著影响估值准确性
- `P2（增强）`：提升解释性与报告完整度

### 3.3 必须字段（P0）

- 公司主键：`official_name, unified_code/stock_code, stock_exchange`
- 管线主键：`pipeline_name, asset_code, target, modality`
- 适应症：`indication_name, line_of_therapy, region`
- 临床状态：`current_phase, latest_trial_id, trial_status, milestone_date`
- 商业参数：`target_patients, price_per_patient, peak_market_share`
- 概率参数：`pos_p1, pos_p2, pos_p3, pos_nda`
- 财务锚点：`cash_equivalents, total_debt, shares_outstanding`
- 证据链：`source_ref, source_type, evidence_span, as_of_date`

---

## 4. 3 个高价值问答场景模板（业务问题）

### 场景 A：公司-管线-疾病全景研判（Research）

- 目标：快速判断某公司在某疾病的研发与商业化位置。
- 依赖字段：公司主键、管线状态、适应症、竞争对手、关键参数、证据链。

### 场景 B：参数差异归因与估值解释（Research/Disclosure）

- 目标：解释“为什么这个估值区间成立”。
- 依赖字段：PoS、渗透率、价格、折现率、对照来源、冲突处理记录。

### 场景 C：披露前事实核查（Disclosure）

- 目标：对外发布前逐条核对“结论-证据”。
- 依赖字段：结论句、证据片段、来源等级、时间戳、审核状态。

---

## 5. 每个场景 10 条验收问句（共 30 条）

文件：`docs/05-Assessments/templates/qa_acceptance_questions_3x10.md`

说明：每条问句都要求系统返回：

1. 结论
2. 证据引用（source_ref + evidence_span）
3. 置信度
4. 若冲突则给出冲突说明

---

## 6. 披露模式来源清单 + 对外输出模板

### 6.1 来源分级（至少可用/禁用两级）

- 可用（Allowed）
  - 监管机构官方：NMPA/FDA/EMA/PMDA
  - 交易所与法定披露：上交所/深交所/港交所/SEC
  - 临床注册库：clinicaltrials.gov / ChiCTR
  - 公司 IR 官方公告（需原文链接）
- 禁用（Denied）
  - 无原始出处的转载/二手聚合
  - 论坛/匿名社媒爆料
  - AI 生成且无可追溯来源

### 6.2 对外输出模板（重点保障）

- 长文：结论先行 + 参数表 + 证据表 + 风险声明
- 短图文：3-5 个核心观点 + 每观点 1 条证据
- 播客稿：
  - 单人口播：叙事清晰 + 证据口播标记
  - 双人对话：观点-追问-证据-反证四段式

---

## 7. 自动化 QA（生产必跑）

- 命令：`pnpm qa:entity-gold -- "<csv绝对路径>"`
- 阻断项（Fail）：表头不一致、必填缺失、枚举非法、tier1 仍 pending、别名冲突无标记、CSV 列错位。
- 告警项（Warn）：external key 覆盖率 < 80%、approved 比例 < 95%、canonical_id 前缀不规范。
- 发布门禁：阻断项必须为 0；告警项允许存在但必须留痕并有整改计划。

---

## 附：你现在需要补的数据（最小集）

1. 每类实体金标至少 100 条（优先 company/drug/indication/clinical_trial/transaction）。
2. NSCLC/IPF 真值表先各填满 P0 参数。
3. 三家试点公司 P0 字段先补齐 90%。
