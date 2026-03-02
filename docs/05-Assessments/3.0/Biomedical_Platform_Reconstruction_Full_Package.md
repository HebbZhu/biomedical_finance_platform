
# 生物医药情报平台重构方案 V1.0

**文档目的**: 本文档旨在为生物医药情报平台的六大业务子系统重构提供一个全面的开发方案和技术指南，并为后续的 AI Coding 提供清晰、可执行的提示词体系。

**重构目标**: 将现有平台功能整合、重构为六个核心业务子系统，优化用户体验，提升系统模块化、可扩展性和可维护性。同时，梳理并强化数据底座和应用支撑系统的能力。

## 1. 总体架构设计

平台将采用前后端分离的微服务架构。前端为单页面应用（SPA），后端由一个API网关和多个独立的微服务组成。

- **前端 (Client)**: 基于 React, TypeScript, Vite, 和 Tailwind CSS 构建。负责用户界面和交互逻辑。
- **API 网关 (Gateway)**: 作为所有后端服务的统一入口，处理路由、认证、限流和请求转发。
- **后端服务 (Services)**: 每个核心业务子系统对应一个或多个微服务，负责具体的业务逻辑和数据处理。服务之间通过 RESTful API 或消息队列 (Kafka) 进行通信。
- **数据存储**: 
    - **主数据库 (PostgreSQL)**: 使用 Prisma ORM，存储核心业务数据，如用户信息、项目、配置等。
    - **知识图谱 (Neo4j)**: 存储和查询实体及其关系，支撑产业图谱子系统。
    - **向量数据库 (Milvus)**: 用于文本和语义相似度搜索，支撑知识问答和内容分析。
- **支撑系统**:
    - **用户认证 (UAC Svc)**: 统一管理用户、角色和权限。
    - **消息队列 (Kafka)**: 用于服务间的异步通信和事件驱动任务。
    - **任务队列 (BullMQ/Redis)**: 处理后台耗时任务，如报告生成、数据分析等。
    - **日志与监控 (ELK/Prometheus/Grafana)**: 收集、存储和可视化系统日志与性能指标。

## 2. 前端重构方案

### 2.1. 导航与路由重构

- **主导航 (侧边栏)**: 按照六大业务子系统进行重组。`政策服务`和`企业服务`暂时作为占位符，指向一个“功能开发中”的页面。
- **路由结构**: 采用嵌套路由，以子系统为一级路径，例如 `/industry-status/dashboard`, `/industry-map/explore`。

```typescript
// client/src/components/layout/Sidebar.tsx (重构后)
const NAV_SECTIONS = [
  { section: 'industry-status', label: '产业态势子系统', icon: <...>, items: [...] },
  { section: 'industry-map', label: '产业图谱子系统', icon: <...>, items: [...] },
  { section: 'operation-monitoring', label: '运行监测子系统', icon: <...>, items: [...] },
  { section: 'investment-attraction', label: '产业招商子系统', icon: <...>, items: [...] },
  { section: 'policy-service', label: '政策服务子系统', icon: <...>, href: '/policy-service' },
  { section: 'enterprise-service', label: '企业服务子系统', icon: <...>, href: '/enterprise-service' },
];

// client/src/App.tsx (重构后)
<Switch>
  <Route path="/industry-status/:rest*" component={IndustryStatusSubsystem} />
  <Route path="/industry-map/:rest*" component={IndustryMapSubsystem} />
  {/* ... 其他子系统 ... */}
  <Route path="/policy-service" component={PolicyServicePlaceholder} />
  <Route path="/enterprise-service" component={EnterpriseServicePlaceholder} />
  <Route path="/" component={DefaultDashboard} />
</Switch>
```

### 2.2. 状态管理

继续使用 `React Query` 作为服务端状态管理的核心，负责 API 请求、缓存和同步。对于全局客户端状态（如用户登录信息、主题），使用 React Context。

## 3. 后端重构方案

### 3.1. 微服务划分

- **新增微服务**:
    - `industry-status-svc`: 负责产业态势分析、热点识别、企业评分等。
    - `operation-monitoring-svc`: 负责企业监测、风险预警、报告生成。
    - `investment-attraction-svc`: 负责招商画像、目标筛选、项目管理。
- **改造现有服务**:
    - `knowledge-api`: 增强图谱查询能力，为产业图谱子系统提供更丰富的接口。
    - `gateway`: 更新路由配置，将新的子系统 API 代理到对应的微服务。

### 3.2. API 设计

所有 API 遵循 RESTful 风格，并以 `/api/v1/{subsystem}/...` 的格式进行版本化和模块化。例如：`/api/v1/industry-status/overview`。

## 4. 数据模型扩展

`prisma/schema.prisma` 文件将进行扩展，增加支持新功能的数据模型。核心新增模型包括：

- `IndustryHotspot`, `CompanyScoringRule`, `CompanyScore`, `IndustryTrend`, `TechTrack`, `CapitalFlowEvent` (产业态势)
- `GraphNode`, `GraphEdge` (产业图谱)
- `MonitoredCompany`, `AlertRule`, `Alert`, `RiskEvent`, `MonitoringReport` (运行监测)
- `InvestmentProfile`, `InvestmentProject` (产业招商)

