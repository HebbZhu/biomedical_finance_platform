# 统一项目结构方案

## 目录结构设计

```
biomedical_finance_platform/
├── .github/
│   └── workflows/
├── .trae/
│   └── rules/
├── artifacts/
├── client/                          # 前端应用（保留主项目）
│   ├── public/
│   ├── src/
│   │   ├── components/
│   │   │   ├── analysis/           # 分析相关组件
│   │   │   ├── common/             # 通用组件
│   │   │   ├── layout/             # 布局组件
│   │   │   ├── ui/                 # UI组件库
│   │   │   ├── valuation/          # 估值相关组件
│   │   │   ├── knowledge/          # 知识管理组件（新增）
│   │   │   ├── company/            # 企业研究组件（新增）
│   │   │   ├── agent/              # 智能体组件（新增）
│   │   │   └── content/            # 内容创作组件（新增）
│   │   ├── contexts/               # Contexts
│   │   ├── hooks/                  # Hooks
│   │   ├── lib/                    # 工具库
│   │   │   ├── api/                # API客户端（扩展）
│   │   │   │   ├── index.ts        # 主API
│   │   │   │   ├── knowledge.ts    # 知识管理API（新增）
│   │   │   │   ├── company.ts      # 企业研究API（新增）
│   │   │   │   ├── agent.ts        # 智能体API（新增）
│   │   │   │   └── content.ts      # 内容创作API（新增）
│   │   │   └── ...
│   │   ├── pages/                  # 页面
│   │   │   ├── Home.tsx
│   │   │   ├── Analytics.tsx
│   │   │   ├── Settings.tsx
│   │   │   ├── NewValuation.tsx
│   │   │   ├── ValuationResult.tsx
│   │   │   ├── ProjectMonitor.tsx
│   │   │   ├── PipelineDetail.tsx
│   │   │   ├── KnowledgeHub.tsx    # 知识中心（新增）
│   │   │   ├── ArticleList.tsx     # 文章列表（新增）
│   │   │   ├── CompanyResearch.tsx # 企业研究（新增）
│   │   │   ├── AgentCenter.tsx     # 智能体中心（新增）
│   │   │   ├── ContentStudio.tsx   # 内容工作室（新增）
│   │   │   ├── DataCollection.tsx  # 数据采集（新增）
│   │   │   └── NotFound.tsx
│   │   ├── App.tsx
│   │   ├── const.ts
│   │   ├── index.css
│   │   └── main.tsx
│   └── index.html
├── server/                          # 后端服务（主项目）
│   ├── db/                         # 数据库
│   │   └── prisma.ts
│   ├── jobs/                       # 任务队列
│   │   ├── valuationQueue.ts
│   │   ├── analysisQueue.ts
│   │   ├── dataCollectionQueue.ts  # 数据采集队列（新增）
│   │   ├── agentQueue.ts           # 智能体队列（新增）
│   │   └── contentQueue.ts         # 内容队列（新增）
│   ├── observability/              # 可观察性
│   │   ├── logger.ts
│   │   └── metrics.ts
│   ├── providers/                  # 服务提供者
│   │   ├── aminerClient.ts
│   │   ├── modelProviders.ts
│   │   ├── paramModelProviders.ts
│   │   ├── sourceProviders.ts
│   │   └── types.ts
│   ├── services/                   # 业务服务
│   │   ├── analysisOrchestrator.ts
│   │   ├── analysisPlan.ts
│   │   ├── documentSnippetExtractor.ts
│   │   ├── gapFillOrchestrator.ts
│   │   ├── indications.ts
│   │   ├── knowledgeAssistant.ts
│   │   ├── materialPersistence.ts
│   │   ├── paramGapPlanner.ts
│   │   ├── paramPromptLibrary.ts
│   │   ├── retrievalQueryPlanner.ts
│   │   ├── valuationService.ts
│   │   ├── knowledge/              # 知识管理服务（新增）
│   │   │   ├── articleService.ts
│   │   │   ├── tagService.ts
│   │   │   ├── categoryService.ts
│   │   │   ├── searchService.ts
│   │   │   └── dataSourceService.ts
│   │   ├── company/                # 企业研究服务（新增）
│   │   │   ├── companyService.ts
│   │   │   ├── companyAnalysisService.ts
│   │   │   ├── researchService.ts
│   │   │   └── bizRetriever.ts
│   │   ├── agent/                  # 智能体服务（新增）
│   │   │   ├── agentService.ts
│   │   │   ├── agentTaskService.ts
│   │   │   ├── informationRadarAgent.ts
│   │   │   ├── seniorEditorAgent.ts
│   │   │   ├── seniorWriterAgent.ts
│   │   │   ├── seniorProofreaderAgent.ts
│   │   │   ├── podcastPlannerAgent.ts
│   │   │   ├── podcastWriterAgent.ts
│   │   │   └── xiaohongshuAgent.ts
│   │   ├── content/                # 内容创作服务（新增）
│   │   │   ├── hotspotService.ts
│   │   │   ├── contentService.ts
│   │   │   └── podcastService.ts
│   │   └── collection/             # 数据采集服务（新增）
│   │       ├── wechatCrawler.ts
│   │       ├── crawlerService.ts
│   │       └── schedulerService.ts
│   ├── routes/                     # 路由
│   │   ├── index.ts
│   │   ├── valuation.ts
│   │   ├── analysis.ts
│   │   ├── knowledge.ts              # 知识管理路由（新增）
│   │   ├── company.ts                # 企业研究路由（新增）
│   │   ├── agent.ts                  # 智能体路由（新增）
│   │   ├── content.ts                # 内容创作路由（新增）
│   │   └── collection.ts             # 数据采集路由（新增）
│   ├── auth.ts
│   ├── config.ts
│   ├── index.ts
│   └── routes.ts
├── python-services/                # Python微服务（新增）
│   ├── enterprise-research/        # 企业研究服务
│   │   ├── app/
│   │   │   ├── __init__.py
│   │   │   ├── main.py
│   │   │   ├── api/
│   │   │   │   ├── __init__.py
│   │   │   │   └── routes.py
│   │   │   ├── services/
│   │   │   │   ├── __init__.py
│   │   │   │   ├── research_tool.py
│   │   │   │   ├── retriever.py
│   │   │   │   ├── reranker.py
│   │   │   │   └── prompt_generator.py
│   │   │   ├── modules/
│   │   │   │   └── ... (来自企业分析agent)
│   │   │   └── config.py
│   │   ├── Dockerfile
│   │   ├── requirements.txt
│   │   └── README.md
│   ├── wechat-crawler/             # 微信公众号爬虫服务
│   │   ├── app/
│   │   │   ├── __init__.py
│   │   │   ├── main.py
│   │   │   ├── api/
│   │   │   │   ├── __init__.py
│   │   │   │   └── routes.py
│   │   │   ├── services/
│   │   │   │   ├── __init__.py
│   │   │   │   ├── crawler_service.py
│   │   │   │   ├── api_client.py
│   │   │   │   ├── data_processor.py
│   │   │   │   └── scheduler.py
│   │   │   └── config.py
│   │   ├── Dockerfile
│   │   ├── requirements.txt
│   │   └── README.md
│   ├── agent-system/               # 智能体系统服务
│   │   ├── app/
│   │   │   ├── __init__.py
│   │   │   ├── main.py
│   │   │   ├── api/
│   │   │   │   ├── __init__.py
│   │   │   │   └── routes.py
│   │   │   ├── agents/
│   │   │   │   ├── __init__.py
│   │   │   │   ├── base_agent.py
│   │   │   │   ├── information_radar/
│   │   │   │   ├── senior_editor/
│   │   │   │   ├── senior_writer/
│   │   │   │   ├── senior_proofreader/
│   │   │   │   ├── podcast_planner/
│   │   │   │   ├── podcast_writer/
│   │   │   │   └── xiaohongshu/
│   │   │   ├── services/
│   │   │   │   ├── __init__.py
│   │   │   │   ├── agent_coordinator.py
│   │   │   │   ├── hotspot_identifier.py
│   │   │   │   └── content_generator.py
│   │   │   └── core/
│   │   │       ├── config.py
│   │   │       ├── logging.py
│   │   │       └── celery_app.py
│   │   ├── Dockerfile
│   │   ├── requirements.txt
│   │   └── README.md
│   └── shared/                     # Python共享库
│       ├── __init__.py
│       ├── database.py
│       ├── llm_client.py
│       └── utils.py
├── prisma/                         # Prisma ORM
│   ├── schema.prisma               # 统一的schema（扩展）
│   ├── schema_unified.prisma       # 完整schema（参考）
│   ├── migrations/
│   └── seed.ts
├── scripts/                        # 脚本
│   ├── cleanup-smoke-data.ts
│   ├── data-health-report.ts
│   ├── smoke.ts
│   └── wait-for-db.ts
├── deploy/                         # 部署
│   └── aliyun/
├── shared/                         # 共享代码
│   ├── const.ts
│   ├── defaults.ts
│   ├── schema.ts
│   ├── types/                     # 共享类型定义（新增）
│   │   ├── knowledge.ts
│   │   ├── company.ts
│   │   ├── agent.ts
│   │   └── content.ts
│   └── utils.ts
├── docker-compose.yml
├── docker-compose.prod.yml
├── Dockerfile
├── Makefile
├── package.json
├── pnpm-lock.yaml
├── tsconfig.json
├── vite.config.ts
├── components.json
├── PROJECT_FUSION_PLAN.md         # 融合方案
├── PROJECT_STRUCTURE.md           # 本文档
├── API_SPECIFICATION.md           # API规范
└── ...
```

