# 文档体系总览

更新时间：2026-02-24

## 目标

本目录用于解决当前仓库“文档重复、版本混乱、架构描述与代码脱节”的问题。`docs/` 现在是唯一正式文档体系。

## 结构

- `01-Product/`：产品范围、模块定义、验收边界
- `02-Architecture/`：现状架构基线与目标演进
- `03-Engineering/`：工程规范、API 边界、质量门禁
- `04-Governance/`：版本管理、分支策略、发布流程
- `05-Assessments/`：阶段性深度评估报告
- `archive/`：历史文档归档（不再作为当前版本依据）

## 阅读顺序

1. `05-Assessments/ARCHITECTURE_FUNCTION_COMPLETENESS_REVIEW_2026-02-23.md`
2. `05-Assessments/DEVELOPMENT_STATUS_DEEP_REVIEW_2026-02-23.md`
3. `05-Assessments/REPO_NOISE_REDUCTION_ROUND2_2026-02-23.md`
4. `05-Assessments/DECISION_EXECUTION_2026-02-24.md`
5. `03-Engineering/PRISMA_SOURCE_OF_TRUTH_RULES.md`
6. `02-Architecture/SYSTEM_ARCHITECTURE_BASELINE.md`
7. `01-Product/PRODUCT_SCOPE_AND_MODULE_MAP.md`
8. `03-Engineering/ENGINEERING_BASELINE_AND_STANDARDS.md`
9. `03-Engineering/KNOWN_BUILD_ISSUES_BASELINE_2026-02-23.md`
10. `04-Governance/VERSIONING.md`
11. `04-Governance/RELEASE_PROCESS.md`
12. `04-Governance/CHANGE_CONTROL_CHECKLIST.md`

## 文档更新要求

- 任何影响行为的改动（接口、流程、数据模型、鉴权、任务编排）必须同步更新相关文档。
- 文档发布与代码发布同批次进入 `CHANGELOG.md`。
- 归档文档仅用于追溯，不作为当前实施依据。