详细定义见并行分析结果和后续的 AI Coding 提示词。

## 5. 实施计划

采用分阶段实施的策略：

- **P0 (第一阶段)**: 
    1.  完成前端导航和路由重构，搭建子系统框架。
    2.  实现 `政策服务` 和 `企业服务` 的占位页面。
    3.  完成四大核心子系统的 P0 级功能开发，包括核心页面、API 和数据模型。
- **P1 (第二阶段)**: 
    1.  完善四大核心子系统的 P1 级功能，增加更多分析维度和交互功能。
- **P2 (第三阶段)**: 
    1.  开发 `政策服务` 和 `企业服务` 的完整功能。
    2.  根据用户反馈进行优化和迭代。



## 6. 各子系统详细设计方案

以下是根据并行分析结果整理的六大子系统详细设计方案。

### 6.1. 产业态势子系统 (Industry Status Subsystem)

**1. 定位与价值**

产业态势子系统旨在为生物医药领域的决策者、研究员和投资者提供**动态、全面的产业发展洞察**，帮助他们及时感知市场变化、识别技术热点和资本机遇。其核心价值在于通过数据聚合与智能分析，揭示产业的深层规律和未来走向，赋能用户做出更明智的战略规划和投资决策。

**2. 功能与 API 设计**

| 模块 | 前端页面 (路由) | 后端 API (GET) | 核心功能 |
| :--- | :--- | :--- | :--- |
| **产业趋势大屏** | `/industry-status/dashboard` | `/api/v1/industry-status/overview` | 聚合展示产业趋势指数、技术热点词云、资本流向概览、区域竞争格局。 |
| **产业热点分析** | `/industry-status/hotspots` | `/api/v1/industry-status/hotspots` | 列表展示热点事件，支持搜索筛选，提供热点详情、趋势图、关联分析。 |
| **技术赛道分析** | `/industry-status/tech-tracks` | `/api/v1/industry-status/tech-tracks/:id` | 展示技术赛道分类树，提供赛道热度、发展阶段、关联企业等深度分析。 |
| **资本流向图** | `/industry-status/capital-flow` | `/api/v1/industry-status/capital-flow` | 可视化展示投融资事件和资本流动趋势，支持交互式钻取。 |
| **企业竞争力评分** | `/industry-status/company-scoring` | `/api/v1/industry-status/scoring/:companyId` | 支持多维度、可配置的评分模型，展示企业评分详情及行业对比。 |

**3. 数据模型扩展 (Prisma)**

```prisma
// 产业热点
model IndustryHotspot {
  id          String    @id @default(cuid())
  title       String
  type        String    // 技术热点, 政策热点, 市场热点
  score       Float     // 热度指数
  trend       String    // 上升, 下降, 平稳
  eventDate   DateTime
  // ... 其他字段
}

// 企业评分规则
model CompanyScoringRule {
  id          String    @id @default(cuid())
  name        String    @unique
  config      Json      // 评分模型配置 (指标, 权重, 公式)
  version     Int       @default(1)
  // ... 其他字段
}

// 技术赛道
model TechTrack {
  id          String    @id @default(cuid())
  name        String    @unique
  popularity  Float     // 赛道热度评分
  stage       String    // 萌芽期, 成长期, 成熟期
  // ... 其他字段
}

// 资本流动事件
model CapitalFlowEvent {
  id          String    @id @default(cuid())
  eventName   String
  investor    String?
  companyId   String
  amount      Float
  currency    String
  round       String?
  eventDate   DateTime
  // ... 其他字段
}
```

**4. 实施优先级**

- **P0**: 产业趋势大屏, 产业热点分析, 企业竞争力评分。
- **P1**: 技术赛道分析, 资本流向图。
- **P2**: 区域竞争格局深度分析, 产业预警与预测模型。

### 6.2. 产业图谱子系统 (Industry Map Subsystem)

**1. 定位与价值**

产业图谱子系统旨在通过高度可视化的方式，揭示生物医药领域内企业、药物、靶点、临床试验和交易等核心实体之间错综复杂的关联网络。其核心价值在于帮助研究人员、市场分析师和战略决策者快速理解产业生态、发现潜在合作机会及风险，从而支持精准的商业决策和深度研究。

**2. 功能与 API 设计**

| 模块 | 前端页面 (路由) | 后端 API | 核心功能 |
| :--- | :--- | :--- | :--- |
| **图谱探索** | `/industry-map/explore` | `GET /api/v1/graph/data` | 可视化展示实体与关系网络，支持搜索、筛选、布局切换，点击节点查看详情。 |
| **关系路径分析** | `/industry-map/path-analysis` | `POST /api/v1/graph/path-analysis` | 查找并高亮显示两个实体之间的最短路径或所有关联路径。 |
| **图谱导出** | (集成在探索页面) | `GET /api/v1/graph/export` | 将当前图谱视图导出为图片 (PNG/SVG) 或数据 (JSON/CSV) 格式。 |
| **我的图谱** | `/industry-map/my-graphs` | (前端实现) | 保存、查看和管理用户的图谱查询历史和收藏的图谱视图。 |

**3. 数据模型扩展 (Prisma)**