## 模块职责说明

### 1. 前端模块（client/）

**原有模块（保留）：**

- valuation/ - 财务估值相关组件
- analysis/ - 分析相关组件

**新增模块：**

- knowledge/ - 知识管理组件
  - ArticleList - 文章列表
  - ArticleDetail - 文章详情
  - DocumentManager - 文档管理
  - TagManager - 标签管理
  - CategoryManager - 分类管理
  - SearchPanel - 搜索面板

- company/ - 企业研究组件
  - CompanyList - 企业列表
  - CompanyDetail - 企业详情
  - ResearchWizard - 研究向导
  - AnalysisReport - 分析报告
  - ExcelUploader - Excel上传

- agent/ - 智能体组件
  - AgentList - 智能体列表
  - AgentDetail - 智能体详情
  - TaskMonitor - 任务监控
  - AgentConfig - 智能体配置

- content/ - 内容创作组件
  - ContentStudio - 内容工作室
  - HotspotDashboard - 热点看板
  - ArticleEditor - 文章编辑器
  - PodcastEditor - 播客编辑器

### 2. 后端模块（server/）

**原有服务（保留）：**

- valuationService.ts
- analysisOrchestrator.ts
- knowledgeAssistant.ts

**新增服务：**

**知识管理服务（services/knowledge/）：**

