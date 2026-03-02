# 第一梯队数据源整合开发方案 v1.0

**版本**: 1.0
**日期**: 2026-03-03
**作者**: Manus AI

## 1. 概述

本文档旨在为PRD v2.0中定义的第一梯队四大数据源（openFDA, PubMed, Open Targets, ChEMBL）及医学流行病学数据库（WHO GHO）的整合，提供一份完整的、可执行的详细开发方案。方案充分考虑了项目现有的前后端分离架构（FastAPI + React）和基于Kafka的微服务体系，确保新增模块能够无缝集成。

### 1.1. 总体架构

我们将为每个外部数据源创建一个独立的**数据接入微服务**（如 `openfda-ingestion-service`），其职责是：

1.  定期从外部API拉取数据（全量/增量）。
2.  将原始数据（不做转换）作为消息发布到指定的Kafka Topic中。

`storage-service` 将作为核心的数据处理和图谱构建中心，负责：

1.  订阅各个数据源的Kafka Topic。
2.  消费原始数据，执行ETL（提取、转换、加载）逻辑。
3.  将清洗、结构化后的数据，通过幂等的Cypher查询写入Neo4j知识图谱。

`backend` 主服务将新增API端点，负责将图谱中的新数据暴露给客户端和管理端。

![Architecture Diagram](https://i.imgur.com/example.png)  *（此为示意图，实际开发中需绘制）*

### 1.2. 前后端分离影响

-   **后端 (`backend`)**: 需要新增多个API端点，用于查询和展示新整合的数据。所有新端点都将遵循现有的 `/api/v1` 路径和JWT认证规范。
-   **客户端 (`frontend`)**: 需要在现有页面（如药品详情、公司详情）中增加新的UI组件（标签页、图表、表格）来可视化新数据。所有API请求通过 `/src/api/client.ts` 发出。
-   **管理端 (待建)**: 需要提供一个界面来监控各个数据接入服务的运行状态、数据同步日志和错误情况。

---

## 2. openFDA 数据整合

**核心价值**: 补充药品的不良事件（FAERS）、说明书（SPL）、召回记录，是“临床格局底座”中**安全性缺口**的核心数据来源。

### 2.1. 新建微服务: `openfda-ingestion-service`

-   **职责**: 定期（每日）调用openFDA API，拉取最新的不良事件和召回数据，发布到Kafka。
-   **Kafka Topic**: `openfda_faers_raw`, `openfda_recall_raw`
-   **关键代码 (API Client)**:

```python
# in openfda-ingestion-service/app/client.py
import httpx

BASE_URL = "https://api.fda.gov"

async def get_latest_adverse_events(limit: int = 100):
    # openFDA支持按接收日期降序排列
    async with httpx.AsyncClient() as client:
        response = await client.get(f"{BASE_URL}/drug/event.json?sort=receiptdate:desc&limit={limit}")
        response.raise_for_status()
        return response.json()["results"]
```

### 2.2. `storage-service` 扩展

-   **新增ETL处理器**: `app/etl/processors/openfda_processor.py`
-   **Neo4j Schema扩展**:
    -   新建节点: `(ae:AdverseEvent {report_id: event['safetyreportid']})`
    -   新建关系: `(d:Drug)-[:HAS_ADVERSE_EVENT]->(ae)`
-   **关键代码 (Cypher Loader)**:

```python
# in storage-service/app/etl/loaders/neo4j_loader.py

async def load_adverse_event(tx, event_data):
    query = ( """
    UNWIND $events as event
    // 实体对齐：通过药品商品名或通用名找到Drug节点
    MATCH (d:Drug) WHERE d.name IN event.patient.drug[0].medicinalproduct OR d.generic_name IN event.patient.drug[0].openfda.generic_name
    
    // 创建不良事件节点
    MERGE (ae:AdverseEvent {report_id: event.safetyreportid})
    ON CREATE SET
        ae.seriousness = event.seriousness,
        ae.receipt_date = event.receiptdate,
        ae.reactions = [term.term for term in event.patient.reaction]

    // 创建关系
    MERGE (d)-[:HAS_ADVERSE_EVENT]->(ae)
    """
    )
    await tx.run(query, events=event_data)
```

### 2.3. `backend` API 扩展

-   **新增端点**: `GET /api/v1/drugs/{drug_id}/adverse-events`
-   **响应模型**: `schemas/adverse_event.py`

---

## 3. PubMed / NCBI E-utilities 数据整合

**核心价值**: 提供疗效数据（ORR, OS等）的文献证据，与`ClinicalTrial`节点形成“注册→发表”的完整证据链。

### 3.1. 新建微服务: `pubmed-ingestion-service`

-   **职责**: 监听`storage-service`产出的新`ClinicalTrial`消息，使用`NCTId`去PubMed搜索关联文献，并将文献摘要发布到Kafka。
-   **Kafka Topic**: `pubmed_abstract_raw`
-   **关键代码 (API Client)**:

```python
# in pubmed-ingestion-service/app/client.py
import httpx

BASE_URL = "https://eutils.ncbi.nlm.nih.gov/entrez/eutils/"

async def search_articles_by_nctid(nct_id: str):
    # 1. ESearch: 查找与NCT ID关联的PubMed ID (PMID)
    esearch_url = f"{BASE_URL}esearch.fcgi?db=pubmed&term={nct_id}[SecondarySourceID]&retmode=json"
    # ... (httpx call)
    pmids = esearch_response.json()["esearchresult"]["idlist"]

    # 2. EFetch: 获取PMID对应的文献摘要
    efetch_url = f"{BASE_URL}efetch.fcgi?db=pubmed&id={','.join(pmids)}&retmode=xml&rettype=abstract"
    # ... (httpx call)
    # 解析XML返回文献摘要
    return abstracts
```

### 3.2. `storage-service` 扩展

-   **新增ETL处理器**: `app/etl/processors/pubmed_processor.py`
-   **Neo4j Schema扩展**:
    -   新建节点: `(p:Publication {pmid: pub['pmid']})`
    -   新建关系: `(ct:ClinicalTrial)-[:IS_PUBLISHED_IN]->(p)`

### 3.3. `backend` API 扩展

-   **新增端点**: `GET /api/v1/trials/{nct_id}/publications`

---

## 4. Open Targets Platform 数据整合

**核心价值**: 提供靶点-疾病关联的量化评分，是BD Copilot评估管线价值的核心依据。

### 4.1. 新建微服务: `opentargets-ingestion-service`

-   **职责**: 定期（每月）拉取所有靶点-疾病关联数据，发布到Kafka。
-   **Kafka Topic**: `opentargets_association_raw`
-   **关键代码 (GraphQL Client)**:

```python
# in opentargets-ingestion-service/app/client.py

GRAPHQL_URL = "https://api.platform.opentargets.org/api/v4/graphql"

async def get_target_disease_associations(target_symbol: str):
    query = """
    query TargetDiseaseAssoc($symbol: String!) {
      target(ensgId: $symbol) {
        associations {
          rows {
            disease {
              id
              name
            }
            score
          }
        }
      }
    }
    """
    # ... (httpx call with GraphQL query)
    return associations
```

### 4.2. `storage-service` 扩展

-   **Neo4j Schema扩展**:
    -   **修改关系**: `(t:Target)-[r:ASSOCIATED_WITH]->(d:Disease)`
    -   **新增属性**: `r.association_score`
-   **关键代码 (Cypher Loader)**:

```python
# in storage-service/app/etl/loaders/neo4j_loader.py

async def load_target_disease_association(tx, associations):
    query = ( """
    UNWIND $associations as assoc
    MATCH (t:Target {symbol: assoc.target_symbol})
    MATCH (d:Disease {efo_id: assoc.disease.id})
    MERGE (t)-[r:ASSOCIATED_WITH]->(d)
    ON CREATE SET r.association_score = assoc.score
    ON MATCH SET r.association_score = assoc.score
    """
    )
    await tx.run(query, associations=associations)
```

### 4.3. `backend` API 扩展

-   **新增端点**: `GET /api/v1/targets/{target_symbol}/associations`

---

## 5. ChEMBL 数据整合

**核心价值**: 补充药物的化学结构、生物活性数据（IC50等），支撑大小分子分类和靶点结合强度分析。

### 5.1. 新建微服务: `chembl-ingestion-service`

-   **职责**: 监听新`Drug`节点消息，使用药物名称或ChEMBL ID查询活性数据。
-   **Kafka Topic**: `chembl_activity_raw`

### 5.2. `storage-service` 扩展

-   **Neo4j Schema扩展**:
    -   **修改节点**: `(d:Drug)`
    -   **新增属性**: `d.smiles`, `d.molecule_type`
    -   新建节点: `(act:Activity {activity_id: ...})`
    -   新建关系: `(d)-[:HAS_ACTIVITY_ON]->(t:Target)`

### 5.3. `backend` API 扩展

-   **新增端点**: `GET /api/v1/drugs/{drug_id}/activities`

---

## 6. 流行病学数据 (WHO GHO) 整合

**核心价值**: 为“未被满足的临床需求”提供量化的发病率、患病率、死亡率数据。

### 6.1. 新建微服务: `epidb-ingestion-service`

-   **职责**: 定期（每季度）拉取核心指标（如癌症发病率、死亡率）数据。
-   **Kafka Topic**: `who_gho_epi_raw`

### 6.2. `storage-service` 扩展

-   **Neo4j Schema扩展**:
    -   新建节点: `(ed:EpiData {indicator_code: ...})`
    -   新建关系: `(d:Disease)-[:HAS_EPI_DATA]->(ed)`

### 6.3. `backend` API 扩展

-   **新增端点**: `GET /api/v1/diseases/{disease_id}/epidemiology`

---

## 7. 整合开发路线图

| 阶段 | 核心任务 | 预计工期 | 交付价值 |
|---|---|---|---|
| **Phase 1** | **Open Targets & openFDA 整合** | 10人日 | 建立靶点-疾病关联，量化安全性缺口，BD Copilot核心逻辑可用 |
| **Phase 2** | **PubMed & ChEMBL 整合** | 8人日 | 完善临床证据链，支撑大小分子分类，增强药物评估深度 |
| **Phase 3** | **WHO GHO 整合 & 前端可视化** | 12人日 | 量化“未被满足的需求”，完成所有新数据的客户端呈现 |

