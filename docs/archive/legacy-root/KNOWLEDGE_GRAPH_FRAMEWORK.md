# 生物医药智能平台 - 知识图谱能力框架

## 概述

本文档定义生物医药智能平台的知识图谱能力框架，为后续的知识图谱功能开发提供指导。

---

## 知识图谱定位

知识图谱是平台的核心基础设施之一，用于：

- 整合生物医药领域的实体和关系
- 支持智能检索和推理
- 为企业分析、财务估值、内容创作提供知识支撑
- 可视化展示知识网络

---

## 核心概念

### 实体类型 (Entity Types)

```typescript
// 生物医药领域核心实体
enum EntityType {
  COMPANY = "company", // 企业
  DRUG = "drug", // 药物
  TARGET = "target", // 靶点
  DISEASE = "disease", // 疾病
  INDICATION = "indication", // 适应症
  RESEARCHER = "researcher", // 研究者
  INSTITUTION = "institution", // 机构
  PATENT = "patent", // 专利
  CLINICAL_TRIAL = "clinical_trial", // 临床试验
  PUBLICATION = "publication", // 文献
  ARTICLE = "article", // 文章
  NEWS = "news", // 新闻
  INVESTOR = "investor", // 投资方
  REGULATION = "regulation", // 法规
}
```

### 关系类型 (Relation Types)

```typescript
// 实体间的关系
enum RelationType {
  DEVELOPS = "develops", // 企业开发药物
  TARGETS = "targets", // 药物靶向靶点
  TREATS = "treats", // 药物治疗疾病
  INVESTS_IN = "invests_in", // 投资方投资企业
  COLLABORATES_WITH = "collaborates_with", // 企业合作
  PUBLISHED_BY = "published_by", // 文献/专利由机构发布
  CONDUCTED_BY = "conducted_by", // 临床试验由企业开展
  WORKS_AT = "works_at", // 研究者在机构工作
  REFERENCES = "references", // 文献引用
  MENTIONS = "mentions", // 文章提及实体
  REGULATES = "regulates", // 法规监管
}
```

---

## 技术架构

### 整体架构图

```
┌─────────────────────────────────────────────────────────┐
│                    应用层 (Application)                    │
│  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐  │
│  │企业研究  │ │财务估值  │ │智能检索  │ │可视化    │  │
│  └──────────┘ └──────────┘ └──────────┘ └──────────┘  │
└─────────────────────────────────────────────────────────┘
                            ↓
┌─────────────────────────────────────────────────────────┐
│                   知识图谱服务层                            │
│  ┌───────────────────────────────────────────────────┐  │
│  │  Graph API (REST + GraphQL)                        │  │
│  └───────────────────────────────────────────────────┘  │
│  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐  │
│  │实体管理  │ │关系管理  │ │推理引擎  │ │索引服务  │  │
│  └──────────┘ └──────────┘ └──────────┘ └──────────┘  │
└─────────────────────────────────────────────────────────┘
                            ↓
┌─────────────────────────────────────────────────────────┐
│                   存储层 (Storage)                         │
│  ┌──────────────────┐  ┌──────────────────┐            │
│  │  图数据库        │  │  向量数据库      │            │
│  │  (Neo4j/Nebula)  │  │  (Chroma/Qdrant) │            │
│  └──────────────────┘  └──────────────────┘            │
│  ┌───────────────────────────────────────────────────┐  │
│  │              PostgreSQL (元数据)                    │  │
│  └───────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────┘
```

### 核心组件

#### 1. 图数据库选择

**方案**: Neo4j (社区版) 或 NebulaGraph

**理由**:

- Neo4j: 成熟稳定，生态丰富，Cypher查询语言易学
- NebulaGraph: 高性能，适合大规模图数据

**初步选择**: Neo4j (易于上手，社区支持好)

#### 2. 向量数据库

**方案**: Chroma (轻量级) 或 Qdrant (生产级)

**初步选择**: Chroma (开发阶段) → Qdrant (生产阶段)

---

## 数据模型设计

### 实体数据模型

```prisma
model KnowledgeEntity {
  id          String   @id @default(cuid())
  tenantId    String
  type        EntityType
  name        String
  alias       String[]
  description String?
  properties  Json     // 实体属性（灵活存储）
  source      String?  // 数据来源
  sourceId    String?  // 来源ID
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt

  // 关系
  outRelations KnowledgeRelation[] @relation("OutRelation")
  inRelations  KnowledgeRelation[] @relation("InRelation")

  @@index([tenantId, type])
  @@index([tenantId, name])
}

model KnowledgeRelation {
  id        String       @id @default(cuid())
  tenantId  String
  type      RelationType
  fromId    String
  from      KnowledgeEntity @relation("OutRelation", fields: [fromId], references: [id])
  toId      String
  to        KnowledgeEntity @relation("InRelation", fields: [toId], references: [id])
  properties Json         // 关系属性
  weight    Float        @default(1.0) // 关系权重
  source    String?
  sourceId  String?
  createdAt DateTime     @default(now())
  updatedAt DateTime     @updatedAt

  @@index([tenantId, type])
  @@index([fromId])
  @@index([toId])
}
```