- articleService.ts - 文章CRUD
- tagService.ts - 标签管理
- categoryService.ts - 分类管理
- searchService.ts - 搜索服务
- dataSourceService.ts - 数据源管理

**企业研究服务（services/company/）：**

- companyService.ts - 企业CRUD
- companyAnalysisService.ts - 企业分析
- researchService.ts - 研究流程
- bizRetriever.ts - 工商信息检索

**智能体服务（services/agent/）：**

- agentService.ts - 智能体管理
- agentTaskService.ts - 任务管理
- informationRadarAgent.ts - 信息雷达
- seniorEditorAgent.ts - 高级编辑
- seniorWriterAgent.ts - 高级写作
- seniorProofreaderAgent.ts - 高级校对
- podcastPlannerAgent.ts - 播客策划
- podcastWriterAgent.ts - 播客写作
- xiaohongshuAgent.ts - 小红书内容

**内容创作服务（services/content/）：**

- hotspotService.ts - 热点识别
- contentService.ts - 内容管理
- podcastService.ts - 播客管理

**数据采集服务（services/collection/）：**

- wechatCrawler.ts - 微信爬虫
- crawlerService.ts - 爬虫服务
- schedulerService.ts - 调度服务

### 3. Python微服务（python-services/）

**enterprise-research/** - 企业研究微服务

- 封装企业分析agent的核心功能
- 提供REST API供Node.js调用
- 处理Excel批量处理、Bocha搜索、Rerank等

**wechat-crawler/** - 微信公众号爬虫微服务

- 封装公众号文章获取成库的功能
- 提供REST API供Node.js调用
- 处理定时任务、文章爬取、分类等

**agent-system/** - 智能体系统微服务

- 封装new_biotech_agent_system的功能
- 提供REST API供Node.js调用
- 处理多智能体协作、内容生成等

**shared/** - Python共享库

- 数据库连接
- LLM客户端
- 通用工具函数

## 数据流向

```
前端应用
  │
  ├─→ Node.js API (主后端)
  │     │
  │     ├─→ 直接处理 (估值、知识管理等)
  │     │     │
  │     │     └─→ PostgreSQL
  │     │
  │     └─→ 调用Python微服务
  │           │
  │           ├─→ enterprise-research (企业研究)
  │           ├─→ wechat-crawler (公众号爬虫)
  │           └─→ agent-system (智能体系统)
  │                 │
  │                 └─→ PostgreSQL (共享数据库)
  │
  └─→ 实时更新 (WebSocket)
```

## 部署架构

```
┌─────────────────────────────────────────────────────────┐
│                     Nginx (网关)                      │
└─────────────────────────────────────────────────────────┘
                        │
        ┌───────────────┼───────────────┐
        ▼               ▼               ▼
┌─────────────┐ ┌─────────────┐ ┌─────────────┐
│   Node.js   │ │ Python Svc1 │ │ Python Svc2 │
│   Backend   │ │ (Enterprise) │ │  (WeChat)   │
└─────────────┘ └─────────────┘ └─────────────┘
        │               │               │
        └───────────────┼───────────────┘
                        ▼
                ┌─────────────┐
                │  PostgreSQL  │
                └─────────────┘
                        │
                        ▼
                ┌─────────────┐
                │   Redis     │
                └─────────────┘
```

## 开发指南

### 1. 新增功能开发

1. 确定功能属于哪个模块
2. 设计数据模型（如需）
3. 实现后端服务
4. 实现API路由
5. 实现前端组件
6. 编写测试

### 2. Python微服务开发

1. 在对应微服务目录中开发
2. 确保通过REST API暴露功能
3. 使用共享数据库
4. 编写Dockerfile
5. 更新docker-compose.yml

### 3. 数据库变更

1. 修改prisma/schema.prisma
2. 运行 `pnpm db:generate`
3. 创建migration: `pnpm db:migrate`
4. 更新相关类型定义
