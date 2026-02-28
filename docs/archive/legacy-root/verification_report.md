# 生物医药AI原生智能平台核查报告

## 核查范围与参考文档

**核查范围**：当前代码库的目录结构、微服务边界、API设计、数据模型和技术栈

**参考文档**：

- 整体架构与原则：`docs/ARCHITECTURE.md` 和 `docs/design-docs/CORE_BELIEFS.md`
- 统一架构设计：`docs/design-docs/DD-001-UNIFIED-ARCHITECTURE.md`
- 产品功能规格：`docs/product-specs/PS-001-PLATFORM-OVERVIEW.md`
- API设计规范：`project_docs/04_ENGINEERING/01_API_DESIGN_SPECIFICATION.md`
- 数据模型：`project_docs/03_TECHNOLOGY/03_UNIFIED_DATA_MODEL.md`
- 部署方案：`project_docs/04_ENGINEERING/02_DEPLOYMENT_ARCHITECTURE_AND_PLAN.md`

## 1. 目录结构核查

### 文档要求（来自 docs/ARCHITECTURE.md）

```
/docs/              # The single source of truth for all documentation (this folder)
/services/          # Contains the source code for each microservice
  /gateway/
  /uac-svc/
  /knowledge-api/
  /valuation-svc/
  /knowledge-engine/
/packages/          # Shared libraries and packages used by multiple services
  /common-utils/
  /database-models/
/infra/             # Infrastructure as Code (Terraform, Kubernetes manifests)
  /terraform/
  /kubernetes/
    /base/
    /overlays/
      /staging/
      /production/
```

### 当前代码库结构

```
/client/            # 前端应用
/server/            # 后端服务
/prisma/            # 数据库模型和迁移
/microservices/     # 微服务（有限的几个服务）
/docs/              # 文档
/project_docs/      # 项目文档
/deploy/            # 部署相关文件
/docker/            # Docker配置
/scripts/           # 脚本
/shared/            # 共享代码
```

### 问题与建议

**问题1**：目录结构与文档定义的Monorepo结构不一致

- 文档要求使用 `/services/` 目录存放微服务代码，但当前代码使用 `/server/` 和 `/microservices/` 目录
- 文档要求使用 `/packages/` 目录存放共享库，但当前代码使用 `/shared/` 目录
- 文档要求使用 `/infra/` 目录存放基础设施代码，但当前代码使用 `/deploy/` 和 `/docker/` 目录

**问题2**：微服务划分不完整

- 文档中定义的微服务（gateway, uac-svc, knowledge-api, valuation-svc, knowledge-engine）在当前代码库中没有明确的目录对应
- 当前的 `/microservices/` 目录只包含了 biotech-agent, company-analysis, wechat-crawler 等有限的服务

**建议修改方案**：

1. 重构目录结构，按照文档要求创建标准的Monorepo结构
2. 将现有的 `/server/` 目录拆分为多个微服务，分别放入 `/services/` 目录下对应的子目录
3. 将 `/shared/` 目录重命名为 `/packages/`，并按照功能模块化组织
4. 将 `/deploy/` 和 `/docker/` 目录整合到 `/infra/` 目录

## 2. 微服务边界核查

### 文档要求（来自 docs/ARCHITECTURE.md 和 docs/design-docs/DD-001-UNIFIED-ARCHITECTURE.md）

**核心微服务**：

- `uac-svc`：用户与权限中心，负责用户认证和权限管理
- `knowledge-api`：统一知识服务，提供知识查询API
- `valuation-svc`：估值服务，处理rNPV计算和估值项目
- `knowledge-engine`：知识引擎，编排数据采集和知识提取流水线
- `gateway`：API网关，路由所有外部流量

### 当前代码库微服务情况

**当前服务划分**：

- `server/`：后端服务（混合了多个服务的功能）
  - 包含了用户认证、知识查询、估值计算等多个功能
  - 没有明确的服务边界划分
- `microservices/`：包含了几个独立的服务
  - `biotech-agent`：生物技术智能体
  - `company-analysis`：企业分析服务
  - `wechat-crawler`：微信爬虫服务

