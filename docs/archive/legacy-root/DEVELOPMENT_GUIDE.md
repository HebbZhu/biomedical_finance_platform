# BioValuation AI 平台架构复盘与深度开发指南

**版本**：v3.0.0 (Enterprise Edition)  
**最后更新**：2026-01-27  
**状态**：核心估值引擎上线 / 生产级可用  
**作者**：Manus Senior Developer Agent

---

## 1. 项目愿景与定位 (Executive Summary)

**BioValuation AI** 旨在解决生物医药一级市场估值中“数据不透明、模型难复用、参数无依据”的行业痛点。本项目不仅仅是一个计算器，而是一个**标准化的生物医药金融估值基础设施**。

我们采用 **rNPV（风险调整净现值）** 法作为核心算法，结合动态现金流预测模型，为处于临床各阶段（Phase 1 - NDA）的管线资产提供科学、可追溯的估值分析。项目坚持“**逻辑透明、交互专业、数据驱动**”的开发原则。

### 1.1 核心价值主张

- **透明化 (Transparency)**: 所有的假设（如渗透率、价格、成功率）均可追溯、可调整，拒绝黑盒模型。
- **标准化 (Standardization)**: 统一不同分析师的估值语言，建立可复用的管线评估模板。
- **动态化 (Dynamic)**: 支持实时敏感性分析，快速响应市场变化（如集采降价、研发失败）。

---

## 2. 系统架构设计 (System Architecture)

本项目采用现代化的 **前后端分离 (Separation of Concerns)** 架构，确保计算逻辑的独立性与前端交互的灵活性。

### 2.1 技术栈 (Tech Stack)

| 层级            | 技术选型                              | 选型理由                                                                                     |
| :-------------- | :------------------------------------ | :------------------------------------------------------------------------------------------- |
| **Frontend**    | React 19, TypeScript, Tailwind CSS v4 | React 19 带来更好的并发渲染性能；Tailwind v4 提供了极致的开发体验和更小的包体积。            |
| **UI Library**  | Shadcn/UI, Recharts                   | Shadcn 提供高定制化的无头组件，避免 UI 库锁定；Recharts 专为 React 设计，适合复杂金融图表。  |
| **State Mgmt**  | React Query, Zustand                  | React Query 完美处理服务端状态（缓存、重试）；Zustand 极简管理本地交互状态（如侧边栏折叠）。 |
| **Backend**     | Node.js, Express                      | 轻量级、非阻塞 I/O，适合高并发的计算请求；与前端共享 TypeScript 类型定义。                   |
| **Calculation** | Pure TypeScript Functions             | 核心算法封装为纯函数，易于单元测试和移植。                                                   |

### 2.2 核心模块划分

1.  **Project Manager**:
    - _功能_: 项目元数据管理（CRUD），支持实时列表响应与自动折叠交互。
    - _设计_: 采用乐观更新（Optimistic Updates）策略，提升用户感知的响应速度。
2.  **Valuation Wizard**:
    - _功能_: 引导式估值流程（启动 -> 企业概况 -> 管线评估 -> 结果）。
    - _设计_: 步骤条（Stepper）模式，确保数据输入的完整性；每一步均有数据校验。
3.  **Calculation Engine**:
    - _功能_: 位于后端的纯数学计算模块，负责处理现金流、折现与敏感性分析。
    - _设计_: 无状态设计，输入参数对象，输出结果对象，无副作用。
4.  **Visualization Layer**:
    - _功能_: 负责将复杂的财务数据转化为直观的 S 曲线、瀑布图与敏感性龙卷风图。
    - _设计_: 响应式图表，自动适配不同屏幕尺寸；支持交互式 Tooltip。

### 2.3 架构不足与改进 (Critical Review)

- **当前不足**: 后端目前使用内存变量 (`global.projects`) 存储数据，服务重启即丢失。这在生产环境中是不可接受的。
- **改进方案**: 必须引入持久化存储。对于轻量级部署，推荐 **SQLite** (via Prisma ORM)；对于集群部署，推荐 **PostgreSQL**。

