# 模块F：ClinicalTrials.gov 数据接入开发文档

**版本**: 1.0
**日期**: 2026-03-01

---

## 1. 总体架构设计

为了实现 ClinicalTrials.gov 数据的接入、处理和存储，并确保与现有系统的解耦与高效集成，我们设计一个全新的微服务 **`clinicaltrials-ingestion-service`**，并扩展现有的 **`storage-service`** 来处理数据的转换与加载。

### 1.1. 架构图

```mermaid
graph TD
    subgraph new_biotech_agent_system
        subgraph new_clinicaltrials-ingestion-service
            A[APScheduler] -- triggers --> B(Daily Incremental Fetch Task)
            C[Backfill API Endpoint] -- on-demand --> D(Full History Fetch Task)
        end

        subgraph existing_services
            E[Kafka Broker]
            F[storage-service]
            G[Neo4j]
            H[PostgreSQL]
        end

        B -- publishes --> E(Topic: clinicaltrials_raw_data)
        D -- publishes --> E
        F -- consumes --> E
        F -- writes --> G
        F -- writes --> H
    end

    I[ClinicalTrials.gov API] -- REST API Call --> B
    I -- REST API Call --> D
```

### 1.2. 数据流

1.  **定时增量更新**: `clinicaltrials-ingestion-service` 内的 `APScheduler` 每日凌晨定时触发“增量更新任务”。
2.  **数据获取**: 任务调用 ClinicalTrials.gov API，使用 `filter.advanced` 参数获取过去24小时内有更新的临床试验数据。
3.  **数据发布**: 获取到的原始 JSON 数据被原封不动地发布到 Kafka 的 `clinicaltrials_raw_data` 主题中。
4.  **数据消费**: `storage-service` 中一个专门的 Kafka 消费者监听该主题，接收到数据后触发内部的ETL流程。
5.  **数据处理与加载 (ETL)**: `storage-service` 对原始JSON进行解析、转换，并将其结构化地加载到 PostgreSQL（用于存储原始JSON和结构化文本）和 Neo4j（用于构建图谱关系）中。
6.  **手动回溯**: 开发或运维人员可以按需调用 `clinicaltrials-ingestion-service` 提供的回溯API（如 `/backfill?drug_name=pembrolizumab`），触发对特定药物历史数据的全量拉取，数据同样经过Kafka流转。

---

## 2. 模块F详细开发方案

### 2.1. 新建 `clinicaltrials-ingestion-service`

此服务只负责“E”(Extract)，即数据提取。

#### 2.1.1. 项目结构

```bash
clinicaltrials-ingestion-service/
├── app/
│   ├── __init__.py
│   ├── api/
│   │   └── backfill_routes.py  # 回溯API
│   ├── core/
│   │   ├── config.py           # 配置
│   │   └── scheduler.py        # APScheduler 实例
│   ├── services/
│   │   ├── api_client.py       # ClinicalTrials.gov API 客户端
│   │   └── publisher.py        # Kafka 生产者
│   ├── tasks/
│   │   └── incremental_fetch.py # 每日增量任务
│   └── main.py                 # FastAPI 应用主文件
├── Dockerfile
└── .env
```

#### 2.1.2. 关键代码：`api_client.py`

```python
# app/services/api_client.py
import requests
from datetime import datetime, timedelta

class ClinicalTrialsClient:
    BASE_URL = "https://clinicaltrials.gov/api/v2/studies"

    def fetch_updated_studies(self, days: int = 1) -> list:
        """获取指定天数内更新的试验"""
        end_date = datetime.now().strftime("%Y-%m-%d")
        start_date = (datetime.now() - timedelta(days=days)).strftime("%Y-%m-%d")
        
        params = {
            "filter.advanced": f"AREA[LastUpdatePostDate]RANGE[{start_date},{end_date}]",
            "pageSize": 1000, # API上限
            "format": "json",
            "countTotal": "true"
        }
        # ... 此处省略分页拉取逻辑 ...
        response = requests.get(self.BASE_URL, params=params, timeout=60)
        response.raise_for_status()
        return response.json().get("studies", [])

    def fetch_studies_by_drug(self, drug_name: str) -> list:
        """按药物名称获取所有相关试验"""
        # ... 实现按药物名称搜索和分页的逻辑 ...
        pass
```

#### 2.1.3. 关键代码：`incremental_fetch.py`

```python
# app/tasks/incremental_fetch.py
from app.services.api_client import ClinicalTrialsClient
from app.services.publisher import KafkaPublisher

async def run_daily_incremental_fetch():
    """每日增量获取任务"""
    client = ClinicalTrialsClient()
    publisher = KafkaPublisher()
    
    updated_studies = client.fetch_updated_studies(days=1)
    
    for study in updated_studies:
        await publisher.publish("clinicaltrials_raw_data", study)
```

### 2.2. 改造 `storage-service`

此服务负责“T”(Transform) 和 “L”(Load)。

#### 2.2.1. 新增 Kafka 消费者

在 `storage-service/app/main.py` 的 `lifespan` 中启动一个后台任务，持续消费 `clinicaltrials_raw_data` 主题。

