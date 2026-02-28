# 生物医药AI原生智能平台：统一数据模型

**文档状态**: 草稿
**版本**: 1.1 (内容扩充版)
**作者**: Manus AI
**日期**: 2026年02月23日

---

## 1. 设计哲学

本统一数据模型旨在为平台的四大存储系统（PostgreSQL, Neo4j, Elasticsearch, Milvus）提供一个清晰、一致、可扩展的蓝图。我们的设计哲学是“**为合适的任务选择合适的工具**”，并确保不同系统间的数据能够高效、可靠地同步和关联。

- **PostgreSQL (关系型数据)**: 作为结构化业务数据和核心知识实体的“事实来源 (Source of Truth)”。它负责存储需要强一致性、事务支持和复杂查询的规范化数据。
- **Neo4j (图数据)**: 负责存储和查询实体之间的复杂关系网络，是知识图谱探索和关系推理的核心。
- **Elasticsearch (搜索引擎)**: 提供强大的全文检索、多维度筛选和聚合分析能力，是平台统一搜索功能的基石。
- **Milvus (向量数据库)**: 存储所有需要进行语义相似度计算的对象的向量表示（Embeddings），驱动AI驱动的推荐和链接功能。

---

## 2. PostgreSQL 关系型数据模型 (DDL)

以下是核心业务表的SQL DDL定义，使用PostgreSQL语法。

### 2.1 知识引擎与文档表

```sql
-- 存储采集到的原始文档信息
CREATE TABLE documents (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    source_url TEXT UNIQUE, -- 文档来源URL
    source_type VARCHAR(50) NOT NULL, -- 如: 'fda', 'news', 'pubmed'
    title TEXT,
    content_path TEXT NOT NULL, -- 指向MinIO中原始/解析后文件的路径
    status VARCHAR(20) NOT NULL DEFAULT 'pending', -- 'pending', 'parsing', 'parsed', 'extracting', 'done', 'failed'
    collected_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    parsed_at TIMESTAMPTZ,
    error_message TEXT
);

-- 知识提取流水线产出的待审核实体
CREATE TABLE entities_pending_audit (
    id BIGSERIAL PRIMARY KEY,
    document_id UUID NOT NULL REFERENCES documents(id),
    entity_type VARCHAR(50) NOT NULL, -- 'drug', 'company', 'disease'
    entity_name TEXT NOT NULL,
    properties JSONB, -- 提取出的属性，如药物的剂型
    source_text TEXT, -- 实体在原文中的片段
    confidence_score REAL, -- AI给出的置信度
    status VARCHAR(20) NOT NULL DEFAULT 'pending', -- 'pending', 'approved', 'rejected'
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    audited_by UUID REFERENCES users(id),
    audited_at TIMESTAMPTZ
);
```

### 2.2 核心知识实体表

这些是经过审核后，进入生产知识库的核心实体。