```prisma
// 图谱节点 (实体)
model GraphNode {
  id         String      @id @default(cuid())
  type       String      // 'Company', 'Drug', 'Target', 'ClinicalTrial', 'Transaction'
  name       String
  properties Json        @default("{}") // 存储实体特有属性
  // ... 关系字段
  outgoingEdges GraphEdge[] @relation("SourceNode")
  incomingEdges GraphEdge[] @relation("TargetNode")
}

// 图谱边 (关系)
model GraphEdge {
  id         String      @id @default(cuid())
  sourceId   String
  targetId   String
  type       String      // 'InvestsIn', 'Develops', 'Targets', 'Acquires'
  properties Json        @default("{}") // 存储关系特有属性
  // ... 关系字段
  sourceNode GraphNode   @relation("SourceNode", fields: [sourceId], references: [id])
  targetNode GraphNode   @relation("TargetNode", fields: [targetId], references: [id])
}
```

**4. 实施优先级**

- **P0**: 图谱探索 (节点展示、搜索、详情查看)。
- **P1**: 关系路径分析, 图谱导出功能。
- **P2**: 高级布局算法集成, 大规模图谱渲染性能优化。

### 6.3. 运行监测子系统 (Operation Monitoring Subsystem)

**1. 定位与价值**

运行监测子系统旨在为投资机构、企业战略部门及风险管理团队提供对重点企业的常态化监测能力。通过建立智能风险预警机制，该子系统能够及时识别并报告企业经营异常，从而帮助用户有效规避潜在风险，做出更明智的决策。

**2. 功能与 API 设计**

| 模块 | 前端页面 (路由) | 后端 API | 核心功能 |
| :--- | :--- | :--- | :--- |
| **监测总览** | `/operation-monitoring/dashboard` | `GET /api/v1/monitoring/overview` | 核心数据概览，包括监测企业数、活跃预警数、风险等级分布、近期风险事件摘要。 |
| **监测企业管理** | `/operation-monitoring/companies` | `POST /api/v1/monitoring/companies` | 管理监测的企业列表，支持添加、移除、查看企业专属监测数据和风险事件。 |
| **预警规则配置** | `/operation-monitoring/alerts` | `POST /api/v1/monitoring/alerts` | 创建、编辑、管理预警规则，自定义预警条件（如指标阈值）和通知方式。 |
| **风险事件时间线** | `/operation-monitoring/events` | `GET /api/v1/monitoring/events` | 详细展示所有已触发的风险事件，支持筛选、搜索和查看事件详情。 |
| **监测报告** | `/operation-monitoring/reports` | `POST /api/v1/monitoring/reports` | 按需或定期生成指定企业的监测报告，并提供下载。 |

**3. 数据模型扩展 (Prisma)**

```prisma
// 被监测公司
model MonitoredCompany {
  id          String    @id @default(cuid())
  companyId   String    @unique
  status      String    @default("active") // active, paused, archived
  config      Json      // 监测配置
  // ... 关系字段
  alerts      Alert[]
  events      RiskEvent[]
  reports     MonitoringReport[]
}

// 预警规则
model AlertRule {
  id          String    @id @default(cuid())
  name        String
  conditions  Json      // 规则条件
  severity    String    @default("medium") // low, medium, high
  isActive    Boolean   @default(true)
}

// 风险事件
model RiskEvent {
  id          String    @id @default(cuid())
  companyId   String
  type        String    // e.g., 'financial_warning', 'legal_dispute'
  title       String
  severity    String    @default("medium")
  occurredAt  DateTime
  // ... 关系字段
  company     MonitoredCompany @relation(fields: [companyId], references: [id])
}
```

**4. 实施优先级**

- **P0**: 监测企业管理, 预警规则配置, 风险事件时间线。
- **P1**: 监测总览看板, 监测报告生成 (基础功能)。
- **P2**: 预警规则高级配置 (如多指标联动), 自定义报告模板。

### 6.4. 产业招商子系统 (Industry Investment Attraction Subsystem)

**1. 定位与价值**

产业招商子系统旨在通过整合企业数据和智能分析能力，为政府机构和产业园区提供高效的招商引资工具。其核心价值在于精准识别潜在目标企业，生成定制化招商画像和匹配报告，从而优化招商策略，提升招商成功率。

**2. 功能与 API 设计**

| 模块 | 前端页面 (路由) | 后端 API | 核心功能 |
| :--- | :--- | :--- | :--- |
| **招商概览** | `/investment-attraction/dashboard` | `GET /api/v1/investment-attraction/overview` | 展示招商项目概览、推荐目标企业、招商数据统计图表。 |
| **招商画像配置** | `/investment-attraction/profile-config` | `POST /api/v1/investment-attraction/profiles` | 定义目标产业链、地域、企业规模等筛选条件，保存为招商画像模板。 |
| **目标企业筛选** | `/investment-attraction/target-selection` | `POST /api/v1/investment-attraction/screening` | 根据招商画像模板，智能筛选出符合条件的企业列表。 |
| **企业全景画像** | `/investment-attraction/company-panorama/:id` | `GET /api/v1/investment-attraction/companies/:id/panorama` | 深入了解企业详情、财务状况、投资潜力评分、关联图谱等。 |
| **招商项目管理** | `/investment-attraction/project-management` | `POST /api/v1/investment-attraction/projects` | 对招商项目进行跟踪、更新状态、记录沟通日志 (CRM 功能)。 |

