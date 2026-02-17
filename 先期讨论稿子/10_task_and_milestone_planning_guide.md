
'"'
# 敏捷开发启动与里程碑规划指南 (v1.0)

**文档目标**: 本指南旨在将宏观的`04_final_implementation_plan.md`文档，转化为可执行的、敏捷的开发任务。它为项目经理、产品负责人和开发团队提供了一个清晰的框架，用于创建任务看板、规划MVP（最小可行产品）的范围，以及定义第一个Sprint的冲刺目标。

**核心工具**: 
- **项目管理**: Jira, Trello, Asana, or GitHub Projects
- **方法论**: Scrum / Kanban

---

## 第一步：建立任务看板 (Task Board)

无论您选择哪个工具，一个基础的任务看板都应至少包含以下几个状态列：

1.  **Backlog (待办事项)**: 这是所有未经规划的任务池。我们即将从实施细则中拆解出的所有任务，都将首先放入这里。
2.  **To Do (计划执行)**: 这是当前Sprint（或本周）计划要完成的任务。
3.  **In Progress (正在进行)**: 开发者正在处理的任务。
4.  **In Review (代码审查)**: 任务已完成开发，正在等待另一位团队成员进行Code Review。
5.  **Done (已完成)**: 任务已通过审查并合并到主分支。

---

## 第二步：将实施细则拆解为用户故事/任务

现在，我们将`04_final_implementation_plan.md`中的每一条实施细则，转化为看板上的一个个“卡片”。每个卡片都应该是一个具体、可交付的工作单元。

**拆解原则**: 一个任务的大小，应在1-3天内可以完成。如果一个任务过大，就需要进一步拆分。

### **模块一：数据采集引擎 (Epics: `Data-Engine`)**

- **User Story 1**: 作为开发者，我需要一个脚本来解析Excel财务模型，以便快速生成初始数据需求JSON。
    - **Tasks**:
        - `[Task-BE-01]` 安装`openpyxl`并编写`scripts/parse_excel.py`。
        - `[Task-BE-02]` 定义输出的`initial_data_requirements.json`的格式。

- **User Story 2**: 作为开发者，我需要用Pydantic定义核心数据模型，以确保数据的类型安全和一致性。
    - **Tasks**:
        - `[Task-BE-03]` 创建`core/schemas/datasource.py`并定义`DataSource`模型。
        - `[Task-BE-04]` 创建`core/schemas/drug.py`和`disease.py`的基础模型。

- **User Story 3**: 作为开发者，我需要搭建Celery+Redis环境，以便能够异步执行后台任务。
    - **Tasks**:
        - `[Task-BE-05]` 在Docker Compose中配置Celery worker和Redis服务。
        - `[Task-BE-06]` 创建`app/celery_worker.py`并成功初始化Celery应用。
        - `[Task-BE-07]` 编写一个简单的“hello world”测试任务并成功从API触发。

- **User Story 4**: 作为开发者，我需要实现数据获取的编排逻辑，以便按优先级从不同数据源获取数据。
    - **Tasks**:
        - `[Task-BE-08]` 创建`core/orchestrator.py`并实现简化的同步阻塞调用逻辑。
        - `[Task-BE-09]` 为知识库、LLM、Web搜索分别创建桩任务(stub task)。

- **User Story 5**: 作为开发者，我需要实现一个LLM适配器层，以便处理来自不同大模型的异构数据。
    - **Tasks**:
        - `[Task-BE-10]` 定义`LLMResponse` Pydantic模型。
        - `[Task-BE-11]` 创建`core/adapters/`目录并编写一个`adapt_openai.py`的桩函数。

### **模块二：财务建模与估值引擎 (Epics: `Valuation-Engine`)**

- **User Story 6**: 作为分析师，我需要一个基础的DCF计算引擎，以便完成核心的估值计算。
    - **Tasks**:
        - `[Task-BE-12]` 实现“第一性原理”收入预测的核心公式。
        - `[Task-BE-13]` 实现基于销售额百分比的成本预测模型。
        - `[Task-BE-14]` 实现WACC计算器（允许用户直接输入）。
        - `[Task-BE-15]` 将上述模块组合成一个完整的rNPV计算函数。

### **模块三：报告生成与用户交互 (Epics: `Reporting`)**

- **User Story 7**: 作为用户，我需要一个API端点来获取“项目快照”的所有数据，以便在前端展示。
    - **Tasks**:
        - `[Task-API-01]` 根据`openapi.yaml`定义，创建`/report/{reportId}/snapshot`的API路由。
        - `[Task-BE-16]` 编写服务层逻辑，调用估值引擎并获取计算结果。
        - `[Task-BE-17]` (MVP简化) 使用Matplotlib为5个图表分别生成静态图片并保存。
        - `[Task-BE-18]` 组织API的JSON返回体，包含所有核心指标和图表URL。

- **User Story 8**: 作为用户，我需要在前端页面上看到“项目快照”的完整视觉呈现。
    - **Tasks**:
        - `[Task-FE-01]` 根据`openapi.yaml`生成前端API客户端代码。
        - `[Task-FE-02]` 创建React组件`ProjectSnapshot.tsx`。
        - `[Task-FE-03]` 在组件中调用API获取数据。
        - `[Task-FE-04]` 按照`one_pager_design_memo.md`的设计稿，使用获取到的数据和图片URL，渲染五个核心组件的UI。

- **User Story 9**: 作为用户，我需要一个简单的“假设输入区”，以便修改核心参数并重新计算估值。
    - **Tasks**:
        - `[Task-FE-05]` 在前端创建一个包含10个核心输入字段的表单。
        - `[Task-API-02]` 创建一个`POST /api/v1/recalculate`的API端点。
        - `[Task-BE-19]` 实现该端点的逻辑，接收新参数，重新运行估值计算，并返回更新后的报告ID或快照数据。

---

## 第三步：定义MVP范围与第一个Sprint目标

**MVP（最小可行产品）的核心目标**: **实现一个端到端的、单次成功的估值流程。**

这意味着用户可以：
1.  访问一个Web页面。
2.  看到一个基于默认参数计算出的、完整的“项目快照”报告。
3.  在一个简单的表单中修改几个核心参数。
4.  点击按钮，看到“项目快照”中的数值和图表得到更新。

**基于此目标，我们可以定义出Sprint 1 (为期2周) 的冲刺目标：**

**Sprint 1 Goal**: **完成“项目快照”的静态展示。**

**Sprint 1 Backlog (从上面的任务列表中选取):**

- `[Task-BE-01]` & `[Task-BE-02]` (解析Excel)
- `[Task-BE-03]` & `[Task-BE-04]` (Pydantic模型)
- `[Task-BE-05]` to `[Task-BE-07]` (Celery环境搭建)
- `[Task-BE-12]` to `[Task-BE-15]` (核心估值引擎)
- `[Task-API-01]` (`/snapshot` API端点)
- `[Task-BE-16]` & `[Task-BE-17]` (快照数据服务与图片生成)
- `[Task-FE-01]` to `[Task-FE-04]` (前端快照页面静态展示)

**Sprint 2 及之后的目标将是**: 实现用户交互（重新计算）、数据源的真实对接、PDF导出等。

---

**结论**: 本指南提供了一个从宏伟蓝图到具体开发任务的清晰转化路径。通过建立任务看板、定义MVP范围和规划第一个Sprint，我们将确保开发团队从第一天起就拥有明确的目标和高度的执行力，从而稳步、高效地将项目愿景变为现实。
'"'