```python
# storage-service/app/main.py
from app.etl.clinicaltrials_transformer import ClinicalTrialsTransformer
from app.etl.loader import DataLoader

async def consume_clinicaltrials_data():
    consumer = KafkaConsumer("clinicaltrials_raw_data", ...)
    transformer = ClinicalTrialsTransformer()
    loader = DataLoader()
    
    async for message in consumer:
        raw_data = message.value
        transformed_data = transformer.transform(raw_data)
        await loader.load_clinical_trial(transformed_data)

@asynccontextmanager
asyn def lifespan(app: FastAPI):
    # ...
    asyncio.create_task(consume_clinicaltrials_data())
    yield
    # ...
```

#### 2.2.2. 新建 `clinicaltrials_transformer.py`

这是转换逻辑的核心，负责将庞大、嵌套的原始JSON，解析为扁平化、结构化的字典。

```python
# storage-service/app/etl/clinicaltrials_transformer.py
class ClinicalTrialsTransformer:
    def transform(self, raw_data: dict) -> dict:
        proto = raw_data.get("protocolSection", {})
        id_mod = proto.get("identificationModule", {})
        status_mod = proto.get("statusModule", {})
        design_mod = proto.get("designModule", {})
        arms_mod = proto.get("armsInterventionsModule", {})

        return {
            "nctId": id_mod.get("nctId"),
            "briefTitle": id_mod.get("briefTitle"),
            "overallStatus": status_mod.get("overallStatus"),
            "lastUpdatePostDate": status_mod.get("lastUpdatePostDateStruct", {}).get("date"),
            "phase": design_mod.get("phases", ["NA"])[0],
            "studyType": design_mod.get("studyType"),
            "enrollmentCount": design_mod.get("enrollmentInfo", {}).get("count"),
            "conditions": proto.get("conditionsModule", {}).get("conditions", []),
            "interventions": self._parse_interventions(arms_mod.get("interventions", [])),
            "leadSponsor": proto.get("sponsorCollaboratorsModule", {}).get("leadSponsor", {}).get("name"),
            "rawJson": raw_data # 保存原始数据
        }

    def _parse_interventions(self, interventions: list) -> list:
        # ... 解析干预措施，提取药物名称和别名 ...
        pass
```

#### 2.2.3. 扩展 `loader.py` 和图谱

1.  **扩展 `ontology.py`**: 新增 `ClinicalTrial` 实体类型和 `STUDIES`, `SPONSORS` 等关系类型。

    ```python
    # storage-service/app/models/ontology.py
    # ... 在 entities 列表中添加
    {"name": "ClinicalTrial", "label": "临床试验", ...}
    # ... 在 relations 列表中添加
    {"name": "STUDIES", "label": "研究", "domain": "ClinicalTrial", "range": "Drug", ...}
    ```

2.  **扩展 `loader.py`**: 新增 `load_clinical_trial` 方法，包含幂等加载的 Cypher 查询。

    ```python
    # storage-service/app/etl/loader.py
    class DataLoader:
        async def load_clinical_trial(self, data: dict):
            driver = get_neo4j_driver()
            with driver.session() as session:
                session.write_transaction(self._create_or_update_trial_tx, data)

        @staticmethod
        def _create_or_update_trial_tx(tx, data):
            # 1. 创建或更新 ClinicalTrial 节点 (使用 MERGE 保证幂等性)
            query = """
            MERGE (t:ClinicalTrial {nctId: $nctId})
            ON CREATE SET t.firstSeen = timestamp(), t.createdAt = $lastUpdatePostDate
            ON MATCH SET t.lastSeen = timestamp(), t.updatedAt = $lastUpdatePostDate
            SET t += { briefTitle: $briefTitle, overallStatus: $overallStatus, phase: $phase }
            """
            tx.run(query, **data)

            # 2. 关联申办方 (Company)
            # MERGE (c:Company {name: $leadSponsor}) MERGE (c)-[:SPONSORS]->(t)

            # 3. 关联药物 (Drug)，这是最复杂的部分
            # UNWIND $interventions as intervention
            # MERGE (d:Drug {name: intervention.name})
            # MERGE (t)-[:STUDIES]->(d)
            # ... 此处需要处理别名，将intervention.aliases合并到d.aliases属性中
            pass
    ```

### 2.3. 实体对齐策略

在 `_create_or_update_trial_tx` 中，关联 `Drug` 和 `Company` 时，必须执行实体对齐：

-   **公司对齐**: 使用 `leadSponsor` 名称与图谱中 `Company` 节点的 `name` 或 `aliases` 进行匹配。建议优先精确匹配，失败则尝试模糊匹配或创建新节点并标记为待审核。
-   **药物对齐**: 遍历 `interventions` 列表，用每个 `intervention.name` 和 `intervention.otherNames` 与图谱中 `Drug` 节点的 `name` 和 `aliases` 进行匹配。匹配成功则建立 `STUDIES` 关系；不成功则创建一个新的 `Drug` 节点，并将其来源标记为 `clinicaltrials`。

---

## 3. 部署与配置

1.  **`docker-compose.yml`**: 新增 `clinicaltrials-ingestion-service` 的服务定义。
2.  **环境变量**: 为新服务配置 Kafka 地址、调度器开关等环境变量。
3.  **Kafka 主题**: 需手动或通过脚本创建 `clinicaltrials_raw_data` 主题。

这份开发文档提供了从0到1构建模块F的完整路线图，每个关键步骤都提供了代码级别的实现思路，可直接用于指导开发工作。
