# 管线金标准数据利用方案（2026-02-24）

## 1. 文件体检结论（你这份 `管线金标准.xlsx`）

- 规模：`4550` 行，`51` 列，单表 `检索结果`。
- 可直接高价值字段覆盖高：
  - `药品名称 / 靶点 / 研发机构 / 疾病 / 中国最高研发阶段 / 全球最高研发阶段 / 全球研发状态` 基本全量。
  - `NPUID` 缺失仅 `13` 行，适合作为外部主键锚点。
- 低完整度字段（不宜直接作为核心决策）：
  - `交易金额`、`中国首个NDA日期`、`临床结果最优评价`、`专利到期日期` 缺失率高（约 93%-97%）。
- 数据粒度特征：
  - 该文件是“药品聚合视图”，不是“单 trial 粒度明细”，不应直接一行映射一个 `ClinicalTrial`。

结论：这份数据非常适合做“管线主数据底座 + 图谱关系种子 + 估值参数预填候选”，不适合直接当作临床试验事实终表。

## 2. 你现在能立即利用的 4 条路径

1. 主数据补全（Drug/Company）

- `Drug.standardName` <- `药品名称`
- `Drug.aliases` <- `药品异名`（分号拆分）
- `Drug.targets` <- `靶点`（分号拆分）
- `Drug.indications` <- `疾病`（分号拆分）
- `Drug.externalIds` <- `NPUID + 分类 + 阶段 + 更新时间`
- `Company` <- `研发机构`（拆分后按简称归一策略入库）

2. 图谱种子（KG）

- 实体：`company / drug / target / indication`
- 关系：
  - `company --owns_pipeline--> drug`
  - `drug --targets--> target`
  - `drug --treats--> indication`
- 附带属性：`global_phase_raw / cn_phase_raw / global_status / updated_date / npuid`

3. 估值预填（ReferenceParam 候选层）

- 用 `疾病领域 + 阶段 + 适应症` 生成参数缺口任务，不直接写死参数值。
- 只做“候选预填”，必须二次校验后转 `approved`。

4. 内容生产与审稿增强

- 热点写作/审稿时，把该表作为“结构化背景知识源”：
  - 管线阶段、机构、靶点、适应症可快速对齐。
  - 但金额/专利/临床结论类字段需要强制二次来源校验。

## 3. 生产级落地架构（建议）

1. Bronze（原始层）

- 原文件留存 + 文件哈希 + 导入批次号 + 导入时间。

2. Silver（标准化层）

- 使用脚本产出 3 张中间表（见第 4 节）。
- 做枚举标准化（阶段、状态、日期）。
- 记录每行 `source_row`，可追溯回 Excel。

3. Gold（业务层）

- Upsert 到 `Company / Drug`。
- 关系写入知识图谱能力层（relation-discovery / knowledge-governance）。
- 估值侧只消费“通过门禁”的字段。

## 4. 已新增可执行工具

脚本：

- `scripts/pipeline_gold_normalize.py`
- `scripts/import-pipeline-gold.ts`
- `scripts/sync-pipeline-temporal-relations.ts`

功能：

- 从 `xlsx` 生成：
  - `server/data/pipeline-gold/pipeline_gold_master.csv`
  - `server/data/pipeline-gold/pipeline_gold_company_links.csv`
  - `server/data/pipeline-gold/pipeline_gold_indication_links.csv`
  - `server/data/pipeline-gold/pipeline_gold_profile.json`

运行示例：

```bash
python scripts/pipeline_gold_normalize.py --input "D:\HuaweiMoveData\Users\朱学清\Desktop\管线金标准.xlsx" --out-dir "server/data/pipeline-gold"

pnpm pipeline:gold:dry-run -- --input "server/data/pipeline-gold/pipeline_gold_master.csv"
pnpm pipeline:gold:import -- --input "server/data/pipeline-gold/pipeline_gold_master.csv" --apply
pnpm pipeline:relations:dry-run -- --tenant-name "Default Tenant"
pnpm pipeline:relations:sync -- --tenant-name "Default Tenant" --apply
```

### 4.1 导入器行为

- `dry-run`：只计算将新增/更新的 `Company`、`Drug`，不写库。
- `--apply`：执行实际 upsert。
- 主键策略：
  - 优先 `NPUID`（仅保留 `DR\d+` 合法值）。
  - 非法/缺失 NPUID 退化为 `drug_name + primary_company`。
- 合并策略：
  - `aliases/targets/indications` 全量并集去重。
  - `externalIds` 保留历史并合并本次结构化字段。

### 4.2 已完成实跑（Default Tenant）

- 首次 apply：
  - `company created=1061`，`drug created=4279`
- 二次清洗 apply（NPUID 合法性过滤后）：
  - `company created=24`，`drug created=188`，`drug updated=610`
- 最终库内核验：
  - `Company=1088`
  - `Drug=4471`
  - 合法 NPUID 药物数 `3658`
  - 非法 NPUID `0`
- 关系层同步（TemporalRelation）：
  - `owns_pipeline=4471`
  - `treats=12740`
  - `targets=6573`
  - 当前关系总数 `23784`

## 5. 字段映射规则（关键）

- 阶段标准化（`phase_norm`）：
  - `临床前 / 申报临床` -> `PRECLINICAL`
  - `I期临床` -> `PHASE_I`
  - `I/II期临床` -> `PHASE_II`
  - `II期临床` -> `PHASE_II`
  - `II/III期临床` -> `PHASE_III`
  - `III期临床` -> `PHASE_III`
  - `申请上市` -> `NDA_BLA`
  - `批准上市` -> `APPROVED`
  - 其他 -> `UNKNOWN`（不阻断，进入待审）

- 多值拆分：
  - `研发机构 / 靶点 / 疾病 / 疾病领域 / 药品异名` 按 `;`、换行、中文分号统一拆分后去重。

## 6. 风险与门禁

- 风险 1：聚合数据冒充 trial 明细。
  - 处理：禁止直接写 `ClinicalTrial` 事实表；只生成候选任务。

- 风险 2：金额/专利/临床最优评价稀疏且噪声高。
  - 处理：列为 `tier2`，仅作提示，不进入披露模式主证据。

- 风险 3：公司简称歧义。
  - 处理：必须经过你现有的 `alias_whitelist + conflict_aliases + 低置信人工复核` 流水线。

## 7. 下一步（建议按顺序）

1. 接入图谱关系落库（`TemporalRelation`）：

- `company -> drug (owns_pipeline)`
- `drug -> indication (treats)`
- `drug -> target (targets)`

2. 增量导入化（日级）：

- 文件变化检测 -> 标准化 -> dry-run 报告 -> apply -> 产出 import report。

3. 估值侧联动：

- 用 `disease + phase + status` 自动触发参数缺口任务（而不是直接填最终值）。
