# 生物医药AI原生智能平台：统一架构设计

**文档状态**: 草稿
**版本**: 1.0
**作者**: Manus AI
**日期**: 2026年02月23日

---

## 1. 架构设计原则

本统一架构设计严格遵循以下五大核心原则，以确保平台的前瞻性、健壮性与可扩展性：

1.  **AI原生 (AI-Native)**: AI不是“附加功能”，而是整个平台的“核心驱动力”。所有设计都围绕如何更高效地获取、处理、流动和应用数据与智能展开。
2.  **领域驱动设计 (Domain-Driven Design, DDD)**: 架构的划分严格对齐生物医药情报与分析的核心业务领域，确保“高内聚、低耦合”。
3.  **服务化与微服务 (Service-oriented & Microservices)**: 平台由一系列独立的、可独立部署和扩展的微服务组成，通过清晰的API边界进行通信。
4.  **数据与服务分离 (Data & Service Separation)**: 统一的数据底座与上层的业务服务分离，确保数据资产的统一管理和长期价值。
5.  **不可变基础设施 (Immutable Infrastructure)**: 所有的基础设施和部署单元（容器）都应该是不可变的，任何变更都通过创建新版本来实现，确保环境的一致性和可预测性。

---

## 2. 总体架构蓝图 (C4-L1: 系统上下文图)

在最高层次的抽象上，我们的平台与外部世界进行交互。这张图清晰地定义了系统的边界和核心输入/输出。

```mermaid
C4Context
  title 系统上下文图 (System Context Diagram)

  Person(analyst, "投资分析师/战略经理/科学家", "核心用户")
  System_Ext(fda, "监管机构 (FDA, EMA, NMPA)", "自动化监控数据源")
  System_Ext(news, "新闻/社交媒体", "AI抽取要素源")
  System_Ext(doc, "文献/专利/会议", "AI抽取要素源")

  System(platform, "生物医药AI原生智能平台", "提供从数据到洞察的端到端决策支持")

  Rel(analyst, platform, "使用")
  Rel(platform, fda, "采集数据")
  Rel(platform, news, "采集数据")
  Rel(platform, doc, "采集数据")
```

---

## 3. 容器架构图 (C4-L2: 容器图)

进入系统内部，平台由一系列协同工作的“容器”（在我们的语境下主要是微服务和数据存储系统）组成。这张图展示了系统的主要组成部分及其相互关系。