**3. 数据模型扩展 (Prisma)**

```prisma
// 招商画像模板
model InvestmentProfile {
  id        String   @id @default(cuid())
  name      String   @unique
  criteria  Json     // 筛选条件
  weights   Json     // 评分权重配置
  // ... 关系字段
  projects  InvestmentProject[]
}

// 招商项目
model InvestmentProject {
  id          String   @id @default(cuid())
  name        String
  companyId   String
  profileId   String
  status      String   // 潜在, 接触中, 谈判中, 成功, 失败
  managerId   String   // 招商经理ID
  notes       Json?    // 沟通记录
  // ... 关系字段
  company     Company           @relation(fields: [companyId], references: [id])
  profile     InvestmentProfile @relation(fields: [profileId], references: [id])
}

// 扩展 Company 模型
// model Company {
//   ... 现有字段
//   investmentPotential Float? // 招商潜力评分
//   investmentProjects  InvestmentProject[]
// }
```

**4. 实施优先级**

- **P0**: 招商画像配置, 目标企业筛选, 企业全景画像, 招商项目管理 (基础CRM)。
- **P1**: 招商概览仪表盘, 招商项目沟通日志与提醒。
- **P2**: 智能招商报告自动生成, 招商经理绩效评估。

### 6.5. 政策服务子系统 (Policy Service Subsystem) - 占位

**1. 定位与价值**

（未来规划）政策服务子系统旨在聚合国家及地方的产业政策信息，通过智能分析和匹配，为生物医药企业提供定制化的政策解读、精准推荐和申报辅助。其核心价值在于帮助企业高效获取并利用政策红利。

**2. 当前阶段实施方案 (P0)**

- **前端**: 
    - 在主导航侧边栏添加“政策服务”入口，链接至 `/policy-service`。
    - 创建一个占位页面 (`/policy-service`)，明确告知用户“功能开发中，敬请期待”，并简要展示未来功能规划（如：个性化政策解读、智能匹配、申报辅助）。
- **后端**: 
    - 创建一个占位 API 路由：`GET /api/v1/policy/status`。
    - 该 API 返回一个固定的 JSON 对象，表明功能状态，例如：`{ "status": "developing", "message": "政策服务功能正在开发中，敬请期待！" }`。

**3. 未来数据模型 (Prisma)**

```prisma
// (未来规划)
model Policy {
  id          String   @id @default(cuid())
  title       String
  content     String
  source      String?
  publishDate DateTime?
  tags        String[]
  // ...
}

model PolicyMatchResult {
  id         String   @id @default(cuid())
  userId     String
  policyId   String
  matchScore Float
  // ...
}
```

### 6.6. 企业服务子系统 (Enterprise Service Subsystem) - 占位

**1. 定位与价值**

（未来规划）企业服务子系统旨在构建一个高效的政府与企业互动平台，其核心价值在于汇聚企业诉求、协调政府资源，从而优化营商环境，促进区域经济发展。

**2. 当前阶段实施方案 (P0)**

- **前端**: 
    - 在主导航侧边栏添加“企业服务”入口，链接至 `/enterprise-service`。
    - 创建一个占位页面 (`/enterprise-service`)，明确告知用户“功能开发中，敬请期待”，并简要展示未来功能规划（如：政府政策发布、企业诉求提交、资源对接）。
- **后端**: 
    - 创建一个占位 API 路由：`GET /api/v1/enterprise-service/status`。
    - 该 API 返回一个固定的 JSON 对象，表明功能状态，例如：`{ "status": "developing", "message": "企业服务功能正在开发中，敬请期待！" }`。

**3. 未来数据模型 (Prisma)**

```prisma
// (未来规划)
model EnterpriseRequest {
  id          String    @id @default(cuid())
  enterpriseId String
  type        String    // e.g., "政策咨询", "资源申请"
  title       String
  content     String
  status      String    @default("pending") // pending, processing, completed
  // ...
}

model GovernmentResource {
  id          String    @id @default(cuid())
  name        String
  type        String    // e.g., "政策", "资金", "人才"
  description String?
  // ...
}
```


---

# AI Coding 提示词体系：生物医药情报平台重构

## 0. 总纲与开发准则

**角色**: 你是一个资深全栈工程师，精通 React/TypeScript/Node.js/Prisma/Microservices 架构。你将遵循以下准则，对一个生物医药情报平台进行重构。

**目标**: 将现有平台重构为六大业务子系统，实现生产级代码质量。

**核心准则**: 
- **遵循 `biomedical_platform_reconstruction_plan.md` 文档中的设计方案。**
- **代码风格**: 遵循现有项目代码风格，确保健壮、可维护、可扩展。
- **原子化提交**: 每个任务完成后，模拟一次 git commit，并简要说明变更内容。
- **完整性**: 确保所有代码都是完整的，不要使用占位符或省略号。
- **中文处理**: 所有面向用户的文本，直接使用方案中指定的中文。

