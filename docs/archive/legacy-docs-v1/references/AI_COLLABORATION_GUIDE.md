# Trae对话最佳实践指南

## 1. 核心理念：像与真人工程师沟通一样

与Trae中的AI助手对话时，不要把它当成一个简单的搜索引擎或代码补全工具。把它想象成一个**初级但非常聪明的工程师**，他拥有强大的学习能力和编码能力，但**完全不了解你们项目的背景**。你的核心任务就是**清晰地告诉他上下文**。

## 2. “三段式”提示词结构

为了最高效地沟通，建议您的每一个请求都遵循这个结构：

**目标 (Goal)**: 清晰、无歧义地说明你想要做什么。
**约束 (Constraints)**: 明确告知AI必须遵守的规则、架构或设计。这是最关键的一步，通过`@`引用`docs/`中的文档来完成。
**上下文 (Context)**: 提供AI需要直接操作的代码片段或文件。

---

## 3. 任务场景模板

### 场景一：新增功能

**示例**: 为`valuation-svc`新增一个API，用于计算某个药物的市场潜力。

> **[Goal]**
> 我需要在`valuation-svc`中新增一个API，路径为`/api/v1/market-potential`，它接收一个药物名称，返回其市场潜力的估算结果。
>
> **[Constraints]**
>
> - 你的实现必须严格遵守我们的统一架构设计 `@docs/design-docs/DD-001-UNIFIED-ARCHITECTURE.md`
> - API的设计必须符合规范 `@project_docs/04_ENGINEERING/01_API_DESIGN_SPECIFICATION.md`
> - 市场潜力的计算逻辑，请参考产品规格说明 `@docs/product-specs/PS-001-PLATFORM-OVERVIEW.md` 中关于估值模型的部分。
>
> **[Context]**
> 这是`valuation-svc`当前的目录结构和主要代码文件，请在此基础上进行修改：
> `@services/valuation-svc/main.py`
> `@services/valuation-svc/controllers/project_controller.py`

### 场景二：修复Bug

**示例**: 用户反馈在进行敏感性分析时，如果输入负值，系统会崩溃。

> **[Goal]**
> 修复`valuation-svc`中敏感性分析接口的一个Bug。当用户输入的波动率为负数时，接口应该返回一个400 Bad Request错误，而不是直接崩溃。
>
> **[Constraints]**
>
> - 错误处理和返回格式必须遵循API设计规范 `@project_docs/04_ENGINEERING/01_API_DESIGN_SPECIFICATION.md` 中关于错误处理的章节。
> - 请为这个边界情况补充单元测试。
>
> **[Context]**
> Bug出现在这个文件的这个函数中：
> `@services/valuation-svc/engines/valuation_engine.py` (特别是 `calculate_sensitivity` 函数)

### 场景三：重构代码

**示例**: `knowledge-api`中的`search_controller`代码太臃肿了，需要重构。

> **[Goal]**
> 我需要重构`knowledge-api`中的`search_controller.py`文件。目前的逻辑太复杂，请你将其中的查询构建逻辑、数据格式化逻辑、以及与Elasticsearch的交互逻辑，分别拆分到不同的帮助函数或类中，以提高代码的可读性和可维护性。
>
> **[Constraints]**
>
> - 重构不能改变任何现有的API行为和返回格式。
> - 你的重构风格需要遵循`docs/design-docs/CORE_BELIEFS.md`中关于代码简洁性和可读性的原则。
>
> **[Context]**
> 这是需要重构的文件：
> `@services/knowledge-api/controllers/search_controller.py`

### 场景四：更新文档

**示例**: 我们决定在`knowledge-engine`中引入一个新的解析模块，需要更新架构图。

> **[Goal]**
> 我需要在`docs/design-docs/DD-001-UNIFIED-ARCHITECTURE.md`的容器图中，`knowledge-engine`内部，增加一个新的服务`video-parser`，它负责解析视频内容。
>
> **[Constraints]**
>
> - 请直接修改这份文档中的Mermaid图代码。
>
> **[Context]**
> `@docs/design-docs/DD-001-UNIFIED-ARCHITECTURE.md`

---

## 4. 总结

- **永远不要假设AI知道背景**。把`docs/`目录当作你们团队共享的“大脑”，通过`@`语法把这个“大脑”里的知识喂给AI。
- **指令越清晰，结果越好**。花一点时间写清楚你的“三段式”提示词，远比你花大量时间去修复AI错误理解后生成的代码要高效得多。