```mermaid
C4Container
  title 容器图 (Container Diagram)

  Person(analyst, "平台用户")

  System_Boundary(platform, "生物医药AI原生智能平台") {
    Container(frontend, "前端应用 (React)", "SPA", "提供用户交互界面")
    Container(gateway, "API网关 (Spring Cloud Gateway/Kong)", "Nginx", "路由、认证、限流")

    System_Boundary(engine, "统一知识引擎") {
      Container(collector, "多源内容采集服务", "Python, FastAPI", "负责从外部采集原始数据")
      Container(parser, "多模态内容解析服务", "Python, FastAPI", "负责解析PDF, Word, 视频等")
      Container(pipeline, "知识提取与标准化流水线", "Python, Celery", "负责NER, 关系识别, 标准化")
      Container(auditor, "人机结合审定服务", "Python, FastAPI", "提供知识审核后台API")
    }

    System_Boundary(core_services, "平台核心服务") {
      Container(knowledge_api, "统一知识服务", "Python, FastAPI", "提供知识的统一查询API")
      Container(valuation_svc, "智能估值服务", "Python, FastAPI", "提供RNPV估值计算")
      Container(research_svc, "企业研究服务", "Python, FastAPI", "提供自动化企业分析")
      Container(agent_svc, "智能体服务", "Python, FastAPI", "管理和调度分析任务")
    }

    System_Boundary(base_services, "平台基础服务") {
      Container(uac_svc, "用户与权限中心 (UAC)", "Python, FastAPI", "负责用户、角色、权限管理")
      Container(task_svc, "统一任务调度中心", "Python, FastAPI", "管理所有后台异步任务")
    }

    System_Boundary(data_foundation, "统一数据底座") {
      ContainerDb(postgres, "PostgreSQL", "关系型数据库", "存储结构化业务数据和知识")
      ContainerDb(neo4j, "Neo4j", "图数据库", "存储知识图谱")
      ContainerDb(minio, "MinIO", "对象存储", "存储所有原始和中间文件")
      ContainerDb(milvus, "Milvus", "向量数据库", "存储文本和图像的向量")
      ContainerDb(es, "Elasticsearch", "搜索引擎", "提供全文检索能力")
      ContainerDb(redis, "Redis", "缓存/消息队列", "用于缓存和任务队列")
    }
  }

  Rel(analyst, frontend, "使用 (HTTPS)")
  Rel(frontend, gateway, "API请求 (HTTPS)")
  Rel(gateway, uac_svc, "认证/授权")
  Rel(gateway, knowledge_api, "知识查询")
  Rel(gateway, valuation_svc, "估值请求")
  Rel(gateway, research_svc, "研究请求")
  Rel(gateway, agent_svc, "任务请求")

  Rel(collector, fda, "采集")
  Rel(collector, news, "采集")
  Rel(collector, doc, "采集")
  Rel(collector, minio, "写入原始文件")

  Rel(parser, minio, "读取原始文件")
  Rel(parser, minio, "写入中间文件")

  Rel(pipeline, minio, "读取中间文件")
  Rel(pipeline, neo4j, "读/写")
  Rel(pipeline, postgres, "写入待审核知识")

  Rel(auditor, postgres, "读/写")

  Rel(knowledge_api, postgres, "读取")
  Rel(knowledge_api, neo4j, "读取")
  Rel(knowledge_api, es, "读取")
  Rel(knowledge_api, milvus, "读取")

  Rel_Back(valuation_svc, knowledge_api, "调用")
  Rel_Back(research_svc, knowledge_api, "调用")
  Rel_Back(agent_svc, knowledge_api, "调用")

  Rel(task_svc, redis, "使用任务队列")
```

---

## 4. 核心数据流

1.  **知识获取流 (Ingestion Flow)**: 这是平台的数据生命线。
    - `多源内容采集服务`从外部世界获取原始数据（网页、文档、API），存入`MinIO`。
    - `多模态内容解析服务`被触发，将`MinIO`中的原始文件解析为纯文本或结构化文本，中间结果也存回`MinIO`。
    - `知识提取与标准化流水线`被触发，对解析后的文本进行NER、实体链接、关系提取，并将结果写入`PostgreSQL`的待审核区。
    - `人机结合审定服务`提供界面让专家审核，审核通过后，数据被正式写入`PostgreSQL`的生产区、`Neo4j`知识图谱、`Elasticsearch`搜索引擎和`Milvus`向量数据库。

2.  **知识应用流 (Application Flow)**: 这是平台的价值实现线。
    - 用户通过`前端应用`发起一个请求，例如“查看A公司的估值”。
    - 请求通过`API网关`进行路由和认证。
    - 请求被转发到`智能估值服务`。
    - `智能估值服务`为了获取计算所需的参数，向`统一知识服务`发起多个数据请求（如“获取A公司的所有管线”、“获取同类药物的临床成功率”）。
    - `统一知识服务`作为知识的“唯一出口”，根据请求类型，分别从`PostgreSQL`、`Neo4j`、`Elasticsearch`、`Milvus`中查询数据，并整合后返回给`智能估值服务`。
    - `智能估值服务`完成计算，并将结果返回给前端展示。

---

## 5. 设计决策与理由

- **为何以“统一知识引擎”为核心？** 这是为了解决AI原生应用最核心的问题：如何持续、高效、可靠地将现实世界的异构信息转化为机器可理解的知识。将这个过程独立成一个引擎，可以最大化地复用AI能力，并保证所有上层应用的数据来源一致性。