---

## 1. 后端开发提示词 (Backend Prompts)

### 1.1. 任务: 更新数据库 Schema

**提示词**:

你是一个数据库架构师。请打开 `prisma/schema.prisma` 文件，并根据 `biomedical_platform_reconstruction_plan.md` 中第 4 节和第 6 节定义的每个子系统的数据模型，在现有 schema 的基础上，追加以下新的数据模型。请确保所有关系和字段都已正确添加，不要删除或修改任何现有的模型。

- **产业态势子系统**: `IndustryHotspot`, `CompanyScoringRule`, `CompanyScore`, `IndustryTrend`, `TechTrack`, `CapitalFlowEvent`
- **产业图谱子系统**: `GraphNode`, `GraphEdge`
- **运行监测子系统**: `MonitoredCompany`, `AlertRule`, `Alert`, `RiskEvent`, `MonitoringReport`
- **产业招商子系统**: `InvestmentProfile`, `InvestmentProject`

同时，在 `Company` 模型中，增加以下关联字段：

```prisma
model Company {
  // ... 现有字段
  scores              CompanyScore[]
  capitalFlowEvents   CapitalFlowEvent[]
  monitoredInfo       MonitoredCompany? // 一对一关系
  investmentProjects  InvestmentProject[]
}
```

完成修改后，请生成并运行 Prisma migration，命令为 `npx prisma migrate dev --name reconstruct_subsystems`。

### 1.2. 任务: 创建新的后端微服务

**提示词**:

你是一个后端工程师。请在 `services` 目录下，为以下三个新的业务子系统创建独立的微服务目录和基础文件结构。每个服务都应包含 `index.ts` (服务入口), `routes.ts` (HTTP 路由), `service.ts` (业务逻辑), 和 `types.ts` (类型定义)。

1.  **`industry-status-svc`**: 产业态势子系统服务
2.  **`operation-monitoring-svc`**: 运行监测子系统服务
3.  **`investment-attraction-svc`**: 产业招商子系统服务

在每个服务的 `routes.ts` 文件中，根据 `biomedical_platform_reconstruction_plan.md` 中定义的 API 设计，实现 P0 级别的 API 路由骨架。例如，在 `industry-status-svc/routes.ts` 中：

```typescript
// services/industry-status-svc/routes.ts
import { Router } from 'express';
import { getOverview, getHotspots, getCompanyScore } from './service';

const router = Router();

router.get('/overview', getOverview);
router.get('/hotspots', getHotspots);
router.get('/scoring/:companyId', getCompanyScore);

export default router;
```

在 `service.ts` 文件中，实现对应路由的空函数，并返回模拟数据。例如：

```typescript
// services/industry-status-svc/service.ts
import { Request, Response } from 'express';

export const getOverview = async (req: Request, res: Response) => {
  // TODO: 实现真实逻辑
  res.json({ success: true, data: { trendIndex: 0.8, hotspotsSummary: [] } });
};

// ... 其他服务函数
```

最后，更新 `docker-compose.yml` 文件，为这三个新服务添加容器配置，模仿现有 `knowledge-api` 等服务的配置。

## 2. 前端开发提示词 (Frontend Prompts)

### 2.1. 任务: 重构主导航和应用路由

**提示词**:

你是一个前端专家。请根据 `biomedical_platform_reconstruction_plan.md` 的 2.1 节，执行以下重构：

1.  **修改侧边栏导航**: 打开 `client/src/components/layout/DashboardLayout.tsx` (原 `Sidebar.tsx` 可能已合并至此)。将 `NAV_SECTIONS` 常量替换为按六大子系统组织的新结构。`产业态势`、`产业图谱`、`运行监测`、`产业招商` 应作为可展开的 `Collapsible` 部分，其下的子页面作为链接。`政策服务` 和 `企业服务` 则作为直接链接到占位页面的 `Link`。

    ```typescript
    // client/src/components/layout/DashboardLayout.tsx (重构后)
    const NAV_SECTIONS = (t) => [
      {
        section: 'industry-status',
        label: '产业态势子系统',
        icon: <TrendingUp className="w-4 h-4" />,
        items: [
          { href: '/industry-status/dashboard', label: '产业趋势大屏', icon: <...>, },
          { href: '/industry-status/hotspots', label: '产业热点分析', icon: <...>, },
          // ... 其他 P0 页面
        ],
      },
      // ... 其他三个核心子系统
      {
        section: 'policy-service',
        label: '政策服务子系统',
        icon: <Landmark className="w-4 h-4" />,
        href: '/policy-service',
      },
      {
        section: 'enterprise-service',
        label: '企业服务子系统',
        icon: <Briefcase className="w-4 h-4" />,
        href: '/enterprise-service',
      },
    ];
    ```

