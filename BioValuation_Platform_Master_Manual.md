# BioValuation AI 平台全景开发手册与深度演进白皮书

**版本**：v2.0 (Professional Edition)  
**作者**：Manus Senior Developer Agent  
**最后更新**：2026-01-27  
**适用对象**：全栈工程师、系统架构师、生物医药金融分析师

---

## 📖 目录

1.  [前言：项目定位与技术愿景](#1-前言项目定位与技术愿景)
2.  [第一章：系统架构全景](#2-第一章系统架构全景)
3.  [第二章：核心业务逻辑与算法模型](#3-第二章核心业务逻辑与算法模型)
4.  [第三章：技术债分析与修复策略](#4-第三章技术债分析与修复策略)
5.  [第四章：复杂交易结构的模型重构方案](#5-第四章复杂交易结构的模型重构方案)
6.  [第五章：开发环境配置与部署指南](#6-第五章开发环境配置与部署指南)
7.  [第六章：生产级安全与可观测性规范](#7-第六章生产级安全与可观测性规范)

---

## 1. 前言：项目定位与技术愿景

**BioValuation AI** 旨在构建一个标准化的生物医药一级市场估值基础设施。项目核心目标是解决传统 Excel 估值模型中存在的逻辑黑盒、参数不可追溯及版本管理混乱等问题。

本平台采用 **rNPV (Risk-adjusted Net Present Value)** 作为核心估值算法，结合 **S-Curve** 市场渗透模型，为处于临床各阶段（Phase 1 - NDA）的管线资产提供可量化、可复现的估值分析。系统设计遵循 **API First** 和 **无状态计算 (Stateless Computation)** 原则，确保高并发下的水平扩展能力。

---

## 2. 第一章：系统架构全景

### 2.1 逻辑架构视图

系统采用经典的前后端分离架构，通过 RESTful API 进行通信。

*   **Presentation Layer (Client)**:
    *   **Framework**: React 19 + Vite
    *   **State Management**: React Context + Hooks
    *   **UI Library**: Tailwind CSS v4 + Shadcn/UI
    *   **Visualization**: Recharts (用于现金流与敏感性分析图表)

*   **Application Layer (Server)**:
    *   **Runtime**: Node.js v22
    *   **Framework**: Express.js
    *   **Core Engine**: 纯函数式计算模块 (Pure Functional Calculation Modules)
    *   **API Contract**: 基于 TypeScript Interface 的强类型契约

*   **Data Layer (Persistence)**:
    *   **Current State**: In-Memory Storage (Global Variables) —— *[Critical Technical Debt]*
    *   **Target State**: Relational Database (PostgreSQL/SQLite) + ORM (Prisma)

### 2.2 数据流向 (Data Flow)

1.  **Input**: 客户端构建 `Project` 对象，包含 `Pipeline` 数组及 `FinancialAssumptions`。
2.  **Processing**: 服务端接收 POST 请求，路由至 `calculate_valuation` 控制器。
3.  **Calculation**:
    *   调用 `generateCashFlow` 生成 20 年现金流序列。
    *   应用 `applyRiskAdjustment` 进行 PoS (Probability of Success) 加权。
    *   应用 `calculateNPV` 进行 WACC 折现。
4.  **Output**: 返回包含 `rNPV`, `CashFlowSeries`, `SensitivityMatrix` 的完整结果集。

---

## 3. 第二章：核心业务逻辑与算法模型

### 3.1 rNPV 估值模型详解

rNPV 模型是 DCF (Discounted Cash Flow) 在高风险生物科技领域的变体。其核心公式如下：

$$ rNPV = \sum_{t=1}^{T} \frac{CF_t \times PoS_t}{(1 + r)^t} $$

*   **$CF_t$ (Free Cash Flow)**: 第 $t$ 年的自由现金流。
    *   $CF_t = Revenue_t - (COGS + R\&D + SG\&A + Tax)$
    *   研发阶段 $CF_t$ 通常为负值。
*   **$PoS_t$ (Probability of Success)**: 累积成功率。
    *   $PoS_{cumulative} = \prod_{i=current}^{launch} PoS_i$
    *   例如，从 Phase 1 到上市的成功率为 $P1 \times P2 \times P3 \times NDA$。
*   **$r$ (Discount Rate)**: 折现率，通常取 WACC (Weighted Average Cost of Capital)。

### 3.2 市场渗透模型 (S-Curve)

采用 Sigmoid 函数模拟新药上市后的销售增长曲线：

$$ Sales(t) = PeakSales \times \frac{1}{1 + e^{-k(t - t_{mid})}} $$

*   **$PeakSales$**: 峰值销售额 = 目标患者数 $\times$ 渗透率 $\times$ 年治疗费用。
*   **$k$**: 渗透速率系数，决定曲线陡峭程度。
*   **$t_{mid}$**: 达到 50% 峰值销售的时间点。

---

## 4. 第三章：技术债分析与修复策略

当前版本存在三个高优先级的技术债，严重影响系统的生产可用性。

### 🚨 Debt 1: 数据持久化缺失 (Lack of Persistence)
*   **现状**: 使用 `global.projects` 数组进行内存存储。
*   **风险**: 服务重启或崩溃将导致全量用户数据丢失。不支持并发写入一致性。
*   **修复方案**: 引入 SQLite (开发环境) / PostgreSQL (生产环境) + Prisma ORM。

### 🚨 Debt 2: 类型契约断层 (Type Safety Gap)
*   **现状**: 前后端分别定义 TypeScript Interface，缺乏统一的 Source of Truth。
*   **风险**: 接口字段变更时，编译期无法发现不兼容，导致运行时错误。
*   **修复方案**: 建立 Monorepo 结构或 Shared Package，使用 Zod 定义运行时 Schema，并自动推导 TypeScript 类型。

### 🚨 Debt 3: 同步计算阻塞 (Synchronous Blocking)
*   **现状**: 敏感性分析等密集计算在 Node.js 主线程同步执行。
*   **风险**: 大规模计算请求将阻塞 Event Loop，导致服务对所有用户不可用（假死）。
*   **修复方案**: 将计算逻辑剥离至 Worker Threads 或独立微服务，采用异步队列处理计算任务。

---

## 5. 第四章：复杂交易结构的模型重构方案

### 5.1 现有模型局限性
当前模型采用扁平化结构 (`Project -> Pipeline`)，无法支持以下真实场景：
1.  **多适应症 (Multi-Indication)**: 同一资产 (Asset) 在不同适应症下的开发进度、成功率和市场规模完全不同。
2.  **对外授权 (License-out)**: 收入来源并非销售额，而是首付款 (Upfront)、里程碑 (Milestones) 和销售分成 (Royalties)。

### 5.2 重构后的实体关系模型 (ER Model)

建议采用树状结构重构数据模型：

```mermaid
erDiagram
    Project ||--o{ Asset : owns
    Asset ||--o{ Indication : has
    Asset ||--o{ DealStructure : defined_by
    
    Project {
        string id
        float wacc
        float tax_rate
    }
    
    Asset {
        string id
        string name
        string type
    }
    
    Indication {
        string id
        enum phase
        float pos_cumulative
        float peak_sales
    }
    
    DealStructure {
        enum type "Self-Commercialization | License-out"
        float upfront
        json milestones
        float royalty_rate
    }
```

### 5.3 计算逻辑变更
*   **自销模式**: $Value = \sum rNPV(Indication_i)$
*   **授权模式**: $Value = Upfront + \sum (Milestone_j \times PoS_j) + \sum (Sales_i \times Royalty \times PoS_i)$

---

## 6. 第五章：开发环境配置与部署指南

### 6.1 环境依赖
*   **Runtime**: Node.js >= v20.0.0
*   **Package Manager**: pnpm (推荐) 或 npm
*   **Database**: SQLite (默认)

### 6.2 快速启动
```bash
# 1. 克隆仓库
git clone https://github.com/HebbZhu/biomedical_finance_platform.git

# 2. 安装依赖
pnpm install

# 3. 启动开发服务器 (Concurrent Mode)
pnpm run dev
```

### 6.3 部署架构建议
*   **Frontend**: 构建静态资源 (`pnpm build`)，部署至 CDN (如 Vercel, AWS CloudFront)。
*   **Backend**: 容器化部署 (Docker)，运行于 Kubernetes 或 AWS ECS。
*   **CI/CD**: GitHub Actions 自动化构建、测试与部署。

---

## 7. 第六章：生产级安全与可观测性规范

### 7.1 安全规范 (Security)
*   **Input Validation**: 所有 API 输入必须经过 Zod Schema 严格校验，拒绝未知字段。
*   **Authentication**: 集成 OAuth2.0 / JWT 鉴权，实现基于角色的访问控制 (RBAC)。
*   **Rate Limiting**: 针对计算接口实施速率限制，防止 DoS 攻击。

### 7.2 可观测性 (Observability)
*   **Structured Logging**: 使用 Pino 或 Winston 输出 JSON 格式日志，包含 `trace_id` 以追踪请求链路。
*   **Metrics**: 暴露 Prometheus 指标 (如 `calculation_duration_seconds`, `http_requests_total`)。
*   **Tracing**: 集成 OpenTelemetry，监控计算模块的性能瓶颈。

---

**结语**

本白皮书不仅是开发指南，更是 BioValuation AI 迈向企业级金融SaaS产品的技术蓝图。请所有贡献者严格遵循上述架构原则与规范，确保系统的高可用性、可维护性与可扩展性。