```sql
-- 药物表
CREATE TABLE drugs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    primary_name VARCHAR(255) NOT NULL UNIQUE, -- 药物主名称
    aliases TEXT[], -- 别名
    drug_type VARCHAR(50), -- 'small_molecule', 'antibody', 'cell_therapy'
    description TEXT,
    structure TEXT, -- 化学结构式 (SMILES/MOL)
    mechanism_of_action TEXT, -- 作用机理
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 公司表
CREATE TABLE companies (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(255) NOT NULL UNIQUE,
    stock_code VARCHAR(20),
    description TEXT,
    country VARCHAR(50),
    website TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 临床试验表
CREATE TABLE clinical_trials (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    nct_id VARCHAR(50) UNIQUE, -- ClinicalTrials.gov ID
    title TEXT NOT NULL,
    status VARCHAR(50), -- 'recruiting', 'completed', 'terminated'
    phase VARCHAR(20), -- 'Phase 1', 'Phase 2', 'Phase 3'
    start_date DATE,
    completion_date DATE,
    primary_endpoint TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

### 2.3 智能估值应用表

```sql
-- 估值项目表
CREATE TABLE valuation_projects (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_name VARCHAR(255) NOT NULL,
    user_id UUID NOT NULL REFERENCES users(id),
    drug_id UUID REFERENCES drugs(id),
    company_id UUID REFERENCES companies(id),
    status VARCHAR(20) NOT NULL DEFAULT 'draft', -- 'draft', 'completed', 'archived'
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 估值项目参数表 (采用EAV模型以获得灵活性)
CREATE TABLE valuation_parameters (
    id BIGSERIAL PRIMARY KEY,
    project_id UUID NOT NULL REFERENCES valuation_projects(id) ON DELETE CASCADE,
    parameter_key VARCHAR(100) NOT NULL, -- 如: 'market_size', 'clinical_phase2_success_rate'
    parameter_value JSONB NOT NULL, -- 可以存储数字、字符串、或更复杂的结构如带有信源的数值
    last_updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE(project_id, parameter_key)
);
```

---

## 3. Neo4j 图数据模型

- **节点标签 (Node Labels)**:
  - `:Drug` (Properties: `id`, `name`, `type`)
  - `:Company` (Properties: `id`, `name`, `country`)
  - `:Disease` (Properties: `id`, `name`)
  - `:Target` (Properties: `id`, `name`, `pathway`)
  - `:Trial` (Properties: `id`, `nct_id`, `phase`, `status`)
  - `:Document` (Properties: `id`, `title`, `source_url`)

- **关系类型 (Relationship Types)**:
  - `(c:Company)-[:DEVELOPS]->(d:Drug)`: 公司研发药物
  - `(d:Drug)-[:TARGETS]->(t:Target)`: 药物作用于靶点
  - `(d:Drug)-[:INDICATED_FOR]->(dis:Disease)`: 药物的适应症是某疾病
  - `(c1:Company)-[:COLLABORATES_WITH]->(c2:Company)`: 公司间合作
  - `(tr:Trial)-[:INVESTIGATES]->(d:Drug)`: 临床试验研究某药物
  - `(tr:Trial)-[:SPONSORED_BY]->(c:Company)`: 临床试验由某公司赞助
  - `(doc:Document)-[:MENTIONS]->(e:Entity)`: 文档提及某个实体（Drug, Company等）

- **索引策略**:
  - 为所有实体节点的`id`和`name`属性创建唯一性约束或索引，以加速匹配和查找。
  - `CREATE CONSTRAINT ON (d:Drug) ASSERT d.id IS UNIQUE;`
  - `CREATE INDEX ON :Company(name);`

---

## 4. Elasticsearch 索引模型

定义一个统一的知识索引`knowledge_base`。

```json
{
  "mappings": {
    "properties": {
      "id": { "type": "keyword" },
      "document_type": { "type": "keyword" },
      "title": {
        "type": "text",
        "analyzer": "ik_max_word",
        "fields": {
          "keyword": { "type": "keyword", "ignore_above": 256 }
        }
      },
      "content": { "type": "text", "analyzer": "ik_max_word" },
      "tags": { "type": "keyword" },
      "phase": { "type": "keyword" },
      "status": { "type": "keyword" },
      "country": { "type": "keyword" },
      "published_at": { "type": "date" },
      "suggest": { "type": "completion" }
    }
  }
}
```

---

## 5. Milvus 集合模型

为不同的可向量化对象创建不同的集合。

- **集合1: `documents_semantics`**
  - **目的**: 用于文档/段落级别的语义相似度搜索。
  - **主键**: `doc_chunk_id` (e.g., `document_id` + `_chunk_` + `chunk_index`)
  - **向量字段**: `embedding` (维度: 768, 模型: `all-MiniLM-L6-v2`)
  - **元数据字段**: `document_id`, `source_url`, `title`
  - **索引**: `IVF_FLAT`

- **集合2: `entities_semantics`**
  - **目的**: 用于实体链接和实体相似度计算。
  - **主键**: `entity_id` (来自PostgreSQL的实体UUID)
  - **向量字段**: `embedding` (维度: 768)
  - **元数据字段**: `entity_type`, `entity_name`
  - **索引**: `IVF_FLAT`

---

## 6. 数据同步策略

- **PostgreSQL -> Elasticsearch/Milvus/Neo4j**: 采用**事务性发件箱模式 (Transactional Outbox Pattern)**。
  1. 当一个核心实体在PostgreSQL中被创建或更新时，除了写入业务表，还在同一个事务中向`outbox`表插入一条事件记录（如`entity.created`）。
  2. 一个独立的Debezium或类似CDC（变更数据捕获）工具监控`outbox`表。
  3. 捕获到新事件后，将其发布到Kafka或类似的消息队列中。
  4. 不同的下游消费者服务订阅该消息，并负责将变更同步到Elasticsearch、Milvus和Neo4j中。这确保了最终一致性，并解耦了主服务与数据同步逻辑。

- **数据流**: `PG (Truth)` -> `Outbox Table` -> `CDC (Debezium)` -> `Kafka` -> `Consumers` -> `ES/Milvus/Neo4j`