### 问题与建议

**问题1**：微服务边界不清晰

- 当前代码将多个服务的功能混合在一个 `/server/` 目录中，没有按照文档定义的微服务边界进行拆分
- 缺少文档中定义的核心微服务，如 `gateway`, `uac-svc`, `knowledge-api`, `valuation-svc`, `knowledge-engine`

**问题2**：服务间通信机制不明确

- 当前代码没有明确的服务间通信机制，如API网关的实现
- 缺少服务发现和负载均衡的配置

**建议修改方案**：

1. 按照文档定义的微服务边界，将 `/server/` 目录拆分为多个独立的微服务
2. 实现API网关作为所有外部请求的唯一入口
3. 为每个微服务定义清晰的职责边界和API接口
4. 建立服务间通信的标准机制（如RESTful API或消息队列）

## 3. API设计规范核查

### 文档要求（来自 project_docs/04_ENGINEERING/01_API_DESIGN_SPECIFICATION.md）

**核心要求**：

- 版本化：所有API必须包含版本号，格式为 `/api/v{n}/`
- 资源导向：URL应表示资源，使用名词复数形式
- HTTP方法规范：严格按照HTTP方法的语义操作资源
- 标准响应格式：统一的成功/失败响应结构
- 分页、排序、过滤：支持统一的分页、排序和过滤参数

### 当前代码库API实现

**API实现情况**：

- `server/routes.ts`：定义了API路由
- `server/routes/`：包含了多个路由文件，如 `companies.ts`, `drugs.ts`, `knowledge-graph.ts` 等
- `client/lib/api.ts`：前端API客户端

### 问题与建议

**问题1**：API版本化不完整

- 当前API路由没有统一的版本前缀 `/api/v1/`
- 路由路径格式不一致

**问题2**：响应格式不统一

- 缺少统一的成功/失败响应结构
- 错误处理机制不标准化

**问题3**：缺少API网关

- 没有实现文档中要求的API网关作为所有外部请求的唯一入口

**建议修改方案**：

1. 统一API路由格式，添加版本前缀 `/api/v1/`
2. 实现统一的响应格式，包括成功和失败的标准结构
3. 实现API网关服务，作为所有外部请求的唯一入口
4. 为所有API端点添加适当的分页、排序和过滤支持

## 4. 数据模型核查

### 文档要求（来自 project_docs/03_TECHNOLOGY/03_UNIFIED_DATA_MODEL.md）

**核心数据模型**：

- PostgreSQL：存储结构化业务数据和核心知识实体
- Neo4j：存储知识图谱和实体关系
- Elasticsearch：提供全文检索能力
- Milvus：存储向量表示，支持语义相似度计算
- MinIO：存储原始和处理后的文档

**核心数据表**：

- `documents`：存储采集到的原始文档信息
- `entities_pending_audit`：知识提取流水线产出的待审核实体
- `drugs`：药物表
- `companies`：公司表
- `clinical_trials`：临床试验表
- `valuation_projects`：估值项目表
- `valuation_parameters`：估值项目参数表

### 当前代码库数据模型实现

**数据模型实现情况**：

- `prisma/schema.prisma`：定义了数据库模型
- `prisma/migrations/`：包含了数据库迁移文件
- 使用了PostgreSQL作为主要数据库
- 缺少Neo4j、Elasticsearch、Milvus等其他数据存储的配置和实现

### 问题与建议

**问题1**：数据模型不完整

- 虽然使用了Prisma ORM，但数据模型与文档要求的统一数据模型不完全一致
- 缺少Neo4j、Elasticsearch、Milvus等其他数据存储的实现

**问题2**：数据同步机制缺失

- 没有实现文档要求的事务性发件箱模式，用于在不同数据存储之间同步数据

**问题3**：知识图谱功能未实现

- 虽然有 `knowledge-graph.ts` 路由文件，但缺少Neo4j数据库的配置和实现

**建议修改方案**：

