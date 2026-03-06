# 文档命名规范

更新时间：2026-03-03

## 目标

统一文档命名规范，避免中英混用、版本号格式不一致、日期不统一导致的检索与维护成本上升。

## 命名规则

### 1. 文件名语言

- 除 `06-Resources/example-data/` 与 `archive/` 外，所有文档文件名必须使用英文与 ASCII 字符。
- 禁止空格，使用下划线 `_` 分隔。

### 2. 结构格式

- 推荐格式：`CATEGORY_DESCRIPTION[_vX.Y[.Z]][_YYYY-MM-DD].md`
- 版本号统一使用小写 `v`，与语义版本一致。
- 日期格式统一为 `YYYY-MM-DD`，放在文件名末尾。

### 3. 适用范围

- 评估类文档必须包含日期：`05-Assessments/YYYY-MM/*_YYYY-MM-DD.md`
- 方案/计划/执行类文档建议包含版本或日期。
- 产品与架构方向性文档至少包含版本或日期之一。

## 示例

- `PRODUCT_REQUIREMENTS_PRD_v2.0_2026-03-01.md`
- `RECONSTRUCTION_FULL_PACKAGE_v1.0.md`
- `DEVELOPMENT_LOG_v2.1.0_2026-02-28.md`
- `TIER1_DATA_SOURCE_INTEGRATION_PLAN_v1.0.md`

## 允许的例外

- `README.md`、`AGENTS.md` 等约定文件名。
- `06-Resources/example-data/` 保留原始数据文件名。
- `archive/` 中允许历史命名方式，但不得新增。
