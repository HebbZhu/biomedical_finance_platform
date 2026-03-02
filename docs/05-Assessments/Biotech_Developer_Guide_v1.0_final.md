# 生物医药情报平台 — 增量功能开发文档

**版本**: 1.0
**日期**: 2026-03-01
**关联文档**: [产品需求文档 PRD v2.0](./Biotech_Intelligence_Platform_PRD_v2.md) | [战略方向蓝图 v2.0](./strategic_direction_summary_v2.md)
**适用对象**: 后端开发工程师、架构师

---

## 目录

1. [总体架构与增量开发原则](#1-总体架构与增量开发原则)
2. [模块A: 核心问答引擎 (Core Q&A Engine)](#2-模块a-核心问答引擎)
3. [模块B: 情报处理系统 (Intelligence Processing System)](#3-模块b-情报处理系统)
4. [模块C: 临床逻辑底座 (Clinical Logic Foundation)](#4-模块c-临床逻辑底座)
5. [模块D: BD Copilot](#5-模块d-bd-copilot)
6. [模块E: 数据接入层 (Data Ingestion Layer)](#6-模块e-数据接入层)
7. [跨模块集成与服务间通信规范](#7-跨模块集成与服务间通信规范)
8. [测试策略](#8-测试策略)
9. [部署与配置变更](#9-部署与配置变更)

---

## 1. 总体架构与增量开发原则

### 1.1. 增量开发原则

本文档描述的所有开发工作，均遵循**增量开发**原则，即在现有微服务架构的基础上进行扩展，而非重写。具体原则如下：

**原则一：最小侵入性**。对现有服务（`backend`, `storage-service`, `search-service`）的改动，仅限于新增文件和扩展现有接口，严禁修改已稳定运行的核心逻辑。

**原则二：新功能新服务**。对于体量较大的新功能（如BD Copilot、数据接入层），创建独立的新微服务（`qna-service`, `data-ingestion-service`），通过API与现有服务通信，避免污染现有服务。

**原则三：向后兼容**。所有对现有API接口的扩展，新增参数必须提供默认值，确保现有调用方无需修改即可正常运行。

### 1.2. 整体架构变更概览

下表清晰地呈现了本次增量开发对整体架构的影响：

| 服务 | 变更类型 | 主要变更内容 |
| :--- | :--- | :--- |
| `backend` | **扩展** | 新增用户画像模型、情报数据模型、Celery任务；改造Agent基类以支持画像驱动 |
| `storage-service` | **扩展** | 向量检索接口新增相关性分数返回；新增图谱操作接口（治疗格局、公司图谱） |
| `search-service` | **扩展** | 新增Tavily外部搜索引擎适配器 |
| `qna-service` | **新建** | 托管`SmartQnAAgent`和LangGraph问答工作流 |
| `data-ingestion-service` | **新建** | 托管所有外部数据（工商API、医药魔方）的ETL流水线 |

### 1.3. 新增依赖

在对应服务的`requirements.txt`中，需新增以下依赖：

| 服务 | 新增依赖 | 用途 |
| :--- | :--- | :--- |
| `qna-service` | `langgraph`, `langchain-openai`, `tavily-python` | LangGraph工作流编排、外部搜索 |
| `backend` | `celery[redis]`, `sqlmodel` | 异步任务队列、数据模型 |
| `data-ingestion-service` | `celery[redis]`, `urllib3`, `neo4j` | ETL任务队列、API调用、图数据库写入 |

---

## 2. 模块A: 核心问答引擎

### 2.1. 架构设计

本模块将当前的问答流程从简单的"检索-生成"升级为集成了**CRAG（纠正式RAG）、三层融合、用户画像驱动、认知提拉**四大核心理念的"感知型"问答引擎。

其核心载体是一个全新的微服务`qna-service`，内部使用`LangGraph`编排完整的问答工作流。

**工作流编排图**:

```
用户问题 + 用户画像
        │
        ▼
┌──────────────────┐
│  1. 并行启动      │  ← 同时触发：内部向量检索 + 预测性Web搜索
└──────────────────┘
        │
        ▼
┌──────────────────┐
│  2. 相关性评估    │  ← Grader: 判断内部检索结果是否真正能回答问题
│  (Grader)        │
└──────────────────┘
        │
   ┌────┴────┐
   │         │
高相关性   低相关性
   │         │
   │         ▼
   │  ┌──────────────┐
   │  │ 3. 知识纠错   │  ← Corrector: 决定是否采用Web搜索结果补充
   │  │ (Corrector)  │
   │  └──────────────┘
   │         │
   └────┬────┘
        │
        ▼
┌──────────────────┐
│  4. 三层融合生成  │  ← 根据相关性分数选择Prompt模板
└──────────────────┘
        │
        ▼
┌──────────────────┐
│  5. 认知提拉格式化│  ← 根据用户层级，决定输出内容的深度和视角
└──────────────────┘
        │
        ▼
   流式输出答案
```

### 2.2. 新建服务: `qna-service`

**目录结构**:

```
qna-service/
├── app/
│   ├── main.py
│   ├── api/
│   │   └── v1/
│   │       └── qna.py           # API路由
│   ├── agents/
│   │   └── smart_qna_agent.py   # LangGraph工作流定义
│   ├── nodes/                   # LangGraph各节点的具体实现
│   │   ├── retriever.py         # 内部检索节点
│   │   ├── grader.py            # 相关性评估节点
│   │   ├── corrector.py         # 知识纠错节点
│   │   └── generator.py        # 答案生成节点
│   ├── prompts/
│   │   └── qna_prompts.py       # 所有Prompt模板集中管理
│   └── schemas/
│       └── qna_schemas.py       # 请求/响应数据结构
├── requirements.txt
└── Dockerfile
```

**API接口定义**:

`POST /api/v1/qna/ask`

```json
// 请求体 (Request Body)
{
  "query": "今天生物医药行业有什么大事？",
  "user_id": "user_123",
  "session_id": "session_abc",
  "stream": true
}

// 响应 (Response) - 流式 (SSE)
// Content-Type: text/event-stream
// data: {"type": "token", "content": "今天"}
// data: {"type": "token", "content": "生物医药"}
// data: {"type": "source", "content": {"title": "...", "url": "..."}}
// data: {"type": "done", "content": ""}
```

**关键代码: `smart_qna_agent.py`**

```python
# In qna-service/app/agents/smart_qna_agent.py

from langgraph.graph import StateGraph, END
from typing import TypedDict, List, Optional
from .nodes import retriever, grader, corrector, generator

class QnAState(TypedDict):
    query: str
    user_profile: dict
    internal_results: List[dict]
    web_results: List[dict]
    max_score: float
    final_context: str
    answer: str
    relevance_tier: str  # 'high', 'medium', 'low'

def build_qna_graph() -> StateGraph:
    workflow = StateGraph(QnAState)

    # 定义节点
    workflow.add_node("parallel_retrieve", retriever.parallel_retrieve)
    workflow.add_node("grade_relevance", grader.grade_relevance)
    workflow.add_node("correct_knowledge", corrector.correct_knowledge)
    workflow.add_node("generate_answer", generator.generate_answer)

    # 定义边
    workflow.set_entry_point("parallel_retrieve")
    workflow.add_edge("parallel_retrieve", "grade_relevance")
    
    # 条件边：根据相关性评分决定是否需要纠错
    workflow.add_conditional_edges(
        "grade_relevance",
        lambda state: "correct" if state["relevance_tier"] == "low" else "generate",
        {
            "correct": "correct_knowledge",
            "generate": "generate_answer",
        }
    )
    workflow.add_edge("correct_knowledge", "generate_answer")
    workflow.add_edge("generate_answer", END)

    return workflow.compile()
```

**关键代码: `grader.py` (相关性评估节点)**

```python
# In qna-service/app/nodes/grader.py

HIGH_RELEVANCE_THRESHOLD = 0.75
LOW_RELEVANCE_THRESHOLD = 0.45

async def grade_relevance(state: QnAState) -> QnAState:
    """根据内部检索的最高分，将相关性分为三层"""
    max_score = state.get("max_score", 0.0)
    
    if max_score >= HIGH_RELEVANCE_THRESHOLD:
        state["relevance_tier"] = "high"
    elif max_score >= LOW_RELEVANCE_THRESHOLD:
        state["relevance_tier"] = "medium"
    else:
        state["relevance_tier"] = "low"
        # 记录知识缺口，用于后续知识库建设
        await log_knowledge_gap(state["query"], max_score)
    
    return state
```

**关键代码: `qna_prompts.py` (Prompt模板)**

```python
# In qna-service/app/prompts/qna_prompts.py

# --- 三层融合Prompt ---
HIGH_RELEVANCE_SYSTEM = """你是一位严谨的生物医药专业分析师。
请严格基于以下提供的内部知识库资料来回答用户问题，不要添加资料中没有的信息。
如果资料不足以完整回答，请明确指出哪些部分无法从资料中得到支持。"""

MEDIUM_RELEVANCE_SYSTEM = """你是一位生物医药专业分析师。
以下是从内部知识库检索到的相关资料，但资料可能不完全匹配用户问题。
请结合这些资料和你自身的专业知识来回答，并明确区分哪些内容来自资料，哪些来自你的通用知识。"""

LOW_RELEVANCE_SYSTEM = """你是一位生物医药专业分析师。
内部知识库中暂无直接相关资料。请基于你的专业知识回答，并在回答开头明确告知用户"当前内部知识库暂无相关记录，以下回答基于通用知识"。
对于具体数字、最新数据等时效性强的信息，请明确说明不确定性。"""

# --- 认知提拉Prompt后缀 ---
UPLIFT_TO_TACTICAL = """

---
**战术洞察（面向执行层）**：请在上述回答后，补充说明这个信息对当前项目或团队的直接战术意义（So What？），以及建议的下一步行动。"""

UPLIFT_TO_STRATEGIC = """

---
**战略洞察（面向管理层）**：请在上述回答后，从公司战略和竞争格局的角度，分析此事对公司整体布局的影响，以及潜在的机遇与风险。"""

UPLIFT_TO_ECOSYSTEM = """

---
**生态洞察（面向决策层）**：请在上述回答后，从行业生态和资本市场的宏观视角，综合分析此事对整个行业格局的潜在影响，并给出战略建议。"""

# 认知提拉映射表
UPLIFT_MAP = {
    "junior": UPLIFT_TO_TACTICAL,
    "mid": UPLIFT_TO_STRATEGIC,
    "senior": UPLIFT_TO_ECOSYSTEM,
}
```

### 2.3. `storage-service` 改造

**改动文件**: `storage-service/app/services/vector_store.py`

在现有`search_similar`方法的基础上，新增`search_similar_with_score`方法，返回最高相关性分数。

```python
# In storage-service/app/services/vector_store.py

async def search_similar_with_score(
    self,
    query: str,
    top_k: int = 10,
    collection_name: Optional[str] = None,
    filters: Optional[Dict] = None
) -> Tuple[List[Dict], float]:
    """
    执行向量相似度搜索，并返回结果列表和最高相关性分数。
    
    Returns:
        Tuple[List[Dict], float]: (搜索结果列表, 最高相关性分数)
    """
    # 1. 获取查询向量
    query_embedding = await self.vectorizer.embed(query)
    
    # 2. 在Milvus中执行搜索
    search_params = {"metric_type": "COSINE", "params": {"nprobe": 10}}
    results = self.milvus_client.search(
        collection_name=collection_name or self.default_collection,
        data=[query_embedding],
        limit=top_k,
        output_fields=["id", "content", "metadata"],
        search_params=search_params
    )
    
    if not results or not results[0]:
        return [], 0.0
    
    hits = results[0]
    max_score = float(hits[0].score) if hits else 0.0
    
    formatted_results = [
        {
            "id": hit.id,
            "content": hit.entity.get("content"),
            "metadata": hit.entity.get("metadata"),
            "score": float(hit.score)
        }
        for hit in hits
    ]
    
    return formatted_results, max_score
```

**改动文件**: `storage-service/app/api/knowledge_routes.py`

扩展`/search`接口，使其返回`max_score`字段。

```python
# In storage-service/app/api/knowledge_routes.py

class KnowledgeSearchResponse(BaseModel):
    success: bool
    query: str
    results: List[SearchResult]
    max_score: float = 0.0  # 新增字段，默认值确保向后兼容
    metadata: Optional[Dict] = None

@router.post("/search", response_model=KnowledgeSearchResponse)
async def search_knowledge(request: KnowledgeSearchRequest, ...):
    results, max_score = await vector_store.search_similar_with_score(
        query=request.query,
        top_k=request.top_k,
    )
    return KnowledgeSearchResponse(
        success=True,
        query=request.query,
        results=results,
        max_score=max_score,  # 新增
    )
```

### 2.4. `search-service` 改造

**新增文件**: `search-service/app/services/engines/tavily_engine.py`

```python
# In search-service/app/services/engines/tavily_engine.py

import asyncio
from typing import List, Optional
from tavily import TavilyClient
from .base_engine import BaseSearchEngine, SearchResultItem

class TavilySearchEngine(BaseSearchEngine):
    """Tavily外部搜索引擎适配器，用于CRAG的知识纠错步骤"""
    
    name = "tavily"
    
    def __init__(self, config: dict):
        super().__init__(config)
        self.api_key = config.get("TAVILY_API_KEY")
        self._client: Optional[TavilyClient] = None

    def is_enabled(self) -> bool:
        return bool(self.api_key)

    @property
    def client(self) -> TavilyClient:
        if not self._client:
            self._client = TavilyClient(api_key=self.api_key)
        return self._client

    async def search(
        self,
        query: str,
        max_results: int = 5,
        search_depth: str = "advanced",
        **kwargs
    ) -> List[SearchResultItem]:
        if not self.is_enabled():
            return []
        
        # TavilyClient是同步的，使用asyncio.to_thread避免阻塞事件循环
        response = await asyncio.to_thread(
            self.client.search,
            query=query,
            search_depth=search_depth,
            max_results=max_results,
            include_raw_content=False,
        )
        
        return [
            SearchResultItem(
                title=res.get("title", ""),
                url=res.get("url", ""),
                content=res.get("content", ""),
                score=res.get("score", 0.0),
                source=self.name
            )
            for res in response.get("results", [])
        ]
```

---

## 3. 模块B: 情报处理系统

### 3.1. 架构设计

本模块作为后台数据处理流水线，通过`Celery`实现异步任务处理，核心是**事件提取**和**热度计算**两个独立的Celery任务。

```
wechat-collector 保存新文章
        │
        ▼
storage-service 触发Celery任务
        │
        ▼
Celery Worker: process_article_task
  ├── 从DB获取文章内容
  ├── 调用LLM提取事件/主题
  └── 将事件存入Event/Topic表
        
Celery Beat (每日定时):
  └── update_hotness_task
        ├── 聚合过去24h各Topic的文章数
        ├── 计算热度分和变化率(Velocity)
        └── 更新Topic表的lifecycle_status
```

### 3.2. 数据模型定义

**新增文件**: `backend/app/models/intelligence.py`

```python
# In backend/app/models/intelligence.py

from typing import Optional, List
from datetime import datetime
from sqlmodel import SQLModel, Field, Column, JSON

class Topic(SQLModel, table=True):
    """热点主题"""
    __tablename__ = "intelligence_topics"
    
    id: Optional[int] = Field(default=None, primary_key=True)
    name: str = Field(index=True, unique=True)
    category: str  # 'market', 'research', 'policy', 'regulatory'
    lifecycle_status: str = Field(default='Emerging')  # Emerging, Peaking, Fading, Dormant
    hotness_score: float = Field(default=0.0)
    velocity: float = Field(default=0.0)  # 热度变化率，正值表示升温，负值表示降温
    first_seen_at: datetime = Field(default_factory=datetime.utcnow)
    last_updated_at: datetime = Field(default_factory=datetime.utcnow)

class Event(SQLModel, table=True):
    """从文章中提取的具体事件"""
    __tablename__ = "intelligence_events"
    
    id: Optional[int] = Field(default=None, primary_key=True)
    article_id: str = Field(index=True)
    topic_id: int = Field(foreign_key="intelligence_topics.id")
    summary: str  # 事件摘要
    entities: List[str] = Field(sa_column=Column(JSON), default=[])  # 涉及的公司/药物
    extracted_at: datetime = Field(default_factory=datetime.utcnow)

class KnowledgeGap(SQLModel, table=True):
    """知识缺口记录"""
    __tablename__ = "knowledge_gaps"
    
    id: Optional[int] = Field(default=None, primary_key=True)
    query: str
    intent: Optional[str] = None
    max_score: float
    logged_at: datetime = Field(default_factory=datetime.utcnow)
    status: str = Field(default='open')  # open, addressed
```

### 3.3. Celery任务定义

**新增文件**: `backend/app/tasks/intelligence_tasks.py`

```python
# In backend/app/tasks/intelligence_tasks.py

import json
from datetime import datetime, timedelta
from sqlmodel import select, func
from app.core.celery_app import celery_app
from app.db.session import get_sync_session
from app.models.intelligence import Topic, Event, KnowledgeGap
from app.services.llm import get_llm_service

EVENT_EXTRACTION_PROMPT = """
你是一个生物医药行业的信息提取专家。
请从以下文章中提取核心事件，并以JSON格式返回。

要求：
1. 每个事件包含：topic_name（主题名称）、category（分类：market/research/policy/regulatory）、summary（100字以内的摘要）、entities（涉及的公司或药物名称列表）
2. 如果文章没有明显的行业事件，返回空列表 []
3. 严格返回JSON格式，不要有其他文字

文章标题：{title}
文章内容：{content}

返回格式示例：
[
  {{"topic_name": "辉瑞收购Seagen", "category": "market", "summary": "辉瑞以430亿美元收购ADC领域龙头Seagen，强化肿瘤管线布局。", "entities": ["辉瑞", "Seagen"]}}
]
"""

@celery_app.task(bind=True, max_retries=3)
def process_article_task(self, article_id: str):
    """处理单篇文章，提取事件并关联到主题"""
    try:
        with get_sync_session() as session:
            # 1. 获取文章
            article = session.get(Article, article_id)
            if not article:
                return
            
            # 2. 调用LLM提取事件
            llm = get_llm_service()
            prompt = EVENT_EXTRACTION_PROMPT.format(
                title=article.title,
                content=article.content[:3000]  # 截断避免超出token限制
            )
            raw_result = llm.generate_sync(prompt)
            
            # 3. 解析LLM返回的JSON
            try:
                events_data = json.loads(raw_result)
            except json.JSONDecodeError:
                return
            
            # 4. 存储事件和主题
            for event_data in events_data:
                # 查找或创建Topic（使用UPSERT逻辑）
                topic = session.exec(
                    select(Topic).where(Topic.name == event_data["topic_name"])
                ).first()
                
                if not topic:
                    topic = Topic(
                        name=event_data["topic_name"],
                        category=event_data["category"]
                    )
                    session.add(topic)
                    session.flush()  # 获取topic.id
                
                # 创建Event
                event = Event(
                    article_id=article_id,
                    topic_id=topic.id,
                    summary=event_data["summary"],
                    entities=event_data.get("entities", [])
                )
                session.add(event)
            
            session.commit()
    
    except Exception as exc:
        raise self.retry(exc=exc, countdown=60)


@celery_app.task
def update_hotness_task():
    """每日更新所有主题的热度分和生命周期状态"""
    with get_sync_session() as session:
        cutoff_24h = datetime.utcnow() - timedelta(hours=24)
        cutoff_48h = datetime.utcnow() - timedelta(hours=48)
        
        # 1. 统计过去24h各Topic的文章数和媒体源数
        stats_24h = session.exec(
            select(
                Event.topic_id,
                func.count(Event.id).label("article_count"),
                func.count(func.distinct(Article.source)).label("source_count")
            )
            .join(Article, Event.article_id == Article.id)
            .where(Article.published_at >= cutoff_24h)
            .group_by(Event.topic_id)
        ).all()
        
        # 2. 统计过去48-24h的数据（用于计算变化率）
        stats_48h = session.exec(
            select(Event.topic_id, func.count(Event.id).label("article_count"))
            .join(Article, Event.article_id == Article.id)
            .where(Article.published_at.between(cutoff_48h, cutoff_24h))
            .group_by(Event.topic_id)
        ).all()
        
        stats_48h_map = {s.topic_id: s.article_count for s in stats_48h}
        
        # 3. 更新每个Topic
        for stat in stats_24h:
            topic = session.get(Topic, stat.topic_id)
            if not topic:
                continue
            
            # 热度公式：文章数 * 0.6 + 媒体源数 * 0.4
            new_hotness = (stat.article_count * 0.6) + (stat.source_count * 0.4)
            old_article_count = stats_48h_map.get(stat.topic_id, 0)
            velocity = stat.article_count - old_article_count
            
            # 更新生命周期状态
            if velocity > 3:
                lifecycle = "Peaking"
            elif velocity > 0:
                lifecycle = "Emerging"
            elif velocity < -3:
                lifecycle = "Fading"
            else:
                lifecycle = "Dormant"
            
            topic.hotness_score = new_hotness
            topic.velocity = float(velocity)
            topic.lifecycle_status = lifecycle
            topic.last_updated_at = datetime.utcnow()
        
        session.commit()


# Celery Beat定时任务配置（在celery_app.py中注册）
INTELLIGENCE_BEAT_SCHEDULE = {
    'update-topic-hotness-daily': {
        'task': 'app.tasks.intelligence_tasks.update_hotness_task',
        'schedule': crontab(hour=3, minute=0),  # 每天凌晨3点
    },
}
```

---

## 4. 模块C: 临床逻辑底座

### 4.1. 架构设计

本模块是整个系统理解临床价值的核心基础设施，其载体是知识图谱（Neo4j）。我们通过定义严谨的Schema，将"治疗格局"和"未被满足的需求"模型化，并引入**数据置信度标签**，确保系统在数据不完整时也能优雅运转。

### 4.2. Neo4j Schema 扩展

**数据置信度标签体系**

所有新增的节点和关系，都必须包含以下两个属性：

| 属性 | 类型 | 可选值 | 说明 |
| :--- | :--- | :--- | :--- |
| `confidence` | `string` | `Verified`, `Inferred`, `Sparse`, `Missing` | 数据置信度 |
| `source` | `string` | `guideline`, `literature`, `expert`, `inferred` | 数据来源 |

**节点 (Nodes) 定义**:

```cypher
// 疾病节点（扩展）
CREATE CONSTRAINT disease_name IF NOT EXISTS FOR (d:Disease) REQUIRE d.name IS UNIQUE;
// 新增属性：icd_10_code, prevalence_global, prevalence_china

// 治疗线节点（新增）
CREATE CONSTRAINT treatment_line_id IF NOT EXISTS FOR (tl:TreatmentLine) REQUIRE tl.id IS UNIQUE;
// 属性：id (disease_name + '_L' + line_number), disease_name, line_number, description, confidence, source

// 未被满足的需求节点（新增）
CREATE CONSTRAINT unmet_need_id IF NOT EXISTS FOR (un:UnmetNeed) REQUIRE un.id IS UNIQUE;
// 属性：id, dimension (efficacy/safety/compliance/price), description, metric_name, metric_value, confidence, source
```

**关系 (Relationships) 定义**:

```cypher
// 疾病 → 治疗线
(d:Disease)-[:HAS_TREATMENT_LINE {confidence: 'Verified', source: 'guideline'}]->(tl:TreatmentLine)

// 治疗线 → 标准疗法（当前SoC）
(tl:TreatmentLine)-[:HAS_STANDARD_OF_CARE {confidence: 'Verified', source: 'guideline', approved_year: 2023}]->(drug:Drug)

// 治疗线 → 未被满足的需求
(tl:TreatmentLine)-[:HAS_UNMET_NEED {confidence: 'Inferred', source: 'literature'}]->(un:UnmetNeed)

// 药物 → 正在研究的治疗线
(drug:Drug)-[:IN_TRIAL_FOR {phase: 'Phase 3', status: 'Recruiting', confidence: 'Verified', source: 'clinicaltrials'}]->(tl:TreatmentLine)
```

### 4.3. 图谱操作接口

**新增文件**: `storage-service/app/services/graph_store.py`（在现有图谱服务基础上扩展）

```python
# In storage-service/app/services/graph_store.py

class GraphStore:
    # ... (existing neo4j driver setup)

    async def get_treatment_landscape(
        self,
        disease_name: str,
        user_level: str = "junior"
    ) -> Dict:
        """
        获取指定疾病的治疗格局，根据用户层级进行分级披露。
        
        分级披露规则：
        - junior: 仅返回治疗线结构和标准疗法
        - mid: 额外返回未被满足的需求（结构化摘要）
        - senior: 额外返回量化的需求缺口数据和数据置信度
        """
        
        # 基础查询（所有层级）
        base_query = """
        MATCH (d:Disease {name: $disease_name})-[r_tl:HAS_TREATMENT_LINE]->(tl:TreatmentLine)
        OPTIONAL MATCH (tl)-[r_soc:HAS_STANDARD_OF_CARE]->(soc:Drug)
        WITH tl, r_tl, 
             collect({
                 name: soc.name, 
                 modality: soc.modality,
                 confidence: r_soc.confidence
             }) as standard_of_care
        """
        
        # 中级及以上：附加未被满足的需求
        if user_level in ['mid', 'senior']:
            base_query += """
            OPTIONAL MATCH (tl)-[r_need:HAS_UNMET_NEED]->(un:UnmetNeed)
            WITH tl, r_tl, standard_of_care,
                 collect({
                     dimension: un.dimension,
                     description: un.description,
                     metric_name: un.metric_name,
                     metric_value: un.metric_value,
                     confidence: r_need.confidence
                 }) as unmet_needs
            """
        
        # 高级：附加置信度说明
        return_clause = """
        RETURN tl.line_number as line_number,
               tl.description as description,
               r_tl.confidence as landscape_confidence,
               standard_of_care
        """
        
        if user_level in ['mid', 'senior']:
            return_clause = return_clause.replace(
                "standard_of_care",
                "standard_of_care, unmet_needs"
            )
        
        final_query = base_query + return_clause + " ORDER BY line_number"
        
        async with self.driver.session() as session:
            result = await session.run(final_query, disease_name=disease_name)
            records = await result.data()
            
            return {
                "disease": disease_name,
                "user_level": user_level,
                "treatment_lines": records,
                "data_completeness": self._calculate_completeness(records)
            }
    
    def _calculate_completeness(self, records: List[Dict]) -> str:
        """计算数据完整性百分比，用于前端展示"""
        if not records:
            return "0%"
        verified_count = sum(
            1 for r in records
            if r.get("landscape_confidence") == "Verified"
        )
        return f"{int(verified_count / len(records) * 100)}%"
```

**新增API接口**: `storage-service/app/api/graph_routes.py`

```python
# GET /api/v1/graph/treatment-landscape?disease={name}&user_level={level}
@router.get("/treatment-landscape")
async def get_treatment_landscape(
    disease: str,
    user_level: str = "junior",
    graph_store: GraphStore = Depends(get_graph_store)
):
    result = await graph_store.get_treatment_landscape(disease, user_level)
    return result
```

---

## 5. 模块D: BD Copilot

### 5.1. 架构设计

BD Copilot作为`backend`服务中的一个核心Agent（`BDCopilotAgent`），通过编排一系列图谱查询和LLM调用，实现买方和卖方两种工作流。

**新增文件结构**:

```
backend/app/
├── agents/
│   └── bd_copilot/
│       ├── __init__.py
│       ├── agent.py          # BDCopilotAgent主类
│       ├── buyer_workflow.py # 买方工作流
│       └── seller_workflow.py # 卖方工作流
└── api/v1/endpoints/
    └── bd_copilot.py         # BD Copilot API路由
```

### 5.2. 买方工作流

**关键Cypher查询**:

```cypher
// 步骤1：分析目标公司的现有管线布局
MATCH (c:Company {name: $company_name})-[:DEVELOPS]->(d:Drug)
OPTIONAL MATCH (d)-[:TARGETS_DISEASE]->(dis:Disease)
OPTIONAL MATCH (d)<-[:EVALUATES]-(trial:ClinicalTrial)
RETURN d.name as drug_name, d.modality, d.mechanism, 
       dis.name as disease, trial.phase, trial.status
ORDER BY trial.phase DESC

// 步骤2：识别管线空白（目标公司没有布局的治疗线）
MATCH (dis:Disease)-[:HAS_TREATMENT_LINE]->(tl:TreatmentLine)
WHERE NOT EXISTS {
    MATCH (c:Company {name: $company_name})-[:DEVELOPS]->(d:Drug)-[:IN_TRIAL_FOR]->(tl)
}
RETURN dis.name, tl.line_number, tl.description

// 步骤3：寻找能填补空白的外部资产
MATCH (other_co:Company)-[:DEVELOPS]->(asset:Drug)-[:IN_TRIAL_FOR]->(tl:TreatmentLine)
WHERE tl.id IN $gap_treatment_line_ids
  AND other_co.name <> $company_name
MATCH (asset)<-[:EVALUATES]-(trial:ClinicalTrial)
WHERE trial.phase IN ['Phase 2', 'Phase 3']
RETURN asset.name, other_co.name, trial.phase, tl.description
ORDER BY trial.phase DESC
```

### 5.3. 卖方工作流（含排他性规则）

**关键Cypher查询**:

```cypher
// 步骤1：寻找与待售资产具有战略协同的潜在买家
MATCH (buyer:Company)-[:DEVELOPS]->(existing_drug:Drug)-[:TARGETS_DISEASE]->(dis:Disease)
WHERE dis.name IN $asset_target_diseases
  AND buyer.market_cap > 5000000000  // 具备收购能力的大型药企
RETURN DISTINCT buyer.name, buyer.market_cap

// 步骤2：应用排他性规则——过滤近18个月内已交易同类资产的公司
WITH buyer
OPTIONAL MATCH (buyer)-[:PARTICIPATED_IN]->(recent_deal:Deal)-[:INCLUDES_ASSET]->(similar_asset:Drug)
WHERE recent_deal.date > date() - duration({months: 18})
  AND (similar_asset.target = $asset_target OR similar_asset.modality = $asset_modality)
WITH buyer, count(recent_deal) as recent_similar_deals
// 排他性规则：近期已有同类交易的公司，优先级降为"低"
RETURN buyer.name,
       CASE WHEN recent_similar_deals > 0 THEN 'low' ELSE 'high' END as priority,
       recent_similar_deals as reason_count
ORDER BY priority DESC, buyer.market_cap DESC
```

### 5.4. API接口定义

`POST /api/v1/bd-copilot/buyer-analysis`

```json
// 请求体
{
  "company_name": "恒瑞医药",
  "analysis_depth": "comprehensive"  // basic | comprehensive
}

// 响应
{
  "company": "恒瑞医药",
  "pipeline_overview": { ... },
  "identified_gaps": [ ... ],
  "recommended_targets": [
    {
      "asset_name": "XXX-001",
      "company": "某生物科技",
      "phase": "Phase 3",
      "strategic_fit_score": 0.85,
      "rationale": "该资产靶向HER2，可填补恒瑞在HER2阳性乳腺癌三线治疗的空白..."
    }
  ]
}
```

`POST /api/v1/bd-copilot/seller-analysis`

```json
// 请求体
{
  "asset_name": "CMG901",
  "asset_company": "康诺亚",
  "asset_target": "Claudin18.2",
  "asset_modality": "ADC"
}

// 响应
{
  "asset": "CMG901",
  "potential_buyers": [
    {
      "company": "阿斯利康",
      "priority": "high",
      "strategic_rationale": "阿斯利康在ADC领域布局积极，且在胃癌领域尚无Claudin18.2靶点资产...",
      "recent_similar_deals": 0
    },
    {
      "company": "辉瑞",
      "priority": "low",
      "strategic_rationale": "辉瑞近期已完成Claudin18.2资产的引进，短期内再次出手可能性较低。",
      "recent_similar_deals": 1
    }
  ]
}
```

---

## 6. 模块E: 数据接入层

### 6.1. 架构设计

新建独立微服务`data-ingestion-service`，负责所有外部数据的ETL流程，通过Celery实现异步处理。

**新建服务目录结构**:

```
data-ingestion-service/
├── app/
│   ├── main.py
│   ├── api/
│   │   └── v1/
│   │       └── ingestion.py     # 触发ETL任务的API
│   ├── pipelines/
│   │   ├── base_pipeline.py     # ETL基类
│   │   ├── aliyun_market_pipeline.py  # 工商信息API
│   │   └── pharma_transaction_pipeline.py  # 医药魔方交易数据
│   ├── tasks/
│   │   └── ingestion_tasks.py   # Celery任务定义
│   └── validators/
│       └── data_quality.py      # 数据质量规则引擎
├── requirements.txt
└── Dockerfile
```

### 6.2. ETL基类

**文件**: `data-ingestion-service/app/pipelines/base_pipeline.py`

```python
# In data-ingestion-service/app/pipelines/base_pipeline.py

from abc import ABC, abstractmethod
from typing import List, Dict, Any, Tuple
import logging

logger = logging.getLogger(__name__)

class BaseETLPipeline(ABC):
    """ETL流水线基类，所有数据接入管道必须继承此类"""
    
    source_name: str = "unknown"
    
    @abstractmethod
    async def extract(self, **kwargs) -> List[Dict[str, Any]]:
        """从数据源提取原始数据"""
        pass

    @abstractmethod
    def transform(self, raw_item: Dict[str, Any]) -> Tuple[Dict[str, Any], List[str]]:
        """
        将单条原始数据转换为目标Schema。
        
        Returns:
            Tuple[Dict, List[str]]: (转换后的数据, 数据质量警告列表)
        """
        pass

    @abstractmethod
    async def load(self, transformed_items: List[Dict[str, Any]]):
        """将转换后的数据幂等地加载到目标存储"""
        pass

    async def run(self, **kwargs) -> Dict[str, Any]:
        """执行完整的ETL流程，返回运行统计"""
        stats = {"extracted": 0, "transformed": 0, "loaded": 0, "errors": 0, "warnings": []}
        
        try:
            raw_items = await self.extract(**kwargs)
            stats["extracted"] = len(raw_items)
            
            transformed_items = []
            for item in raw_items:
                try:
                    transformed, warnings = self.transform(item)
                    transformed_items.append(transformed)
                    stats["warnings"].extend(warnings)
                    stats["transformed"] += 1
                except Exception as e:
                    logger.error(f"[{self.source_name}] Transform error: {e}, item: {item}")
                    stats["errors"] += 1
            
            await self.load(transformed_items)
            stats["loaded"] = len(transformed_items)
        
        except Exception as e:
            logger.error(f"[{self.source_name}] Pipeline run failed: {e}")
            raise
        
        return stats
```

### 6.3. 工商信息API流水线

**文件**: `data-ingestion-service/app/pipelines/aliyun_market_pipeline.py`

```python
# In data-ingestion-service/app/pipelines/aliyun_market_pipeline.py

import re
import ast
import urllib.parse
import urllib3
from typing import List, Dict, Any, Tuple
from .base_pipeline import BaseETLPipeline

class AliyunMarketPipeline(BaseETLPipeline):
    """
    阿里云市场工商信息API的ETL流水线。
    
    已知数据问题（API源缺陷）：
    1. 股东持股比例字段少乘100，处理时必须 * 100
    2. 变更记录、行政处罚等字段为类JSON字符串，需要用ast.literal_eval解析
    """
    
    source_name = "aliyun_market_company"
    
    def __init__(self, appcode: str):
        self.appcode = appcode
        self.host = "https://sdcomall.market.alicloudapi.com"
        self.path = "/company_full/query"
        self.http = urllib3.PoolManager()

    async def extract(self, keyword: str) -> List[Dict[str, Any]]:
        """调用工商信息API获取企业信息"""
        headers = {
            'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
            'Authorization': f'APPCODE {self.appcode}'
        }
        body = urllib.parse.urlencode({'keyword': keyword}).encode('utf-8')
        
        response = self.http.request(
            'POST', self.host + self.path,
            body=body, headers=headers
        )
        data = response.data.decode('utf-8')
        import json
        result = json.loads(data)
        
        if result.get("code") == "0":
            return [result.get("data", {})]
        return []

    def transform(self, raw_item: Dict[str, Any]) -> Tuple[Dict[str, Any], List[str]]:
        """转换工商信息数据，包含所有已知数据问题的修正"""
        warnings = []
        
        # --- 核心修正：股东持股比例 * 100 ---
        shareholders = self._parse_shareholders(
            raw_item.get("shareholders", ""),
            warnings
        )
        
        # --- 解析变更记录 ---
        change_records = self._parse_change_records(
            raw_item.get("changeRecords", ""),
            warnings
        )
        
        # --- 解析行政处罚 ---
        penalties = self._parse_penalties(
            raw_item.get("penalties", ""),
            warnings
        )
        
        return {
            "credit_code": raw_item.get("creditCode"),
            "company_name": raw_item.get("companyName"),
            "legal_person": raw_item.get("legalPerson"),
            "registered_capital": raw_item.get("registeredCapital"),
            "establishment_date": raw_item.get("establishmentDate"),
            "operating_status": raw_item.get("operatingStatus"),
            "business_scope": raw_item.get("businessScope"),
            "shareholders": shareholders,
            "change_records": change_records,
            "penalties": penalties,
            "_source": self.source_name,
            "_confidence": "Verified",
        }, warnings

    def _parse_shareholders(self, raw: str, warnings: List[str]) -> List[Dict]:
        """
        解析股东信息，并修正持股比例（API源缺陷：少乘100）。
        
        ⚠️ 重要：此处的 * 100 是修正API数据源的已知缺陷，不可删除。
        """
        if not raw:
            return []
        
        shareholders = []
        # 假设格式为 "姓名 百分比%" 或类JSON格式
        try:
            items = ast.literal_eval(raw) if raw.startswith('[') else []
        except (ValueError, SyntaxError):
            items = []
        
        total_corrected = 0.0
        for item in items:
            try:
                raw_percentage = float(str(item.get("percentage", "0")).replace('%', ''))
                # ⚠️ 关键修正：API返回值少乘100，此处补乘
                corrected_percentage = raw_percentage * 100
                total_corrected += corrected_percentage
                
                shareholders.append({
                    "name": item.get("name"),
                    "percentage": corrected_percentage,
                    "contribution": item.get("contribution"),
                })
            except (ValueError, TypeError) as e:
                warnings.append(f"股东持股比例解析失败: {e}")
        
        # 数据质量断言：总持股比例应接近100%
        if shareholders and not (95.0 <= total_corrected <= 105.0):
            warnings.append(
                f"⚠️ 数据质量警告：股东持股比例总和为 {total_corrected:.2f}%，"
                f"偏离100%，请人工核查。"
            )
        
        return shareholders

    def _parse_change_records(self, raw: str, warnings: List[str]) -> List[Dict]:
        """解析变更记录字段（类JSON字符串）"""
        if not raw:
            return []
        try:
            return ast.literal_eval(raw) if isinstance(raw, str) else raw
        except (ValueError, SyntaxError) as e:
            warnings.append(f"变更记录解析失败: {e}")
            return [{"raw": raw}]  # 保留原始数据，不丢失

    def _parse_penalties(self, raw: str, warnings: List[str]) -> List[Dict]:
        """解析行政处罚字段"""
        return self._parse_change_records(raw, warnings)  # 同样的解析逻辑

    async def load(self, transformed_items: List[Dict[str, Any]]):
        """将公司数据幂等地写入图数据库（通过storage-service API）"""
        import httpx
        async with httpx.AsyncClient() as client:
            for item in transformed_items:
                # 调用storage-service的图谱写入接口
                # 使用MERGE确保幂等性（以credit_code为唯一标识）
                await client.post(
                    f"{STORAGE_SERVICE_URL}/api/v1/graph/company",
                    json=item
                )
```

### 6.4. 医药魔方交易数据流水线

**文件**: `data-ingestion-service/app/pipelines/pharma_transaction_pipeline.py`

```python
# In data-ingestion-service/app/pipelines/pharma_transaction_pipeline.py

import re
from typing import List, Dict, Any, Tuple
from .base_pipeline import BaseETLPipeline

class PharmaTransactionPipeline(BaseETLPipeline):
    """
    医药魔方交易数据的ETL流水线。
    
    数据特点：
    1. Excel格式，需要预处理后传入
    2. 转让方/受让方字段可能包含多个实体（分号分隔）
    3. 受让方括号内标注了公司类型（如[跨国药企]）
    4. 权益信息字段包含地区和权益类型（需要解析）
    5. 靶点、疾病领域等字段在当前数据中为空，需要后续补全
    """
    
    source_name = "pharma_magic_transactions"

    def transform(self, raw_item: Dict[str, Any]) -> Tuple[Dict[str, Any], List[str]]:
        warnings = []
        
        # 解析转让方（可能多个）
        sellers = self._parse_multi_entity(raw_item.get("转让方", ""))
        
        # 解析受让方（可能多个，含类型标注）
        buyers_raw = self._parse_multi_entity(raw_item.get("受让方", ""))
        buyers = [self._parse_buyer_with_type(b) for b in buyers_raw]
        
        # 解析金额
        amount_info = self._parse_amount(raw_item.get("金额", ""))
        
        # 解析权益信息
        rights_info = self._parse_rights(raw_item.get("权益", ""))
        
        # 解析项目名称（可能多个）
        assets = self._parse_multi_entity(raw_item.get("项目名称", ""))
        
        # 标注数据完整性
        if not raw_item.get("靶点"):
            warnings.append(f"资产'{assets}'的靶点信息缺失，需后续补全")
        
        return {
            "deal_id": self._generate_deal_id(raw_item),
            "deal_date": raw_item.get("日期"),
            "deal_type": raw_item.get("交易类型"),
            "sellers": sellers,
            "buyers": buyers,
            "assets": assets,
            "amount": amount_info,
            "rights": rights_info,
            "hot_tags": raw_item.get("热门标签", "").split("、") if raw_item.get("热门标签") else [],
            "_data_completeness": "partial" if warnings else "complete",
            "_source": self.source_name,
        }, warnings

    def _parse_multi_entity(self, raw: str) -> List[str]:
        """解析可能包含多个实体的字段（分号或顿号分隔）"""
        if not raw:
            return []
        return [e.strip() for e in re.split(r'[;；、]', raw) if e.strip()]

    def _parse_buyer_with_type(self, raw: str) -> Dict:
        """解析受让方，提取括号内的公司类型"""
        match = re.match(r'^(.*?)\[(.+?)\]$', raw.strip())
        if match:
            return {"name": match.group(1).strip(), "type": match.group(2)}
        return {"name": raw.strip(), "type": "unknown"}

    def _parse_amount(self, raw: str) -> Dict:
        """解析金额字段，提取数值和货币单位"""
        if not raw:
            return {"raw": "", "value": None, "currency": None, "unit": None}
        
        # 匹配模式如 "1.2亿美元" 或 "$120M"
        match = re.search(r'(\d+\.?\d*)\s*(亿|百万|万)?\s*(美元|人民币|USD|CNY|RMB)?', raw)
        if match:
            return {
                "raw": raw,
                "value": float(match.group(1)),
                "unit": match.group(2) or "",
                "currency": match.group(3) or "USD"
            }
        return {"raw": raw, "value": None, "currency": None, "unit": None}

    def _parse_rights(self, raw: str) -> Dict:
        """解析权益信息，提取地区和权益类型"""
        if not raw:
            return {"raw": "", "regions": [], "right_types": []}
        
        # 常见模式："中国区独家许可" 或 "全球权益"
        regions = []
        if "中国" in raw:
            regions.append("China")
        if "全球" in raw or "global" in raw.lower():
            regions.append("Global")
        
        right_types = []
        if "许可" in raw or "License" in raw:
            right_types.append("License")
        if "收购" in raw or "Acquisition" in raw:
            right_types.append("Acquisition")
        
        return {"raw": raw, "regions": regions, "right_types": right_types}

    def _generate_deal_id(self, raw_item: Dict) -> str:
        """生成唯一的交易ID"""
        import hashlib
        key = f"{raw_item.get('日期', '')}-{raw_item.get('转让方', '')}-{raw_item.get('项目名称', '')}"
        return hashlib.md5(key.encode()).hexdigest()[:16]

    async def load(self, transformed_items: List[Dict[str, Any]]):
        """将交易数据幂等地写入图数据库"""
        import httpx
        async with httpx.AsyncClient() as client:
            for item in transformed_items:
                await client.post(
                    f"{STORAGE_SERVICE_URL}/api/v1/graph/deal",
                    json=item
                )
```

---

## 7. 跨模块集成与服务间通信规范

### 7.1. 服务调用关系

```
前端/用户
    │
    ▼
backend (API Gateway)
    ├── → qna-service          (问答请求)
    ├── → storage-service      (知识检索、图谱查询)
    ├── → search-service       (外部搜索)
    └── → data-ingestion-service (ETL触发)

qna-service
    ├── → storage-service      (内部向量检索)
    └── → search-service       (外部Web搜索)

data-ingestion-service
    └── → storage-service      (数据写入)
```

### 7.2. 统一响应格式

所有新增的API接口，必须遵循以下统一响应格式：

```json
{
  "success": true,
  "data": { ... },
  "error": null,
  "metadata": {
    "request_id": "uuid",
    "timestamp": "2026-03-01T10:00:00Z",
    "version": "1.0"
  }
}
```

### 7.3. 错误处理规范

| 错误类型 | HTTP状态码 | 处理方式 |
| :--- | :--- | :--- |
| 参数验证失败 | 422 | Pydantic自动处理，返回字段级错误信息 |
| 外部服务不可用 | 503 | 返回降级结果，不抛出500 |
| LLM调用超时 | 504 | 重试3次后返回503，记录日志 |
| 图谱查询无结果 | 200 | 返回空数组，附带`data_completeness`说明 |

---

## 8. 测试策略

### 8.1. 单元测试

每个新增的核心函数都必须有对应的单元测试，重点覆盖以下场景：

| 测试对象 | 关键测试用例 |
| :--- | :--- |
| `AliyunMarketPipeline._parse_shareholders` | 持股比例×100修正是否正确；总和不等于100%时是否触发警告 |
| `grader.grade_relevance` | 三个分数区间的分类是否正确；知识缺口记录是否触发 |
| `GraphStore.get_treatment_landscape` | 不同用户层级返回的字段是否符合分级披露规则 |
| `BDCopilotAgent` 排他性规则 | 近18个月有同类交易的公司是否被正确降级 |

### 8.2. 集成测试

针对关键的跨服务调用链，编写集成测试：

```python
# tests/integration/test_qna_pipeline.py

async def test_crag_with_low_relevance():
    """测试当内部知识库相关性低时，CRAG是否正确触发外部搜索"""
    response = await qna_client.ask(
        query="2026年1月最新的GLP-1药物临床试验结果",  # 内部知识库不太可能有此内容
        user_id="test_user"
    )
    assert response["metadata"]["retrieval_path"] == "crag_corrected"
    assert len(response["sources"]) > 0
    assert any(s["source"] == "tavily" for s in response["sources"])
```

---

## 9. 部署与配置变更

### 9.1. `docker-compose.yml` 新增服务

```yaml
# 在现有docker-compose.yml中新增以下服务

  qna-service:
    build: ./qna-service
    ports:
      - "8006:8000"
    environment:
      - STORAGE_SERVICE_URL=http://storage-service:8000
      - SEARCH_SERVICE_URL=http://search-service:8000
      - TAVILY_API_KEY=${TAVILY_API_KEY}
      - OPENAI_API_KEY=${OPENAI_API_KEY}
    depends_on:
      - storage-service
      - search-service

  data-ingestion-service:
    build: ./data-ingestion-service
    ports:
      - "8007:8000"
    environment:
      - STORAGE_SERVICE_URL=http://storage-service:8000
      - ALIYUN_APPCODE=${ALIYUN_APPCODE}
      - CELERY_BROKER_URL=redis://redis:6379/2
    depends_on:
      - storage-service
      - redis
```

### 9.2. 新增环境变量

在`.env.example`中新增以下变量：

```bash
# 外部搜索
TAVILY_API_KEY=your_tavily_api_key

# 工商信息API
ALIYUN_APPCODE=your_aliyun_appcode

# 热度阈值配置
HOTNESS_PEAK_THRESHOLD=5.0
HOTNESS_FADING_THRESHOLD=1.0

# 相关性分数阈值
RELEVANCE_HIGH_THRESHOLD=0.75
RELEVANCE_LOW_THRESHOLD=0.45
```