1. 完善Prisma数据模型，确保与文档要求的统一数据模型一致
2. 添加Neo4j、Elasticsearch、Milvus等其他数据存储的配置和实现
3. 实现事务性发件箱模式，确保不同数据存储之间的数据同步
4. 实现知识图谱功能，包括实体关系的存储和查询

## 5. 依赖与技术栈核查

### 文档要求（来自 docs/design-docs/CORE_BELIEFS.md 和 docs/design-docs/DD-001-UNIFIED-ARCHITECTURE.md）

**核心技术栈要求**：

- 前端：React, TypeScript
- 后端：Python, FastAPI
- 数据存储：PostgreSQL, Neo4j, Elasticsearch, Milvus, MinIO
- 容器化：Docker, Kubernetes
- 消息队列：Redis, Kafka
- 部署：Kubernetes, Helm, CI/CD

**核心信念**：

- AI原生：AI不是附加功能，而是整个平台的核心驱动力
- 领域驱动设计：架构划分严格对齐生物医药情报与分析的核心业务领域
- 服务化与微服务：平台由一系列独立的、可独立部署和扩展的微服务组成
- 数据与服务分离：统一的数据底座与上层的业务服务分离
- 不可变基础设施：所有的基础设施和部署单元都是不可变的
- 偏好成熟稳定技术：优先选择成熟、稳定、文档完善的技术

### 当前代码库技术栈实现

**技术栈实现情况**：

- 前端：React 19.2.1, TypeScript 5.6.3, Tailwind CSS 4.1.14
- 后端：Node.js, Express, TypeScript
- 数据库：PostgreSQL (通过Prisma ORM)
- 容器化：Docker, Docker Compose
- 其他：Redis

### 问题与建议

**问题1**：后端技术栈与文档要求不符

- 文档要求使用Python和FastAPI，但当前代码使用Node.js和Express
- 这是一个重大的技术栈差异，需要评估迁移成本

**问题2**：缺少部分核心技术组件

- 缺少Neo4j、Elasticsearch、Milvus等数据存储的实现
- 缺少Kafka等消息队列的实现
- 缺少Kubernetes部署配置

**问题3**：AI原生能力不足

- 当前代码库中的AI能力有限，主要集中在有限的几个微服务中
- 缺少统一的知识提取和处理流水线

**建议修改方案**：

1. 评估后端技术栈迁移的可行性和成本
   - 选项1：继续使用Node.js和Express，但按照文档要求重构架构
   - 选项2：逐步迁移到Python和FastAPI，与文档要求保持一致

2. 补充缺失的技术组件
   - 添加Neo4j、Elasticsearch、Milvus等数据存储的配置和实现
   - 添加Kafka等消息队列的实现
   - 添加Kubernetes部署配置

3. 增强AI原生能力
   - 实现统一的知识提取和处理流水线
   - 增强智能估值服务的AI能力
   - 实现多模态内容解析服务

## 6. 总体评估与建议

### 总体评估

当前代码库与文档要求的标准架构存在较大差异，主要体现在：

1. 目录结构不符合Monorepo标准
2. 微服务边界不清晰
3. API设计不规范
4. 数据模型不完整
5. 技术栈与文档要求不符

### 建议的修改策略

**短期修改（1-2周）**：

1. 重构目录结构，按照文档要求创建标准的Monorepo结构
2. 统一API设计规范，实现标准的响应格式和错误处理
3. 完善Prisma数据模型，确保与文档要求一致

**中期修改（2-4周）**：

1. 拆分后端服务，按照文档要求创建独立的微服务
2. 实现API网关，作为所有外部请求的唯一入口
3. 添加Neo4j、Elasticsearch等数据存储的配置和实现

**长期修改（1-2个月）**：

1. 评估后端技术栈迁移的可行性
2. 实现完整的知识提取和处理流水线
3. 完善Kubernetes部署配置和CI/CD流程
4. 增强AI原生能力，实现文档中要求的智能功能

### 结论

当前代码库需要进行全面的重构，以与文档要求的标准架构对齐。建议按照上述修改策略，分阶段进行重构，确保代码库逐渐符合文档定义的架构和设计规范。

---

**核查完成时间**：2026年02月23日
**核查人员**：AI Assistant
