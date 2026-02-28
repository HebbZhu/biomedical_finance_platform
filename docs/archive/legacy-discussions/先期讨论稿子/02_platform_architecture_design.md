# 文档二：平台架构设计文档 v2.0

**版本**: 2.0
**状态**: 初稿
**负责人**: Manus AI

## 1. 概述

本文档是《文档一：平台战略与产品需求文档》的技术实现蓝图。它将战略需求转化为具体的、可执行的系统架构设计，为后续所有技术规范、服务开发和项目实施提供最高级别的指导。

本架构的核心设计思想是**“平台优先、服务沉淀、应用生长”**，旨在构建一个健壮、可扩展、面向未来的技术生态系统，以支撑公司长期的业务发展战略。

## 2. 架构设计原则

- **微服务架构 (Microservices)**: 平台由一系列高内聚、低耦合的独立服务组成，每个服务都可独立开发、部署和扩展。
- **领域驱动设计 (DDD)**: 服务和模块的划分严格遵循业务领域边界，确保技术架构与业务模型的一致性。
- **API 优先 (API-First)**: 所有服务间以及对外的交互都通过定义良好的、统一的 API 进行，实现前后端分离和跨团队协作。
- **可扩展性与弹性 (Scalability & Resilience)**: 架构必须能够水平扩展以应对负载增长，并通过冗余、熔断、降级等机制保证系统的高可用性。
- **安全性设计 (Security by Design)**: 安全是架构的内置属性，贯穿身份认证、权限控制、数据加密和网络隔离等各个层面。

## 3. 平台整体架构视图 (v2.0)

平台采用分层、面向服务的架构，包含展现层、应用层、核心服务层和数据持久化层，并引入了“开放数据平台”和“AI 计算层”作为跨领域的赋能平台。

```mermaid
graph TD
    subgraph A [用户/客户端]
        U1(浏览器/PC端)
        U2(移动端/App)
        U3(第三方应用)
    end

    subgraph B [统一接入层 (Gateway)]
        GW(API 网关)
    end

    subgraph C [展现层 (Presentation) - 微前端架构]
        Shell(主应用外壳)
        App1_FE(估值应用前端)
        App2_FE(监测应用前端)
        AppN_FE(应用N前端)
    end

    subgraph D [应用/功能层 (Application)]
        subgraph D1 [企业估值应用]
            App1_Service(估值服务)
        end
        subgraph D2 [个股监测应用]
            App2_Service(监测服务)
        end
        subgraph D3 [更多应用...]
            AppN_Service(应用N服务)
        end
    end

    subgraph G [AI 计算层 (AI Compute Layer)]
        direction LR
        Model1(财务预测模型)
        Model2(市场情绪分析模型)
        ModelN(...更多模型)
    end

    subgraph E [核心服务层 (Core Services)]
        IAM(用户与身份服务)
        RBAC(权限管理服务)
        KB(知识库服务)
        Billing(计费订阅服务)
        Notify(通知服务)
    end

    subgraph H [开放数据平台 (Open Data Platform)]
        direction LR
        Adapter_API(API 适配器)
        Adapter_MCP(MCP 适配器)
        Adapter_Web(爬虫适配器)
        Orchestrator(数据编排引擎)
    end

    subgraph F [数据持久化层 (Persistence)]
        DB_PG(PostgreSQL)
        DB_Mongo(MongoDB)
        DB_Neo4j(Neo4j)
        DB_Redis(Redis)
        GPU_Cluster(GPU 服务器)
    end

    %% 连接关系
    U1 & U2 & U3 --> GW
    GW --> Shell
    Shell --> App1_FE & App2_FE & AppN_FE

    App1_FE & App2_FE & AppN_FE --> GW
    GW --> App1_Service & App2_Service & AppN_Service

    App1_Service & App2_Service & AppN_Service --> IAM & RBAC & KB & Billing & Notify
    App1_Service & App2_Service & AppN_Service --> G
    App1_Service & App2_Service & AppN_Service --> H

    G --> KB & H
    G --> GPU_Cluster

    IAM & RBAC & Billing --> DB_PG
    KB --> DB_Mongo & DB_Neo4j
    H --> DB_Redis

    classDef layer fill:#f9f9f9,stroke:#333,stroke-width:2px;
    class A,B,C,D,E,F,G,H layer;
```

