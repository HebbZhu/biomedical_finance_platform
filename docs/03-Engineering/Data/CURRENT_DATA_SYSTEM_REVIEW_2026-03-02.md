# 当前数据体系梳理（2026-03-02）

## 1. 总体架构

平台当前采用「接入层 -> 消息层 -> 存储处理层 -> 应用查询层 -> 前端展示层」五层架构：

1. 接入层（Ingestion Services）
   - `clinicaltrials-ingestion-service`
   - `openfda-ingestion-service`
   - `pubmed-ingestion-service`
   - `opentargets-ingestion-service`
   - `chembl-ingestion-service`
   - `epidb-ingestion-service`
2. 消息层（Kafka Topics）
   - `clinicaltrials_raw_data`
   - `openfda_faers_raw`, `openfda_recall_raw`
   - `pubmed_abstract_raw`
   - `opentargets_association_raw`
   - `chembl_activity_raw`
   - `who_gho_epi_raw`
   - DLQ: `clinicaltrials_raw_data_dlq`, `tier1_raw_data_dlq`
3. 存储处理层（`storage-service`）
   - Kafka 消费、ETL 转换、PostgreSQL upsert、Neo4j MERGE 写入
4. 应用查询层（Node 主后端）
   - 对外 API 聚合与权限控制
   - 平台端触发任务与健康检查
5. 前端展示层（用户端 + 平台端）
   - 用户端：知识图谱页已接入外部临床试验兜底数据
   - 平台端：超管页支持 ClinicalTrials / Tier1 数据源操作台

---

## 2. 数据域覆盖

### 2.1 临床试验域（ClinicalTrials.gov）

- 接入能力：
  - 增量拉取（按 `LastUpdatePostDate`）
  - 按药物名回溯拉取
  - 按 NCT ID 单条获取
- 存储结构：
  - 表：`clinical_trials`
  - 图谱节点/关系：
    - `(:ClinicalTrial)`
    - `(:Company)-[:SPONSORS]->(:ClinicalTrial)`
    - `(:ClinicalTrial)-[:STUDIES_DISEASE]->(:Disease)`
    - `(:ClinicalTrial)-[:STUDIES_DRUG]->(:Drug)`

### 2.2 安全性域（openFDA）

- 接入能力：
  - FAERS 不良事件拉取
  - Drug Recall 拉取
- 存储结构：
  - 表：`openfda_adverse_events`, `openfda_recalls`
  - 图谱节点/关系：
    - `(:Drug)-[:HAS_ADVERSE_EVENT]->(:AdverseEvent)`
    - `(:Drug)-[:HAS_RECALL]->(:DrugRecall)`

### 2.3 文献证据域（PubMed）

- 接入能力：
  - 按 NCT ID 触发 ESearch + EFetch
- 存储结构：
  - 表：`pubmed_publications`
  - 图谱节点/关系：
    - `(:ClinicalTrial)-[:IS_PUBLISHED_IN]->(:Publication)`

### 2.4 靶点疾病关联域（Open Targets）

- 接入能力：
  - 按目标基因符号拉取关联分数
- 存储结构：
  - 表：`opentargets_associations`
  - 图谱节点/关系：
    - `(:Target)-[:ASSOCIATED_WITH {association_score}]->(:Disease)`

### 2.5 生物活性域（ChEMBL）

- 接入能力：
  - 按药物名回溯活性记录
- 存储结构：
  - 表：`chembl_activities`
  - 图谱节点/关系：
    - `(:Drug)-[:HAS_ACTIVITY_ON]->(:Target)`
    - `(:Drug)-[:HAS_ACTIVITY_RECORD]->(:Activity)`

### 2.6 流行病学域（WHO GHO）

- 接入能力：
  - 按指标码拉取流调指标
- 存储结构：
  - 表：`who_gho_epi_data`
  - 图谱节点/关系：
    - `(:Disease)-[:HAS_EPI_DATA]->(:EpiData)`

---

## 3. API 能力现状

### 3.1 平台端控制 API

- `GET /api/v1/platform/tier1/health`
- `POST /api/v1/platform/tier1/openfda/backfill/faers`
- `POST /api/v1/platform/tier1/openfda/backfill/recalls`
- `POST /api/v1/platform/tier1/pubmed/backfill`
- `POST /api/v1/platform/tier1/opentargets/backfill`
- `POST /api/v1/platform/tier1/chembl/backfill`
- `POST /api/v1/platform/tier1/epidb/backfill`

### 3.2 用户端/业务查询 API

- `GET /api/v1/drugs/:id/adverse-events`
- `GET /api/v1/drugs/:id/activities`
- `GET /api/v1/trials/:nctId/publications`
- `GET /api/v1/targets/:targetSymbol/associations`
- `GET /api/v1/diseases/:diseaseName/epidemiology`

---

## 4. 数据治理能力现状

已具备：

1. 缺失字段与质量信息（既有企业/药物质量元数据）
2. 研究与披露模式分层（既有质量阈值逻辑）
3. 超管跨租户管理（租户切换、全局检索、API key 管理、配置审计）
4. 接入失败隔离（DLQ）

待加强：

1. 多源实体对齐策略统一化（Drug/Company/Target/Disease 的跨源别名归并）
2. source-level freshness SLO（每源最新同步时间、延迟告警）
3. 统一 source lineage 展示（前端按字段展示来源、更新时间、置信度）
4. 任务编排依赖（例如：ClinicalTrials -> PubMed 链式自动触发）

---

## 5. 基础设施与部署现状

`docker-compose.yml` 已纳入：

- `kafka`
- `clinicaltrials-ingestion-service`
- `storage-service`
- `openfda-ingestion-service`
- `pubmed-ingestion-service`
- `opentargets-ingestion-service`
- `chembl-ingestion-service`
- `epidb-ingestion-service`

并通过环境变量将主后端与上述服务联通。

---

## 6. 现阶段结论

当前平台的数据体系已从单一业务数据扩展为「临床-安全-文献-靶点-活性-流调」的多源融合架构，具备：

1. 可持续接入（独立微服务 + 调度 + 回溯）
2. 可追踪处理（Kafka + ETL + DLQ）
3. 可查询应用（主后端统一 API 暴露）
4. 可运维治理（平台端控制台 + 超管体系）

下一步建议优先聚焦：

1. 跨源实体统一（别名字典、人工审核层、冲突策略）
2. 端到端质量看板（缺失率、延迟、覆盖率、置信度）
3. 前端深度可视化（药物详情页与疾病详情页新增 Tier1 证据组件）