2.  **修改应用主路由**: 打开 `client/src/App.tsx`。创建一个新的父级路由组件，用于处理子系统的嵌套路由。将根路由 `<Switch>` 修改为指向各个子系统的主组件和占位页面。

    ```typescript
    // client/src/App.tsx (重构后)
    // 1. 创建子系统主组件 (示例)
    const IndustryStatusSubsystem = () => (
      <DashboardLayout>
        <Switch>
          <Route path="/industry-status/dashboard" component={IndustryStatusDashboard} />
          <Route path="/industry-status/hotspots" component={IndustryHotspotsPage} />
          {/* ... */}
        </Switch>
      </DashboardLayout>
    );

    // 2. 修改主 Switch
    <Switch>
      <Route path="/industry-status/:rest*" component={IndustryStatusSubsystem} />
      <Route path="/industry-map/:rest*" component={IndustryMapSubsystem} />
      <Route path="/operation-monitoring/:rest*" component={OperationMonitoringSubsystem} />
      <Route path="/investment-attraction/:rest*" component={InvestmentAttractionSubsystem} />
      <Route path="/policy-service" component={PolicyServicePlaceholder} />
      <Route path="/enterprise-service" component={EnterpriseServicePlaceholder} />
      <Route path="/" component={IndustryStatusDashboard} /> { /* 默认页重定向到产业态势大屏 */ }
      <Route component={NotFound} />
    </Switch>
    ```

3.  **创建占位页面**: 在 `client/src/pages/` 目录下创建两个新的组件文件：`PolicyServicePlaceholder.tsx` 和 `EnterpriseServicePlaceholder.tsx`。每个组件应显示一个卡片，内容为“功能开发中，敬请期待！”以及未来规划的简要介绍。

### 2.2. 任务: 开发产业态势子系统核心页面 (P0)

**提示词**:

你是一位前端开发专家。现在，我们将开发**产业态势子系统**的 P0 级别功能。请遵循 `biomedical_platform_reconstruction_plan.md` 的设计。

1.  **创建新页面**: 在 `client/src/pages/` 目录下，创建以下新页面组件：
    *   `IndustryStatusDashboard.tsx` (产业趋势大屏)
    *   `IndustryHotspotsPage.tsx` (产业热点分析 - 可重命名或重构现有 `HotspotsPage`)
    *   `CompanyScoringPage.tsx` (企业竞争力评分 - 可重命名或重构现有 `ScoringPage`)

2.  **开发产业趋势大屏**: 在 `IndustryStatusDashboard.tsx` 中，使用 `Card` 和图表库 (如 `Recharts` 或 `Chart.js`) 搭建一个仪表盘布局。调用新的后端 API `GET /api/v1/industry-status/overview` 来获取数据并展示。

    ```typescript
    // client/src/pages/IndustryStatusDashboard.tsx
    import { useQuery } from '@tanstack/react-query';
    import { api } from '@/lib/api'; // 假设 api client 已配置

    const { data, isLoading } = useQuery(['industryStatusOverview'], () => 
      api.get('/api/v1/industry-status/overview')
    );

    if (isLoading) return <div>加载中...</div>;

    return (
      // 使用 Card, Grid 布局展示 data 中的 trendIndex, hotspotsSummary 等
    );
    ```

3.  **重构产业热点分析页面**: 修改 `IndustryHotspotsPage.tsx`，使其调用 `GET /api/v1/industry-status/hotspots` API。页面应包含一个可搜索和筛选的热点列表，并展示每个热点的趋势和分数。

4.  **重构企业竞争力评分页面**: 修改 `CompanyScoringPage.tsx`，使其调用 `GET /api/v1/industry-status/scoring/:companyId` API。页面应允许用户搜索公司，并展示其多维度的评分结果。

5.  **更新 API Client**: 在 `client/src/lib/api.ts` 中，添加与新 API 端点对应的请求函数，确保类型安全。


### 2.3. 任务: 开发产业图谱子系统核心页面 (P0)

**提示词**:

你是一位前端开发专家，精通图可视化技术。现在，我们将开发**产业图谱子系统**的 P0 级别功能。

1.  **安装依赖**: 在 `client` 目录下，安装图可视化库 `@antv/g6` 或 `react-force-graph`：`pnpm add @antv/g6`。

2.  **创建图谱探索页面**: 在 `client/src/pages/` 目录下，创建 `IndustryMapExplorePage.tsx`。该页面应包含：
    *   一个**搜索框**，允许用户输入实体名称（企业、药物、靶点等）进行搜索。
    *   一个**图谱画布区域**，使用 `@antv/g6` 渲染从 `GET /api/v1/graph/data` 获取的图谱数据。
    *   点击节点时，在右侧**详情面板**中展示该节点的详细信息。
    *   支持**缩放和拖拽**图谱。

3.  **定义图谱数据类型**: 在 `client/src/types/` 目录下，创建 `graph.types.ts` 文件，定义图谱节点和边的 TypeScript 类型：

    ```typescript
    // client/src/types/graph.types.ts
    export type NodeType = 'Company' | 'Drug' | 'Target' | 'ClinicalTrial' | 'Transaction';

    export interface GraphNode {
      id: string;
      type: NodeType;
      name: string;
      properties: Record<string, unknown>;
    }

    export interface GraphEdge {
      id: string;
      sourceId: string;
      targetId: string;
      type: string;
      properties: Record<string, unknown>;
    }

    export interface GraphData {
      nodes: GraphNode[];
      edges: GraphEdge[];
    }
    ```

4.  **更新 API Client**: 在 `client/src/lib/api.ts` 中，添加 `fetchGraphData(query: string): Promise<GraphData>` 函数。