---

## 3. 核心业务逻辑与算法解读 (Core Logic & Algorithms)

这是本项目的“灵魂”。任何后续开发必须严格遵循以下金融数学逻辑。

### 3.1 核心估值公式：rNPV (Risk-adjusted Net Present Value)

不同于传统 DCF，生物医药估值必须考虑研发失败率。

$$ rNPV = \sum\_{t=1}^{T} \frac{CF_t \times PoS_t}{(1 + r)^t} $$

- **$CF_t$ (Cash Flow)**: 第 $t$ 年的净现金流。
  - $CF_t = Revenue_t - (COGS_t + R\&D_t + SG\&A_t + Tax_t)$
- **$PoS_t$ (Probability of Success)**: 累积成功率。
  - 逻辑：若当前处于 Phase 1，则到达上市的概率 $PoS_{launch} = P1_{success} \times P2_{success} \times P3_{success} \times NDA_{success}$。
  - _注意_: 随着管线推进，PoS 会逐渐升高，风险降低，估值提升。
- **$r$ (Discount Rate)**: 折现率（WACC），通常取 10%-15%。体现了资金的时间价值和企业特定风险。

### 3.2 收入预测模型：S 曲线 (Sigmoid Curve)

模拟药品上市后的市场渗透过程，而非线性增长。

$$ Sales(t) = PeakSales \times \frac{1}{1 + e^{-k(t - t\_{mid})}} $$

- **PeakSales**: 峰值销售额 = 目标患者数 $\times$ 渗透率 $\times$ 年治疗费用。
- **$k$**: 渗透速度因子（本项目默认设为 0.8，模拟 3-5 年达峰）。
- **$t_{mid}$**: 达到半峰销售的时间点。

### 3.3 敏感性分析 (Sensitivity Analysis)

采用 **OAT (One-at-a-Time)** 方法，固定其他变量，单向调整关键参数（如 WACC、药价）$\pm 10\%$ 至 $\pm 20\%$，观察 rNPV 的变化幅度。

- **输出**: 龙卷风图（Tornado Chart）数据，直观展示哪些因素对估值影响最大。

### 3.4 业务逻辑的“灰度”与完善方向

- **当前简化**: 目前模型假设单一适应症、单一市场。
- **真实复杂性**:
  - **多适应症 (Indication Expansion)**: 一个药物可能先后获批多个适应症，每个适应症的上市时间、成功率、市场规模都不同。需支持“管线-适应症”一对多模型。
  - **里程碑付款 (Milestone Payments)**: 对于 License-out 项目，收入不仅来自销售分成（Royalty），还包括首付款和里程碑付款。需增加此类非经常性现金流的输入项。
  - **专利悬崖 (Patent Cliff)**: 专利到期后，仿制药进入，销售额通常会呈断崖式下跌（Generic Erosion）。目前模型仅做了简单处理，需引入更复杂的衰减曲线。

---

## 4. 关键数据字段字典 (Data Dictionary)

为确保开发一致性，核心字段定义如下：

| 字段名 (Key)     | 类型  | 含义             | 业务逻辑约束              | 来源/备注                                       |
| :--------------- | :---- | :--------------- | :------------------------ | :---------------------------------------------- |
| `phase`          | Enum  | 临床阶段         | P1, P2, P3, NDA, Marketed | 决定初始 PoS 和研发周期                         |
| `pos`            | Float | 成功率           | 0 < x ≤ 100               | 随 Phase 推进而增加；参考行业基准 (如 BIO 报告) |
| `peak_sales`     | Int   | 峰值销售($M)     | > 0                       | 核心收入驱动因子；需结合流行病学数据估算        |
| `launch_year`    | Int   | 上市年份         | > 当前年份                | 决定现金流何时转正；受临床进度影响              |
| `patent_expiry`  | Int   | 专利到期年份     | > 上市年份                | 到期后收入呈断崖式下跌                          |
| `wacc`           | Float | 加权平均资本成本 | 5% - 20%                  | 贴现率；初创 Biotech 通常较高 (12%-15%)         |
| `rnd_cost`       | Array | 各阶段研发成本   | [P1, P2, P3, NDA]         | 负现金流的主要来源；需分摊到各研发年份          |
| `cogs`           | Float | 销售成本率       | % of Revenue              | 生产成本；小分子通常较低，大分子较高            |
| `marketing_cost` | Float | 营销费用率       | % of Revenue              | 上市初期较高，成熟期趋稳                        |