## 4. 各层/平台详细设计

### 4.1 展现层 (Presentation Layer)

- **架构**: 采用**微前端 (Micro-Frontends)** 架构。一个主应用 (Shell) 负责提供通用的页面布局、导航、用户状态等，各个业务功能（如企业估值、个股监测）作为独立的子应用被动态加载。
- **价值**: 确保前端项目的长期可维护性和团队的独立开发能力。未来增加新功能时，只需开发一个新的前端子应用，而无需修改庞大的单体项目。

### 4.2 应用层 (Application Layer)

- **定位**: 包含具体的、面向终端用户的业务逻辑。每个应用（如 A-01 企业估值）都是一个或多个微服务的组合。
- **职责**: 负责编排和调用核心服务、AI 计算层和数据平台，以完成特定的业务流程，并通过 API 向前端提供数据。

### 4.3 核心服务层 (Core Services Layer)

- **定位**: 平台的心脏，提供所有应用可共享的、与具体业务无关的通用能力。
- **职责**: 沉淀公司的核心数字资产和能力，是平台价值的集中体现。具体服务见 PRD。

### 4.4 开放数据平台 (ODP)

- **定位**: 平台的数据“输入中枢”，一个可插拔、可扩展的开放数据集成平台。
- **核心组件**:
  - **适配器 (Adapter)**: 定义标准接口，将不同类型的数据源（API, MCP, Skill, 爬虫, 文件）封装成统一的、可被平台识别的“数据插件”。
  - **编排引擎 (Orchestrator)**: 允许通过工作流配置，将多个适配器串联或并联，执行复杂的数据采集、清洗、转换 (ETL) 任务。

### 4.5 AI 计算层 (AI Compute Layer)

- **定位**: 平台的“大脑”，为未来的算法、小模型、深度学习模型提供专用的、高性能的计算环境。
- **核心组件**:
  - **模型即服务 (Model-as-a-Service)**: 将算法模型打包成标准的、可通过 API 调用的微服务，与应用逻辑解耦。
  - **统一计算接口**: 上层应用通过统一的 API 调用模型服务，无需关心模型的部署和硬件细节。
  - **异构资源支持**: 可独立部署在带 GPU 的服务器集群上，满足计算密集型任务的需求。

### 4.6 数据持久化层 (Persistence Layer)

- **策略**: 采用**混合持久化 (Polyglot Persistence)** 策略，根据数据特性选择最合适的存储技术。
  - **PostgreSQL**: 存储用户、权限、订单等结构化关系数据。
  - **MongoDB**: 存储知识库中的半结构化文档、报告等。
  - **Neo4j**: 存储医药知识图谱，如“疾病-靶点-药物”的复杂关系。
  - **Redis**: 用于 API 网关缓存、任务队列、分布式锁等。

## 5. 技术选型总览

| 领域         | 技术栈                                                                     |
| :----------- | :------------------------------------------------------------------------- |
| **前端**     | React, TypeScript, Redux, Vite, Ant Design, qiankun (微前端框架)           |
| **后端**     | Python, FastAPI, SQLAlchemy, Pydantic                                      |
| **数据库**   | PostgreSQL, MongoDB, Neo4j, Redis                                          |
| **消息队列** | RabbitMQ / Kafka (用于服务间异步通信)                                      |
| **DevOps**   | Docker, Kubernetes, Jenkins/GitHub Actions, Prometheus, Grafana, ELK Stack |
| **API 网关** | Kong / Traefik                                                             |

## 6. 总结

该 v2.0 架构是一个为“生长”而设计的架构。它通过明确的分层、服务的解耦以及对 ODP 和 AI 计算层的战略性投入，确保了平台在未来能够灵活、高效地集成新功能、新数据和新算法，从而支撑您构建一个完整的生物医药投资平台生态的宏大愿景。