### 2.4. 任务: 开发运行监测子系统核心页面 (P0)

**提示词**:

你是一位前端开发专家。现在，我们将开发**运行监测子系统**的 P0 级别功能。

1.  **创建新页面**: 在 `client/src/pages/operation-monitoring/` 目录下，创建以下新页面组件：
    *   `MonitoredCompaniesPage.tsx` (监测企业管理)
    *   `AlertRulesPage.tsx` (预警规则配置)
    *   `RiskEventsPage.tsx` (风险事件时间线)

2.  **开发监测企业管理页面**: 在 `MonitoredCompaniesPage.tsx` 中，实现以下功能：
    *   展示一个**监测企业列表**，调用 `GET /api/v1/monitoring/companies` 获取数据。
    *   提供一个**添加企业**的按钮，点击后弹出一个 Dialog，允许用户搜索并添加企业到监测列表。
    *   每行企业提供**移除**和**查看详情**操作。

3.  **开发预警规则配置页面**: 在 `AlertRulesPage.tsx` 中，实现以下功能：
    *   展示一个**预警规则列表**，调用 `GET /api/v1/monitoring/alerts` 获取数据。
    *   提供**创建规则**的按钮，点击后弹出一个 Dialog，包含规则名称、规则类型（阈值/异常）、条件配置（指标、运算符、值）、严重程度（低/中/高）等字段。
    *   每行规则提供**编辑**、**删除**和**启用/禁用**操作。

4.  **开发风险事件时间线页面**: 在 `RiskEventsPage.tsx` 中，实现以下功能：
    *   以**时间线**形式展示风险事件，调用 `GET /api/v1/monitoring/events` 获取数据。
    *   支持按**严重程度**（低/中/高）和**时间范围**进行筛选。
    *   点击事件可展开查看详情。

### 2.5. 任务: 开发产业招商子系统核心页面 (P0)

**提示词**:

你是一位前端开发专家。现在，我们将开发**产业招商子系统**的 P0 级别功能。

1.  **创建新页面**: 在 `client/src/pages/investment-attraction/` 目录下，创建以下新页面组件：
    *   `InvestmentProfileConfigPage.tsx` (招商画像配置)
    *   `TargetSelectionPage.tsx` (目标企业筛选)
    *   `CompanyPanoramaPage.tsx` (企业全景画像)
    *   `ProjectManagementPage.tsx` (招商项目管理)

2.  **开发招商画像配置页面**: 在 `InvestmentProfileConfigPage.tsx` 中，实现以下功能：
    *   展示一个**招商画像模板列表**，调用 `GET /api/v1/investment-attraction/profiles` 获取数据。
    *   提供**创建画像**的按钮，点击后弹出一个 Dialog，包含画像名称、目标产业链（多选）、目标地域（多选）、企业规模范围（滑块）、融资阶段（多选）等字段。

3.  **开发目标企业筛选页面**: 在 `TargetSelectionPage.tsx` 中，实现以下功能：
    *   提供一个**画像模板选择器**（下拉框）。
    *   选择模板后，点击**开始筛选**按钮，调用 `POST /api/v1/investment-attraction/screening` API，并在下方展示筛选结果列表。
    *   每行企业提供**查看全景画像**和**加入招商项目**操作。

4.  **开发招商项目管理页面**: 在 `ProjectManagementPage.tsx` 中，实现以下功能：
    *   展示一个**招商项目看板**（Kanban 或列表形式），调用 `GET /api/v1/investment-attraction/projects` 获取数据。
    *   项目按状态分组：`潜在`, `接触中`, `谈判中`, `成功`, `失败`。
    *   提供**更新项目状态**和**添加沟通记录**的功能。

## 3. 后台管理侧提示词 (Admin Panel Prompts)

### 3.1. 任务: 重构后台管理侧导航

**提示词**:

你是一个前端专家。请根据六大业务子系统的划分，对后台管理侧 (`admin` 目录) 的导航进行重构。

1.  **修改后台侧边栏**: 打开后台管理侧的主布局文件（可能是 `admin/src/components/layout/AdminLayout.tsx` 或类似文件）。将导航菜单重构为以下结构：

    - **数据管理**
        - 企业数据管理
        - 产业热点管理
        - 技术赛道管理
        - 资本事件管理
    - **产业态势子系统**
        - 评分规则配置
        - 趋势指标配置
    - **产业图谱子系统**
        - 图谱节点管理
        - 图谱关系管理
    - **运行监测子系统**
        - 监测规则模板管理
        - 系统日志与审计
    - **产业招商子系统**
        - 招商规则配置
        - 招商项目数据管理
    - **系统管理**
        - 用户与权限管理
        - 系统配置

2.  **创建对应的后台管理页面骨架**: 为每个菜单项创建一个基础的页面组件，展示页面标题和"功能开发中"的提示，以便后续逐步填充。

## 4. 数据底座与支撑系统梳理 (Data Foundation & Support System)

### 4.1. 数据底座能力梳理

**当前已有数据**:

