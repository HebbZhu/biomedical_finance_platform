# 实体金标文件体检报告（2026-02-24）

文件：`d:\HuaweiMoveData\Users\朱学清\Desktop\entity_gold_standard_filled_new.csv`

## 1. 总体结论

方向是对的（已经有实体、别名、来源分级），但当前文件还不能直接作为稳定金标输入，主要问题是：

1. CSV 结构损坏（多行拼接、字段错位）。
2. 字段体系不足（缺少主键/语言/别名类型/外部锚点/审核状态）。
3. 实体覆盖不完整（缺少若干冻结类）。

## 2. 结构质量检查

- 总行数（含表头）：86
- 数据行中字段数量分布：
  - 7 列（正确）：31 行
  - 其余（错误）：54 行
  - 空白行（1 列）：20 行

核心问题示例：

- 一行中拼接了多个记录（如 `...常用简称company_junshi,company,...`）
- 记录分隔符混乱（部分行 `canonical_name` 与 `alias` 未正确分列）
- `notes` 中逗号未统一转义，造成列偏移

## 3. 语义质量检查（在“当前可解析结果”下）

- 解析后行数：65
- 当前列：`entity_id, entity_type, canonical_name, alias, source_url, source_tier, notes`
- `source_tier` 非法或错位：22 行
- `entity_type` 实际出现：
  - `company, alias, drug, target, indication, regulatory_event, person, institution, clinical_trial, transaction, paper`

相对冻结 15 类，缺失：

- `molecule, patent, platform_technology, time, geography`

## 4. 与目标模板差距

当前文件缺少关键字段：

- `canonical_id`
- `alias_type`
- `language`
- `region`
- `external_key_type/external_key_value`
- `review_status/reviewer`
- `updated_at`

并且 `entity_type=alias` 的表达方式不利于统一评估，建议改为：

- 仍用真实实体类型（如 `company` / `drug`）
- 用 `alias_type` 区分简称/英文名/历史名等

## 5. 修复优先级

## P0（必须先修）

1. 重新导出为标准 CSV（UTF-8，1 行 1 记录，7 列一致或直接按新模板导出）。
2. 所有 `notes` 中包含英文逗号时，必须使用引号包裹。
3. 清除空白行与拼接行。

## P1（本周建议）

1. 按模板补齐主键与锚点字段（`canonical_id + external_key_*`）。
2. 补齐缺失的 5 个实体类型样本。
3. 补 `review_status`，把可自动通过样本和待审样本分开。

## P2（下周）

1. 每类至少 100 条（优先 company/drug/indication/clinical_trial/transaction）。
2. 接入自动校验脚本（字段完整性 + 冲突检测 + 来源合规）。