- **为何采用如此多样化的数据存储？** 因为“用合适的工具做合适的事”。关系型数据（业务逻辑）、图数据（实体关系）、向量数据（语义相似度）、文本数据（关键词搜索）、文件数据（原始凭证）各有其最适合的存储范式。强行用一种数据库解决所有问题，会在后期导致性能和功能上的巨大瓶颈。

- **为何将“统一知识服务”作为唯一出口？** 这是实现“数据与服务分离”的关键。它为上层业务服务提供了一个稳定的、与底层数据存储实现无关的接口。未来即使我们更换某个数据库（如将Milvus换成其他向量数据库），只要`统一知识服务`的API不变，上层应用就无需任何改动。

---

## 6. 关键微服务组件图 (C4-L3: 组件图)

为了进一步阐明核心服务的内部构造，我们深入到部分关键服务的组件层面。

### 6.1 统一知识服务 (knowledge-api)

这是所有知识查询的唯一入口，其内部由多个协同工作的组件构成，每个组件负责与一种特定的数据存储进行交互。

```mermaid
C4Component
  title 组件图: 统一知识服务 (knowledge-api)

  Container(knowledge_api, "统一知识服务", "Python, FastAPI") {
    Component(search_controller, "Search Controller", "处理所有搜索请求的API入口")
    Component(graph_controller, "Graph Controller", "处理所有图谱查询的API入口")
    Component(entity_controller, "Entity Controller", "处理实体增删改查的API入口")

    Component(query_orchestrator, "Query Orchestrator", "查询协调器", "将复杂查询分解并路由到合适的Repository")

    Component(es_repo, "Elasticsearch Repository", "封装对ES的查询逻辑")
    Component(milvus_repo, "Milvus Repository", "封装对Milvus的查询逻辑")
    Component(neo4j_repo, "Neo4j Repository", "封装对Neo4j的查询逻辑")
    Component(pg_repo, "PostgreSQL Repository", "封装对PG的查询逻辑")
  }

  ContainerDb(es, "Elasticsearch")
  ContainerDb(milvus, "Milvus")
  ContainerDb(neo4j, "Neo4j")
  ContainerDb(postgres, "PostgreSQL")

  Rel(search_controller, query_orchestrator, "调用")
  Rel(graph_controller, query_orchestrator, "调用")
  Rel(entity_controller, query_orchestrator, "调用")

  Rel(query_orchestrator, es_repo, "分发查询")
  Rel(query_orchestrator, milvus_repo, "分发查询")
  Rel(query_orchestrator, neo4j_repo, "分发查询")
  Rel(query_orchestrator, pg_repo, "分发查询")

  Rel(es_repo, es, "读/写")
  Rel(milvus_repo, milvus, "读/写")
  Rel(neo4j_repo, neo4j, "读/写")
  Rel(pg_repo, postgres, "读/写")
```

### 6.2 智能估值服务 (valuation-svc)

该服务封装了所有与rNPV估值相关的业务逻辑。

```mermaid
C4Component
  title 组件图: 智能估值服务 (valuation-svc)

  System_Ext(knowledge_api, "统一知识服务")

  Container(valuation_svc, "智能估值服务", "Python, FastAPI") {
    Component(project_controller, "Project Controller", "处理估值项目的CRUD API")
    Component(calculation_controller, "Calculation Controller", "处理估值计算和敏感性分析的API")
    Component(suggestion_controller, "Suggestion Controller", "处理参数建议的API")

    Component(valuation_engine, "Valuation Engine", "核心估值计算引擎", "执行rNPV模型的计算逻辑")
    Component(suggestion_provider, "Suggestion Provider", "参数建议提供者", "根据上下文生成参数建议")

    Component(knowledge_adapter, "Knowledge Adapter", "知识服务适配器", "调用统一知识服务的客户端")
  }

  Rel(project_controller, valuation_engine, "调用")
  Rel(calculation_controller, valuation_engine, "调用")
  Rel(suggestion_controller, suggestion_provider, "调用")

  Rel(suggestion_provider, knowledge_adapter, "获取数据")
  Rel(valuation_engine, knowledge_adapter, "获取数据")

  Rel(knowledge_adapter, knowledge_api, "API调用")
```