| 数据类型 | 来源 | 覆盖范围 | 质量评估 |
| :--- | :--- | :--- | :--- |
| 企业基本信息 | 内部数据库 | 国内主要生物医药企业 | 中等 |
| 药物管线数据 | 内部数据库 | 主要在研药物 | 中等 |
| 临床试验数据 | ClinicalTrials.gov 等 | 国内外临床试验 | 较好 |
| 投融资事件 | 内部数据库 | 近3年主要事件 | 中等 |
| 知识图谱 | Neo4j (knowledge-engine) | 企业、药物、靶点关系 | 初步 |

**需要补充的数据 (优先级排序)**:

| 优先级 | 数据类型 | 建议来源 | 用途 |
| :--- | :--- | :--- | :--- |
| P0 | 政策法规数据 | NMPA/NHSA/NHC 官网爬取 | 政策服务子系统 |
| P0 | 专利数据 | Google Patents API / 国家知识产权局 | 产业态势 - 技术赛道 |
| P1 | 企业财务数据 | Wind/Choice API | 运行监测 - 财务预警 |
| P1 | 人才数据 | PubMed 共同作者网络 / LinkedIn | 产业图谱 - 人才关系 |
| P1 | 市场销售数据 | 米内网 / 医药魔方 | 产业态势 - 市场分析 |
| P2 | 产业链上下游数据 | 行业报告 / 手工整理 | 产业图谱 - 产业链 |
| P2 | 宏观经济数据 | 国家统计局 API | 产业态势 - 宏观背景 |
| P3 | 土地空间载体数据 | 政府合作 | 产业招商 - 载体匹配 |
| P3 | 政务服务数据 | 政府合作 | 企业服务子系统 |

### 4.2. 支撑系统能力梳理

**当前已有支撑系统**:

| 系统 | 技术栈 | 当前状态 | 重构后用途 |
| :--- | :--- | :--- | :--- |
| 用户认证 (UAC Svc) | Node.js + JWT | 稳定运行 | 全平台统一认证 |
| API 网关 (Gateway) | Node.js + http-proxy | 稳定运行 | 路由新增子系统 API |
| 知识引擎 (knowledge-engine) | Python + LangChain | 运行中 | 支撑图谱和问答 |
| 知识 API (knowledge-api) | Node.js | 运行中 | 产业图谱子系统 |
| 消息队列 (Kafka) | Kafka | 已部署 | 异步任务处理 |
| 向量数据库 (Milvus) | Milvus | 已部署 | 语义搜索 |
| 图数据库 (Neo4j) | Neo4j | 已部署 | 产业图谱 |
| 主数据库 (PostgreSQL) | PostgreSQL + Prisma | 稳定运行 | 核心业务数据 |

**需要新增/增强的支撑能力**:

| 能力 | 建议方案 | 优先级 | 用途 |
| :--- | :--- | :--- | :--- |
| 任务队列 | BullMQ + Redis | P0 | 报告生成、数据分析等耗时任务 |
| 定时任务调度 | node-cron 或 BullMQ Scheduler | P1 | 定期数据更新、监测报告生成 |
| 通知推送 | WebSocket + 邮件/微信 | P1 | 风险预警通知 |
| 日志与监控 | Pino + Prometheus + Grafana | P1 | 系统健康监控 |
| 文件存储 | MinIO 或 AWS S3 | P1 | 报告文件存储 |
| 全文搜索 | Elasticsearch | P2 | 政策、文档全文检索 |

### 4.3. 任务: 配置 BullMQ 任务队列 (P0)

**提示词**:

你是一个后端工程师。请在项目中集成 BullMQ 任务队列，用于处理耗时的后台任务（如监测报告生成、企业评分计算等）。

1.  **安装依赖**: `pnpm add bullmq ioredis`。

2.  **创建队列配置文件**: 在 `services/shared/` 目录下，创建 `queue.ts` 文件：

    ```typescript
    // services/shared/queue.ts
    import { Queue, Worker, QueueEvents } from 'bullmq';
    import IORedis from 'ioredis';

    const connection = new IORedis({
      host: process.env.REDIS_HOST || 'localhost',
      port: parseInt(process.env.REDIS_PORT || '6379'),
      maxRetriesPerRequest: null,
    });

    export const createQueue = (name: string) => new Queue(name, { connection });
    export const createWorker = (name: string, processor: any) => new Worker(name, processor, { connection });
    export const createQueueEvents = (name: string) => new QueueEvents(name, { connection });
    ```

3.  **在 `operation-monitoring-svc` 中使用队列**: 在 `services/operation-monitoring-svc/service.ts` 中，当用户请求生成报告时，将任务推入队列，而不是同步执行：

    ```typescript
    // services/operation-monitoring-svc/service.ts
    import { createQueue } from '../shared/queue';

    const reportQueue = createQueue('monitoring-reports');

    export const generateReport = async (req: Request, res: Response) => {
      const { companyId, reportType, timeRange } = req.body;
      const job = await reportQueue.add('generate', { companyId, reportType, timeRange });
      res.json({ success: true, data: { jobId: job.id, status: 'queued' } });
    };
    ```

4.  **更新 `docker-compose.yml`**: 确保 Redis 服务已在 `docker-compose.yml` 中配置，并将 Redis 连接信息作为环境变量注入到相关服务中。
