# 产品范围与模块映射

更新时间：2026-02-23

## 核心业务目标

平台聚焦生物医药投研流程中“数据整合 -> 知识沉淀 -> 估值分析 -> 决策输出”的闭环。

## 当前模块与代码映射

| 模块               | 前端页面/入口                                                         | 后端能力                                                             | 完整度 |
| ------------------ | --------------------------------------------------------------------- | -------------------------------------------------------------------- | ------ |
| 估值工作流         | `ProjectMonitor`, `NewValuation`, `ValuationResult`, `PipelineDetail` | `valuationQueue`, `analysisQueue`, reference params, 文档证据引用    | 高     |
| 文档与知识管理     | `DocumentsPage`, `KnowledgePage`                                      | `Document`, `DocumentSnippet`, `KnowledgeItem`, `knowledgeAssistant` | 中高   |
| 公司/文章/图谱分析 | `CompaniesPage`, `ArticlesPage`, `KnowledgeGraphDashboard`            | `companies/articles/knowledge-graph` 路由与分析服务                  | 中     |
| Agent 任务管理     | `AgentsPage`, `AgentTasksPage`                                        | `agents` 路由、任务状态管理                                          | 中     |
| 平台治理与可观测   | `Settings`, `Analytics`                                               | 鉴权、日志、metrics、审计字段                                        | 中     |

## 功能完整性结论

- 已具备 MVP 到可用产品之间的关键骨架。
- 功能“广度”明显高于“深度”：覆盖了多数业务域，但多个模块仍处于 Beta 完整度。
- 优先级应从“继续横向铺模块”切换到“纵向打磨已上线关键链路”。

## 未来两个版本建议

1. `v1.1.x`（稳定化版本）

- 聚焦估值全链路与知识证据链一致性。
- 补强异常处理、鉴权一致性、参数可追溯。
- 完成关键流程回归测试覆盖。

2. `v1.2.x`（平台化版本）

- 将高耦合领域模块拆分为独立服务边界。
- 建立统一 API 契约版本化。
- 引入更严格的数据治理与质量评分机制。
