# 文档体系总览

更新时间：2026-03-03

## 目标

本目录是项目的唯一正式文档体系，用于解决“文档重复、版本混乱、架构描述与代码脱节”的问题。

## 结构

- `01-Product/`：产品范围、模块定义、验收边界、PRD
- `02-Architecture/`：现状架构基线、目标架构演进、重构蓝图
- `03-Engineering/`：工程规范、API 边界、计划与执行指引、数据接入
- `04-Governance/`：版本管理、分支策略、发布流程、文档命名规范
- `05-Assessments/`：阶段性评估报告（按日期分组）
- `06-Resources/`：模板与示例数据（仅供参考）
- `archive/`：历史归档（不作为当前实施依据）
- `AGENTS.md`：仓库协作规则

## 推荐阅读顺序

1. `01-Product/PRODUCT_SCOPE_AND_MODULE_MAP.md`
2. `01-Product/PRODUCT_REQUIREMENTS_PRD_v2.0_2026-03-01.md`
3. `02-Architecture/SYSTEM_ARCHITECTURE_BASELINE.md`
4. `02-Architecture/TARGET_ARCHITECTURE_EVOLUTION.md`
5. `02-Architecture/Reconstruction/RECONSTRUCTION_FULL_PACKAGE_v1.0.md`
6. `03-Engineering/ENGINEERING_BASELINE_AND_STANDARDS.md`
7. `03-Engineering/API_BOUNDARY_AND_SERVICE_OWNERSHIP.md`
8. `05-Assessments/2026-02/ARCHITECTURE_FUNCTION_COMPLETENESS_REVIEW_2026-02-23.md`
9. `04-Governance/RELEASE_PROCESS.md`

## 关键索引

- 评估报告索引：`05-Assessments/README.md`
- 模板与示例数据索引：`06-Resources/README.md`
- 文档负责人矩阵：`OWNERSHIP_MATRIX.md`
- 文档命名规范：`04-Governance/DOCUMENT_NAMING_CONVENTION.md`

## 文档命名与归档规则

- 评估类文档统一放入 `05-Assessments/YYYY-MM/`。
- 计划/方案/开发指引类文档统一放入 `03-Engineering/` 下对应子目录。
- 产品与架构方向性文件必须在 `01-Product/` 与 `02-Architecture/`。
- `06-Resources/` 仅存放模板与示例数据，不作为事实依据。
- 历史与废弃文件进入 `archive/`，不再作为当前实现依据。

## 变更要求

- 任何影响行为的改动（接口、流程、数据模型、鉴权、任务编排）必须同步更新相关文档。
- 文档发布与代码发布同批次进入 `CHANGELOG.md`。

## 文档维护命令

- `pnpm docs:sync`：自动更新索引（评估报告、资源目录）。
- `pnpm docs:check`：检测断链、重复内容与命名违规。