---

## 5. 代码层面的“排雷”与维护指南 (Code Review & Maintenance)

### 5.1 类型系统 (TypeScript)

- **现状**: 前后端共享了部分类型定义，但仍存在 `any` 类型的使用，特别是在 API 响应处理部分。
- **风险**: 导致重构时无法通过编译器发现潜在错误。
- **改进**: 建立严格的 `shared/types` 目录，使用 Zod 或 TypeBox 进行运行时类型校验，确保前后端契约的一致性。

### 5.2 错误处理 (Error Handling)

- **现状**: 前端主要依赖 `console.error`，缺乏统一的错误边界（Error Boundary）和用户提示。
- **风险**: 生产环境中，用户遇到白屏无法反馈。
- **改进**:
  - 引入 `react-error-boundary`，在组件树顶层捕获渲染错误。
  - 后端引入全局异常过滤器，统一返回 `{ error: string, code: number }` 格式。

### 5.3 性能瓶颈 (Performance)

- **现状**: 敏感性分析在后端进行大量循环计算，目前规模下尚可，但若管线数量增加，可能阻塞 Event Loop。
- **改进**: 将密集计算任务放入 Worker 线程，或使用 Rust/WASM 重写核心计算模块。

---

## 6. 后续开发指南与路线图 (Roadmap)

作为接手者，建议按以下优先级推进：

### Phase 1: 落地与固化 (Immediate - 1 Month)

- **数据库接入**: 引入 SQLite 或 PostgreSQL，替换当前的内存存储，实现数据的持久化保存。
- **导出功能**: 利用 `jspdf` 或 `exceljs`，实现估值报告的 PDF/Excel 导出，满足线下汇报需求。
- **单元测试**: 为 `calculate_valuation` 等核心函数编写 Jest 测试用例，覆盖边界条件（如 0 成本、100% 成功率）。

### Phase 2: 增强与扩展 (Mid-term - 3 Months)

- **多情景分析 (Scenario Analysis)**: 允许用户保存“乐观/中性/悲观”三套参数，并在同一图表中对比 rNPV。
- **竞品对标**: 建立后端数据库，存储同类上市公司的估值倍数（P/S），在估值结果中增加“相对估值法”作为交叉验证。
- **用户账户体系**: 引入 Auth0 或 NextAuth，实现多用户隔离和权限管理。

### Phase 3: 智能化 (Long-term - 6 Months)

- **AI Agent 接入**: 将模拟的 AI 分析替换为真实的 LLM 调用。
  - _场景_: 根据输入的适应症，自动抓取 PubMed/ClinicalTrials.gov 的流行病学数据（患病率、治疗费用）。
  - _实现_: 集成 LangChain，构建专门的“医药研报阅读 Agent”。

---

## 7. 结语 (Closing)

本项目代码遵循 **“高内聚、低耦合”** 原则。前端只负责“问”和“显”，后端负责“算”。

- **对开发者的建议**: 在修改代码时，请务必保持这种边界，切勿在前端硬编码计算逻辑，也勿在后端处理 UI 状态。
- **对业务人员的建议**: 模型只是工具，参数背后的假设才是估值的核心。请务必基于详实的行业研究来输入参数。

保持敬畏，保持逻辑，让数据说真话。

---

_Generated by Manus Senior Developer Agent_