---

## 核心功能模块

### 1. 知识抽取模块 (Knowledge Extraction)

**功能**:

- 从文章、文献、新闻中自动抽取实体
- 识别实体间的关系
- 实体对齐与消歧
- 批量知识导入

**技术栈**:

- LLM (GPT-4, Claude 3) 用于实体关系抽取
- spaCy / HanLP 用于NLP预处理
- 规则引擎用于结构化数据抽取

### 2. 知识检索模块 (Knowledge Retrieval)

**功能**:

- 实体搜索（模糊匹配、同义词）
- 路径查询（两个实体间的关联路径）
- 子图查询（某实体的关联网络）
- 向量相似度检索

**API示例**:

```typescript
// 搜索实体
GET /api/v1/kg/entities?search=恒瑞&type=company

// 查询实体关联
GET /api/v1/kg/entities/:id/relations

// 路径查询
GET /api/v1/kg/path?from=entity1&to=entity2
```

### 3. 知识推理模块 (Knowledge Inference)

**功能**:

- 基于规则的推理
- 基于图算法的推理（PageRank、社区发现）
- 潜在关系发现
- 知识补全

**推理规则示例**:

```
如果: A开发B, B靶向C, C与D相关
那么: A与D相关 (间接关联)
```

### 4. 知识可视化模块 (Knowledge Visualization)

**功能**:

- 知识图谱交互式展示
- 节点筛选与过滤
- 关系高亮
- 时间轴展示知识演化
- 导出为图片/SVG

**技术栈**:

- D3.js / ECharts / G6
- React Flow (用于编辑)

---

## API设计

### RESTful API

```typescript
// 实体管理
POST   /api/v1/kg/entities              // 创建实体
GET    /api/v1/kg/entities              // 搜索实体
GET    /api/v1/kg/entities/:id          // 获取实体详情
PUT    /api/v1/kg/entities/:id          // 更新实体
DELETE /api/v1/kg/entities/:id          // 删除实体

// 关系管理
POST   /api/v1/kg/relations             // 创建关系
GET    /api/v1/kg/relations             // 搜索关系
DELETE /api/v1/kg/relations/:id         // 删除关系

// 图查询
GET    /api/v1/kg/entities/:id/neighbors // 获取邻居
GET    /api/v1/kg/path                   // 路径查询
GET    /api/v1/kg/subgraph               // 子图查询

// 知识抽取
POST   /api/v1/kg/extract                // 从文本中抽取知识
POST   /api/v1/kg/batch-import           // 批量导入
```

### GraphQL API (可选)

```graphql
type Query {
  entity(id: ID!): KnowledgeEntity
  entities(search: String, type: EntityType): [KnowledgeEntity!]!
  path(from: ID!, to: ID!): [KnowledgeRelation!]!
  subgraph(centerId: ID!, depth: Int!): Subgraph!
}

type Mutation {
  createEntity(input: CreateEntityInput!): KnowledgeEntity!
  createRelation(input: CreateRelationInput!): KnowledgeRelation!
  extractKnowledge(text: String!): ExtractionResult!
}
```

---

## 实施路线图

### 阶段一：基础架构 (2周)

- [ ] 搭建图数据库 (Neo4j)
- [ ] 设计并创建数据模型
- [ ] 实现基础CRUD API
- [ ] 实现简单的知识可视化

### 阶段二：知识抽取 (2-3周)

- [ ] 实现基于LLM的实体抽取
- [ ] 实现关系抽取
- [ ] 实现实体对齐
- [ ] 实现批量导入功能

### 阶段三：知识检索与推理 (2周)

- [ ] 实现高级检索功能
- [ ] 实现路径查询
- [ ] 实现基础推理规则
- [ ] 集成向量检索

### 阶段四：可视化与优化 (2周)

- [ ] 完善知识图谱可视化
- [ ] 性能优化
- [ ] 知识图谱与其他模块集成
- [ ] 文档与测试

---

## 与其他模块的集成

### 1. 与知识管理模块集成

- 自动从文章中抽取知识
- 文章与知识图谱实体关联
- 基于知识图谱的文章推荐

### 2. 与企业研究模块集成

- 企业知识图谱构建
- 企业关联分析
- 竞争关系图谱

### 3. 与财务估值模块集成

- 药物研发管线知识图谱
- 适应症市场分析
- 投资关系图谱

### 4. 与智能体模块集成

- 为Agent提供知识检索能力
- 基于知识图谱的推理
- Agent执行过程知识沉淀

---

## 技术栈建议

### 后端

- Node.js + TypeScript
- Neo4j Driver (官方)
- ChromaDB / Qdrant
- LangChain (用于知识抽取)

### 前端

- React 19
- D3.js / ECharts / AntV G6
- React Flow (可选，用于编辑)

---

## 总结

知识图谱是生物医药智能平台的核心基础设施，通过整合领域知识、支持智能检索和推理，为各个业务模块提供强大的知识支撑。本框架为后续开发提供了完整的指导。
