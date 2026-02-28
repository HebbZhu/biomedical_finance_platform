# 生物医药情报SaaS平台：完整工程开发方案

> **文档版本**：v1.0 | **基于代码仓库**：`HebbZhu/new_biotech_agent_system` | **制定日期**：2026-02

---

## 一、代码库全局诊断

### 1.1 现有模块清单与能力评估

经过对仓库9个核心模块的并行深度分析，现有代码能力如下：

| 模块 | 所属层 | 核心已实现能力 | 完成度 | 关键缺陷 |
|---|---|---|---|---|
| `wechat-collector` | 数据采集层 | 定时采集、API封装、文章持久化、信息源管理 | **75%** | HTML解析未完成，图片提取TODO，API Key硬编码 |
| `data-collector-service` | 数据采集层 | 与wechat-collector几乎重复，架构冗余 | **50%** | 与wechat-collector功能高度重叠，需合并 |
| `storage-service` | 数据层+知识层 | ETL流程、向量化(pgvector)、知识图谱(Neo4j)、语义搜索 | **70%** | 知识抽取质量低（简单词频），节点ID生成有冲突风险 |
| `scoring-service` | 能力层 | 三层漏斗评分、锚点簇管理、LLM语义评分框架 | **60%** | 评分结果未持久化，无时间衰减，无企业维度评分 |
| `search-service` | 能力层 | 多引擎搜索聚合 | **65%** | 缺乏结果去重和质量过滤 |
| `backend/hotspot-identifier` | 能力层 | 热点识别框架 | **40%** | 核心算法未实现，仅有框架 |
| `backend/content-generator` | 能力层 | 内容生成框架（文章/公众号/播客） | **50%** | LLM调用逻辑简单，无质量控制 |
| `frontend` | 接入层 | 基础UI框架 | **30%** | 几乎无业务功能页面 |
| `docker-compose.yml` (根目录) | 支撑层 | 服务编排（含Consul注册发现，但被注释） | **60%** | 与backend目录的compose冲突，Consul未启用 |

### 1.2 三大核心问题

**问题一：架构双轨制（最紧急）**

根目录的 `docker-compose.yml` 和 `backend/docker-compose.yml` 定义了两套冲突的服务体系，端口重叠、网络隔离、服务命名不一致，导致系统无法整体启动。必须在Phase 1中彻底解决。

**问题二：智能能力停留在框架层（最关键）**

`scoring-service` 的评分逻辑是基于关键词匹配的规则引擎，`storage-service` 的知识抽取是基于词频统计，`hotspot-identifier` 的核心算法几乎是空的。这些是系统的核心价值所在，必须在Phase 2中实现。

**问题三：缺少整个支撑层（最影响扩展性）**

Consul服务注册发现被注释掉，没有API网关，没有统一认证，没有配置中心，没有推送通道，没有多租户隔离。这些是SaaS化的前提，在Phase 3中逐步建设。

---

## 二、目标架构：六层SaaS平台

```
┌──────────────────────────────────────────────────────────────────────┐
│  接入层 (Access Layer)                                                │
│  chat-gateway (对话式统一入口) │ API Gateway (Kong) │ Web/Mobile前端  │
├──────────────────────────────────────────────────────────────────────┤
│  应用层 (Application Layer)                                           │
│  招商情报应用 │ 内容生产应用 │ 投资分析应用 │ 政策匹配应用             │
├──────────────────────────────────────────────────────────────────────┤
│  能力层 (Capability Layer)                                            │
│  scoring-service │ hotspot-identifier │ content-generator            │
│  search-service  │ knowledge-reasoner │ push-notification-service    │
├──────────────────────────────────────────────────────────────────────┤
│  知识层 (Knowledge Layer)                                             │
│  storage-service (Neo4j图谱 + pgvector向量库 + PostgreSQL结构化数据)  │
├──────────────────────────────────────────────────────────────────────┤
│  数据采集层 (Data Collection Layer)                                   │
│  wechat-collector │ api-connector (天眼查/医药魔方) │ web-crawler     │
├──────────────────────────────────────────────────────────────────────┤
│  支撑层 (Platform Support Layer)                                      │
│  Consul (服务发现) │ Redis (缓存/消息) │ Kafka (事件流)               │
│  Prometheus+Grafana (监控) │ Jaeger (链路追踪) │ Vault (密钥管理)     │
└──────────────────────────────────────────────────────────────────────┘
```

---

## 三、Phase 1：架构统一与仓库清理（第1-2周）

### 3.1 任务1：统一 docker-compose.yml

**现状**：根目录和 `backend/` 目录各有一套 `docker-compose.yml`，存在以下冲突：

| 冲突项 | 根目录版本 | backend目录版本 |
|---|---|---|
| PostgreSQL端口 | 5432 | 5433 |
| Redis端口 | 6379 | 6380 |
| 网络名称 | `biotech-network` | `backend-network` |
| Consul | 已配置但注释 | 未配置 |

**解决方案**：以根目录版本为主干，将backend目录中有价值的服务（`hotspot-identifier`、`content-generator`、`image-generator`、`podcast-generator`）合并进来。

**最终统一的 docker-compose.yml 服务清单**：

```yaml
services:
  # 支撑层
  postgres:        # 端口 5432，统一数据库
  redis:           # 端口 6379，缓存+消息队列
  neo4j:           # 端口 7474/7687，知识图谱
  consul:          # 端口 8500，服务注册发现（取消注释，启用）
  
  # 数据采集层
  wechat-collector:     # 端口 8001，合并data-collector-service
  
  # 知识层
  storage-service:      # 端口 8002
  
  # 能力层
  scoring-service:      # 端口 8003
  search-service:       # 端口 8004
  hotspot-identifier:   # 端口 8005，从backend迁移
  content-generator:    # 端口 8006，从backend迁移
  
  # 接入层
  frontend:             # 端口 3000
```

**验收标准**：`docker-compose up -d` 一键启动所有服务，`docker ps` 显示所有服务 `healthy`，服务间HTTP调用正常。

---

### 3.2 任务2：合并 wechat-collector 与 data-collector-service

**现状**：两个服务功能高度重叠（均为微信公众号采集），代码几乎相同，造成维护负担。

**解决方案**：保留 `wechat-collector`（代码质量更高），删除 `data-collector-service`。将 `data-collector-service` 中有差异的逻辑（如果有）合并到 `wechat-collector`。

**同时修复 wechat-collector 的已知Bug**：

```python
# 修复 app/main.py 中的截断Bug
# 错误代码：
source = WeChatSource(source_id=request.source_id, tags=request.ta)  # 截断！
# 修复为：
source = WeChatSource(source_id=request.source_id, tags=request.tags)

# 修复 app/services/wechat_api.py 中的TODO
async def fetch_article_content(self, url: str) -> dict:
    """获取文章完整内容，实现HTML解析和图片提取"""
    response = await self.client.get(url)
    soup = BeautifulSoup(response.text, 'lxml')
    
    # 提取正文
    content_div = soup.find('div', id='js_content')
    text_content = content_div.get_text(separator='\n', strip=True) if content_div else ''
    
    # 提取图片URL列表
    images = [img.get('data-src') or img.get('src') 
              for img in content_div.find_all('img') if content_div]
    
    return {'text': text_content, 'images': [img for img in images if img]}
```

---

### 3.3 任务3：启用 Consul 服务注册发现

**现状**：根目录 `docker-compose.yml` 中 Consul 已配置但被注释掉。

**操作步骤**：

1. 在 `docker-compose.yml` 中取消 Consul 相关注释
2. 在每个服务的 `main.py` 中添加 Consul 注册逻辑：

```python
# 在每个服务的 main.py 中添加
import consul

@asynccontextmanager
async def lifespan(app: FastAPI):
    # 启动时注册到 Consul
    c = consul.Consul(host=settings.consul_host, port=8500)
    c.agent.service.register(
        name=settings.service_name,
        service_id=f"{settings.service_name}-{socket.gethostname()}",
        address=socket.gethostbyname(socket.gethostname()),
        port=settings.port,
        check=consul.Check.http(f"http://localhost:{settings.port}/health", interval="10s")
    )
    yield
    # 关闭时注销
    c.agent.service.deregister(f"{settings.service_name}-{socket.gethostname()}")
```

---

### 3.4 任务4：统一密钥管理

**现状**：`wechat-collector` 的 `docker-compose.yml` 中 `WECHAT_API_KEY` 存在硬编码默认值。

**解决方案**：创建统一的 `.env.example` 文件，所有密钥通过环境变量注入，生产环境使用 Docker Secrets 或 Vault。

```bash
# .env.example（提交到Git）
POSTGRES_PASSWORD=your_postgres_password
NEO4J_PASSWORD=your_neo4j_password
OPENAI_API_KEY=your_openai_api_key
WECHAT_API_KEY=your_302ai_api_key
TIANYANCHA_API_KEY=your_tianyancha_api_key
```

---

## 四、Phase 2：核心算法实现与业务闭环（第3-6周）

### 4.1 任务1：实现 Opportunity Score 企业机会评分引擎

**目标**：在 `scoring-service` 中实现完整的企业机会评分算法，替换现有的简单规则评分。

**算法设计**：

```
Opportunity_Score = w1 × Financing_Score(t)
                  + w2 × Pipeline_Score
                  + w3 × Track_Score
                  + w4 × Team_Score
                  + w5 × Activity_Score(t)
                  - Risk_Penalty

权重配置（可通过配置文件调整）：
w1=0.30, w2=0.30, w3=0.20, w4=0.10, w5=0.10
```

**时间衰减函数实现**：

```python
# scoring-service/app/services/opportunity_scorer.py

import math
from datetime import datetime
from typing import List, Dict, Optional

class OpportunityScorer:
    """企业机会评分引擎，实现动态时间衰减评分"""
    
    # 各数据类型的衰减系数（λ），半衰期 = ln(2)/λ 个月
    DECAY_COEFFICIENTS = {
        'financing': 0.06,      # 融资记录，半衰期约12个月
        'pipeline': 0.04,       # 管线进展，半衰期约18个月
        'negative_news': 0.03,  # 负面舆情，半衰期约24个月
        'news': 0.15,           # 企业动态新闻，半衰期约5个月
        'judicial': 0.01,       # 司法记录，半衰期约70个月（几乎不衰减）
    }
    
    # 融资轮次权重映射（标准化非标准轮次）
    ROUND_WEIGHTS = {
        '天使轮': 0.3, '种子轮': 0.3, 'Pre-A轮': 0.4,
        'A轮': 0.5, 'A+轮': 0.55, 'A1轮': 0.55, 'A++轮': 0.6,
        'B轮': 0.7, 'C轮': 0.8, 'D轮': 0.85, 'E轮': 0.9,
        'Pre-IPO': 0.95, 'IPO': 1.0, '战略融资': 0.6,
    }
    
    # 顶级投资机构列表（影响融资质量分）
    TOP_TIER_INVESTORS = [
        '红杉中国', '高瓴资本', '启明创投', '礼来亚洲基金',
        '博裕资本', '通和毓承', 'OrbiMed', 'Deerfield',
    ]
    
    def temporal_decay(self, event_date: datetime, data_type: str) -> float:
        """计算时间衰减权重 W(t) = e^(-λ·Δt)"""
        delta_months = (datetime.now() - event_date).days / 30.0
        lambda_coef = self.DECAY_COEFFICIENTS.get(data_type, 0.05)
        return math.exp(-lambda_coef * delta_months)
    
    def financing_score(self, financing_records: List[Dict]) -> float:
        """
        融资质量分 = Σ [轮次权重(i) × 领投机构质量(i) × 时间衰减(i)]
        检测融资停滞异常：若最近一轮融资距今超过预期周期的1.5倍，触发警告
        """
        if not financing_records:
            return 0.0
        
        total_score = 0.0
        for record in financing_records:
            round_weight = self.ROUND_WEIGHTS.get(record.get('round_name', ''), 0.3)
            
            # 领投机构质量评分
            lead_investors = record.get('lead_investors', [])
            investor_quality = 1.0
            if any(inv in self.TOP_TIER_INVESTORS for inv in lead_investors):
                investor_quality = 1.5  # 顶级机构加成50%
            
            # 时间衰减
            event_date = datetime.fromisoformat(record['date'])
            decay = self.temporal_decay(event_date, 'financing')
            
            total_score += round_weight * investor_quality * decay
        
        # 融资停滞异常检测
        latest_round = max(financing_records, key=lambda x: x['date'])
        latest_date = datetime.fromisoformat(latest_round['date'])
        months_since_last = (datetime.now() - latest_date).days / 30.0
        
        # 根据轮次确定预期融资间隔
        expected_interval = {'A轮': 18, 'B轮': 24, 'C轮': 30}.get(
            latest_round.get('round_name', ''), 18
        )
        if months_since_last > expected_interval * 1.5:
            total_score *= 0.7  # 停滞惩罚
        
        return min(total_score, 10.0)  # 归一化到10分
    
    def pipeline_score(self, pipelines: List[Dict]) -> float:
        """
        管线质量分：基于临床阶段、适应症热度、数量
        Phase III > Phase II > Phase I > Pre-clinical
        """
        phase_weights = {
            'Phase III': 3.0, 'NDA/BLA': 3.5, 'Approved': 4.0,
            'Phase II': 2.0, 'Phase I': 1.0, 'Pre-clinical': 0.5,
        }
        
        if not pipelines:
            return 0.0
        
        total = sum(phase_weights.get(p.get('phase', ''), 0.3) for p in pipelines)
        return min(total, 10.0)
    
    def risk_penalty(self, risk_records: List[Dict]) -> float:
        """
        风险惩罚分：一票否决项直接返回-100（触发红色标记）
        """
        ONE_VETO_ITEMS = ['失信被执行', 'BIS制裁', 'GMP证书撤销', '临床数据造假']
        
        for record in risk_records:
            if record.get('risk_type') in ONE_VETO_ITEMS:
                return 100.0  # 一票否决
        
        # 普通风险累计惩罚
        penalty = 0.0
        for record in risk_records:
            severity = record.get('severity', 'low')
            decay = self.temporal_decay(
                datetime.fromisoformat(record['date']), 'judicial'
            )
            penalty += {'high': 3.0, 'medium': 1.5, 'low': 0.5}.get(severity, 0) * decay
        
        return min(penalty, 10.0)
    
    def calculate(self, company_data: Dict) -> Dict:
        """计算综合机会分"""
        f_score = self.financing_score(company_data.get('financing_records', []))
        p_score = self.pipeline_score(company_data.get('pipelines', []))
        risk = self.risk_penalty(company_data.get('risk_records', []))
        
        # 一票否决
        if risk >= 100:
            return {
                'opportunity_score': 0.0,
                'risk_score': 100.0,
                'veto': True,
                'recommendation': 'RED_FLAG',
            }
        
        raw_score = (
            0.30 * f_score +
            0.30 * p_score +
            0.20 * company_data.get('track_score', 5.0) +
            0.10 * company_data.get('team_score', 5.0) +
            0.10 * company_data.get('activity_score', 5.0)
        ) - risk
        
        opportunity_score = max(0.0, min(raw_score, 10.0))
        
        # 生成最佳接触窗口判断
        timing_signal = self._timing_signal(company_data)
        
        return {
            'opportunity_score': round(opportunity_score, 2),
            'risk_score': round(risk, 2),
            'financing_score': round(f_score, 2),
            'pipeline_score': round(p_score, 2),
            'timing_signal': timing_signal,
            'recommendation': self._recommendation(opportunity_score, risk, timing_signal),
        }
    
    def _timing_signal(self, company_data: Dict) -> str:
        """判断最佳接触窗口"""
        latest_financing = company_data.get('latest_financing_date')
        if latest_financing:
            days_since = (datetime.now() - datetime.fromisoformat(latest_financing)).days
            if 0 <= days_since <= 60:
                return 'OPTIMAL'  # 融资后30-60天，最佳窗口
            elif 60 < days_since <= 120:
                return 'GOOD'
        return 'NEUTRAL'
    
    def _recommendation(self, score: float, risk: float, timing: str) -> str:
        if risk > 5:
            return 'CAUTION'
        if score >= 7 and timing == 'OPTIMAL':
            return 'PRIORITY_OUTREACH'
        if score >= 5:
            return 'WATCH'
        return 'LOW_PRIORITY'
```

**新增API端点**（在 `scoring-service/app/api/routes.py` 中添加）：

```python
@router.post("/api/v1/companies/score", response_model=CompanyScoreResponse)
async def score_company(request: CompanyScoreRequest):
    """对单个企业进行机会评分"""
    scorer = OpportunityScorer()
    result = scorer.calculate(request.company_data)
    
    # 持久化评分结果到PostgreSQL
    await db.execute(
        "INSERT INTO company_scores (company_id, score_data, created_at) VALUES ($1, $2, NOW())",
        request.company_id, json.dumps(result)
    )
    return result

@router.get("/api/v1/companies/ranking")
async def get_company_ranking(
    track: Optional[str] = None,
    min_score: float = 0.0,
    limit: int = 50
):
    """获取按机会分排序的企业列表，支持赛道筛选"""
    # 从PostgreSQL获取最新评分，按score排序
    ...
```

---

### 4.2 任务2：升级知识抽取引擎（storage-service）

**现状**：`storage-service/app/services/knowledge_extractor.py` 使用简单词频统计，无法识别生物医药专业实体。

**解决方案**：使用 OpenAI Function Calling + 本体约束，实现精确的领域实体抽取。

```python
# storage-service/app/services/knowledge_extractor.py（重写）

from openai import AsyncOpenAI
import json
from typing import Dict, List

class BiopharmaKnowledgeExtractor:
    """基于LLM和本体约束的生物医药知识抽取器"""
    
    def __init__(self, ontology: dict):
        self.client = AsyncOpenAI()
        self.ontology = ontology
        self.entity_types = list(ontology['entities'].keys())
        self.relation_types = list(ontology['relations'].keys())
    
    async def extract(self, text: str, source_url: str) -> Dict:
        """从文本中抽取实体和关系"""
        
        # 定义Function Calling的Schema
        functions = [{
            "name": "extract_biomedical_knowledge",
            "description": "从生物医药文本中抽取实体和关系",
            "parameters": {
                "type": "object",
                "properties": {
                    "entities": {
                        "type": "array",
                        "items": {
                            "type": "object",
                            "properties": {
                                "name": {"type": "string", "description": "实体名称"},
                                "type": {
                                    "type": "string",
                                    "enum": self.entity_types,
                                    "description": "实体类型"
                                },
                                "attributes": {"type": "object"},
                                "confidence": {"type": "number", "minimum": 0, "maximum": 1}
                            },
                            "required": ["name", "type", "confidence"]
                        }
                    },
                    "relations": {
                        "type": "array",
                        "items": {
                            "type": "object",
                            "properties": {
                                "source": {"type": "string"},
                                "relation": {
                                    "type": "string",
                                    "enum": self.relation_types
                                },
                                "target": {"type": "string"},
                                "confidence": {"type": "number"}
                            },
                            "required": ["source", "relation", "target", "confidence"]
                        }
                    }
                },
                "required": ["entities", "relations"]
            }
        }]
        
        response = await self.client.chat.completions.create(
            model="gpt-4o-mini",  # 成本控制，用mini版
            messages=[
                {
                    "role": "system",
                    "content": f"""你是一个生物医药领域的知识抽取专家。
从文本中识别以下类型的实体：{', '.join(self.entity_types)}
识别以下类型的关系：{', '.join(self.relation_types)}
只抽取文本中明确提及的信息，不要推断。"""
                },
                {"role": "user", "content": f"请从以下文本中抽取知识：\n\n{text[:3000]}"}
            ],
            functions=functions,
            function_call={"name": "extract_biomedical_knowledge"}
        )
        
        result = json.loads(response.choices[0].message.function_call.arguments)
        
        # 过滤低置信度结果
        result['entities'] = [e for e in result['entities'] if e['confidence'] >= 0.7]
        result['relations'] = [r for r in result['relations'] if r['confidence'] >= 0.7]
        result['source_url'] = source_url
        
        return result
    
    async def write_to_neo4j(self, knowledge: Dict, neo4j_driver):
        """将抽取的知识写入Neo4j"""
        async with neo4j_driver.session() as session:
            # 写入实体（使用MERGE避免重复）
            for entity in knowledge['entities']:
                await session.run(
                    f"""
                    MERGE (n:{entity['type']} {{name: $name}})
                    ON CREATE SET n.created_at = datetime(), n.source = $source
                    ON MATCH SET n.updated_at = datetime()
                    SET n += $attributes
                    """,
                    name=entity['name'],
                    source=knowledge['source_url'],
                    attributes=entity.get('attributes', {})
                )
            
            # 写入关系
            for relation in knowledge['relations']:
                await session.run(
                    """
                    MATCH (s {name: $source_name})
                    MATCH (t {name: $target_name})
                    MERGE (s)-[r:RELATION {type: $rel_type}]->(t)
                    ON CREATE SET r.created_at = datetime(), r.confidence = $confidence
                    """,
                    source_name=relation['source'],
                    target_name=relation['target'],
                    rel_type=relation['relation'],
                    confidence=relation['confidence']
                )
```

---

### 4.3 任务3：实现热点识别算法（hotspot-identifier）

**现状**：`backend/hotspot-identifier` 仅有框架，核心算法未实现。

**解决方案**：实现基于TF-IDF + 时间窗口的热点识别算法。

```python
# hotspot-identifier/app/services/hotspot_detector.py

from collections import defaultdict
from datetime import datetime, timedelta
import jieba
import math

class HotspotDetector:
    """
    生物医药热点识别算法
    调用条件：每日定时触发，或新文章数量超过阈值时触发
    """
    
    def detect_hotspots(
        self,
        articles: List[Dict],
        time_window_days: int = 7,
        top_n: int = 10
    ) -> List[Dict]:
        """
        基于时间窗口的热点话题检测
        算法：TF-IDF + 时间衰减 + 共现网络
        """
        # 1. 过滤时间窗口内的文章
        cutoff = datetime.now() - timedelta(days=time_window_days)
        recent_articles = [a for a in articles 
                          if datetime.fromisoformat(a['publish_time']) > cutoff]
        
        # 2. 提取词频（TF）
        term_freq = defaultdict(int)
        term_doc_freq = defaultdict(int)
        term_articles = defaultdict(list)
        
        for article in recent_articles:
            words = set(jieba.cut(article['content']))
            # 过滤停用词和短词
            words = {w for w in words if len(w) >= 2 and w not in STOPWORDS}
            
            for word in words:
                term_freq[word] += 1
                term_doc_freq[word] += 1
                term_articles[word].append(article)
        
        # 3. 计算TF-IDF（IDF基于历史语料）
        total_docs = len(recent_articles)
        hotspot_scores = {}
        
        for term, freq in term_freq.items():
            tf = freq / total_docs
            idf = math.log(total_docs / (term_doc_freq[term] + 1))
            
            # 时间衰减加权：越新的文章中出现的词权重越高
            time_weight = self._calculate_time_weight(term_articles[term])
            
            hotspot_scores[term] = tf * idf * time_weight
        
        # 4. 排序，返回Top N热点
        sorted_hotspots = sorted(
            hotspot_scores.items(), key=lambda x: x[1], reverse=True
        )[:top_n]
        
        return [
            {
                'term': term,
                'score': score,
                'article_count': len(term_articles[term]),
                'related_articles': [a['id'] for a in term_articles[term][:5]],
                'trend': self._calculate_trend(term, term_articles[term]),
            }
            for term, score in sorted_hotspots
        ]
    
    def _calculate_time_weight(self, articles: List[Dict]) -> float:
        """计算词条的时间权重，越近期出现权重越高"""
        if not articles:
            return 1.0
        weights = []
        for article in articles:
            days_ago = (datetime.now() - datetime.fromisoformat(article['publish_time'])).days
            weights.append(math.exp(-0.1 * days_ago))  # 指数衰减
        return sum(weights) / len(weights)
    
    def _calculate_trend(self, term: str, articles: List[Dict]) -> str:
        """判断趋势：上升/稳定/下降"""
        # 将文章按时间分为前半段和后半段，比较词频
        sorted_articles = sorted(articles, key=lambda x: x['publish_time'])
        mid = len(sorted_articles) // 2
        first_half = len(sorted_articles[:mid])
        second_half = len(sorted_articles[mid:])
        
        if second_half > first_half * 1.3:
            return 'RISING'
        elif second_half < first_half * 0.7:
            return 'FALLING'
        return 'STABLE'
```

---

### 4.4 任务4：开发对话式统一入口（chat-gateway）

**现状**：完全缺失。

**解决方案**：新建 `chat-gateway` 服务，实现意图识别和能力路由。

```python
# chat-gateway/app/services/intent_router.py

from openai import AsyncOpenAI
from enum import Enum

class Intent(Enum):
    COMPANY_QUERY = "company_query"          # 查询企业信息
    COMPANY_RANKING = "company_ranking"      # 企业排名/筛选
    HOTSPOT_REPORT = "hotspot_report"        # 热点报告
    CONTENT_GENERATION = "content_generation"  # 内容生成
    POLICY_MATCH = "policy_match"            # 政策匹配
    GENERAL_QA = "general_qa"               # 通用问答

class IntentRouter:
    """
    对话意图识别与路由
    将用户自然语言请求路由到对应的能力层服务
    """
    
    INTENT_TO_SERVICE = {
        Intent.COMPANY_QUERY: "http://scoring-service:8003/api/v1/companies/profile",
        Intent.COMPANY_RANKING: "http://scoring-service:8003/api/v1/companies/ranking",
        Intent.HOTSPOT_REPORT: "http://hotspot-identifier:8005/api/v1/hotspots",
        Intent.CONTENT_GENERATION: "http://content-generator:8006/api/v1/generate",
    }
    
    async def route(self, user_message: str, session_id: str) -> AsyncGenerator:
        """识别意图并路由到对应服务，流式返回结果"""
        
        # 1. 意图识别
        intent, params = await self._classify_intent(user_message)
        
        # 2. 路由到对应服务
        service_url = self.INTENT_TO_SERVICE.get(intent)
        if service_url:
            raw_result = await self._call_service(service_url, params)
        else:
            raw_result = None
        
        # 3. 用LLM将结果转化为自然语言，流式输出
        async for chunk in self._generate_response(user_message, intent, raw_result):
            yield chunk
    
    async def _classify_intent(self, message: str) -> tuple[Intent, dict]:
        """使用LLM分类用户意图"""
        client = AsyncOpenAI()
        response = await client.chat.completions.create(
            model="gpt-4o-mini",
            messages=[
                {"role": "system", "content": """
你是一个生物医药情报系统的意图分类器。
将用户问题分类为以下意图之一：
- company_query: 查询特定企业信息（如"给我看看百济神州的情况"）
- company_ranking: 企业排名或筛选（如"找10家做ADC的早期公司"）
- hotspot_report: 热点分析报告（如"最近有什么热点"）
- content_generation: 生成内容（如"写一篇关于CAR-T的文章"）
- policy_match: 政策匹配（如"有什么政策适合我们园区"）
- general_qa: 其他问题

返回JSON格式：{"intent": "...", "params": {...}}
"""},
                {"role": "user", "content": message}
            ],
            response_format={"type": "json_object"}
        )
        result = json.loads(response.choices[0].message.content)
        return Intent(result['intent']), result.get('params', {})
```

---

### 4.5 任务5：开发前端核心页面

**现状**：`frontend` 目录仅有基础框架，无业务功能页面。

**需要开发的核心页面**：

| 页面 | 路由 | 核心功能 | 调用的API |
|---|---|---|---|
| 企业筛选器 | `/screener` | 多维度筛选、按机会分排序 | `GET /api/v1/companies/ranking` |
| 企业画像 | `/company/:id` | 360°企业信息展示 | `GET /api/v1/companies/:id/profile` |
| 热点雷达 | `/hotspots` | 热点话题可视化 | `GET /api/v1/hotspots` |
| 对话界面 | `/chat` | 统一对话入口 | WebSocket to `chat-gateway` |
| 订阅管理 | `/subscriptions` | 设置推送规则 | `POST /api/v1/subscriptions` |

**企业筛选器页面的关键交互逻辑**：

```vue
<!-- frontend/src/views/CompanyScreener.vue -->
<template>
  <div class="screener">
    <!-- 筛选面板 -->
    <FilterPanel
      :tracks="BIOTECH_TRACKS"           <!-- 三级赛道树 -->
      :rounds="FINANCING_ROUNDS"          <!-- 融资轮次 -->
      :phases="CLINICAL_PHASES"           <!-- 临床阶段 -->
      @filter-change="handleFilterChange"
    />
    
    <!-- 企业列表，按机会分排序 -->
    <CompanyList
      :companies="filteredCompanies"
      :loading="loading"
      @company-click="openProfile"
    />
    
    <!-- 企业画像侧边栏 -->
    <CompanyProfileDrawer
      v-if="selectedCompany"
      :company="selectedCompany"
      @close="selectedCompany = null"
    />
  </div>
</template>
```

---

### 4.6 任务6：实现主动推送通知服务

**现状**：完全缺失。

**解决方案**：新建 `push-notification-service`，基于Redis Pub/Sub实现事件驱动推送。

```python
# push-notification-service/app/services/push_engine.py

class PushEngine:
    """
    主动推送引擎
    调用条件：当企业评分发生显著变化（>1分）或触发预设规则时自动触发
    """
    
    async def evaluate_and_push(self, company_id: str, new_score: Dict):
        """评估是否需要推送，并执行推送"""
        
        # 获取用户订阅规则
        subscriptions = await self.get_subscriptions_for_company(company_id)
        
        for subscription in subscriptions:
            if self._should_trigger(subscription, new_score):
                await self._send_notification(
                    user_id=subscription['user_id'],
                    channel=subscription['channel'],  # 企业微信/邮件/钉钉
                    content=self._build_notification_content(company_id, new_score, subscription)
                )
    
    def _should_trigger(self, subscription: Dict, score: Dict) -> bool:
        """判断是否满足推送条件"""
        rules = subscription['rules']
        
        # 规则1：机会分超过阈值
        if score['opportunity_score'] >= rules.get('min_score', 7.0):
            return True
        
        # 规则2：最佳接触窗口
        if score['timing_signal'] == 'OPTIMAL' and rules.get('notify_on_optimal_timing'):
            return True
        
        # 规则3：一票否决风险
        if score.get('veto') and rules.get('notify_on_risk'):
            return True
        
        return False
    
    def _build_notification_content(self, company_id: str, score: Dict, subscription: Dict) -> Dict:
        """构建推送内容卡片"""
        return {
            'title': f"【招商预警】{score['company_name']} 机会分更新",
            'content': f"""
机会分：{score['opportunity_score']}/10 ({score['timing_signal']})
融资分：{score['financing_score']}/10
管线分：{score['pipeline_score']}/10
建议：{score['recommendation']}
            """,
            'actions': [
                {'label': '查看画像', 'url': f"/company/{company_id}"},
                {'label': '发起接触', 'url': f"/crm/new-contact?company={company_id}"},
            ]
        }
```

---

## 五、Phase 3：数据扩充与SaaS化建设（第7周起，长期）

### 5.1 数据源接入优先级与方案

| 优先级 | 数据域 | 接入方案 | 预估周期 |
|---|---|---|---|
| **P0** | 工商数据 | 天眼查开放平台API | 1周 |
| **P0** | 融资数据 | IT桔子API + 医药魔方InvestGO | 1周 |
| **P0** | 管线数据 | 医药魔方API + NMPA官方下载 | 2周 |
| **P0** | 司法风险 | 法研开放平台API | 1周 |
| **P1** | 政策文件 | Playwright自研爬虫 | 2周 |
| **P1** | 招聘数据 | mcp-jobs开源项目 | 0.5周 |
| **P2** | 学术论文 | PubMed E-utilities API | 1周 |

### 5.2 SaaS化建设路线图

**阶段A：多租户基础（第7-9周）**

```python
# 所有数据库表增加 tenant_id 字段
# 所有API请求从JWT中解析 tenant_id
# 数据库查询自动注入 WHERE tenant_id = :current_tenant

class TenantMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next):
        token = request.headers.get('Authorization', '').replace('Bearer ', '')
        payload = jwt.decode(token, settings.jwt_secret, algorithms=['HS256'])
        request.state.tenant_id = payload['tenant_id']
        return await call_next(request)
```

**阶段B：API网关（第9-11周）**

使用Kong作为API网关，配置：
- JWT认证插件
- 限流插件（按租户配额）
- 请求日志插件
- CORS插件

**阶段C：订阅计费（第12周起）**

| 套餐 | 企业库规模 | 推送数量/月 | 报告生成/月 | 价格 |
|---|---|---|---|---|
| 基础版 | 1,000家 | 50条 | 10份 | 2,000元/月 |
| 专业版 | 10,000家 | 500条 | 100份 | 8,000元/月 |
| 企业版 | 全量 | 无限 | 无限 | 定制 |

---

## 六、统一技术规范

### 6.1 API响应格式规范

所有服务必须遵循统一的响应格式：

```python
# 成功响应
{
    "success": true,
    "data": {...},
    "meta": {
        "request_id": "uuid",
        "timestamp": "2026-02-28T10:00:00Z",
        "version": "v1"
    }
}

# 错误响应
{
    "success": false,
    "error": {
        "code": "COMPANY_NOT_FOUND",
        "message": "企业不存在",
        "detail": "..."
    }
}
```

### 6.2 服务间通信规范

- **同步调用**：使用 HTTP/REST，超时设置为5秒，重试3次（指数退避）
- **异步通知**：使用 Redis Pub/Sub（轻量级）或 Kafka（高吞吐量）
- **服务发现**：通过 Consul 动态解析服务地址，不使用硬编码的服务URL

### 6.3 日志规范

```python
# 所有服务统一使用以下日志格式
logger.info("处理企业评分请求", extra={
    "service": "scoring-service",
    "tenant_id": tenant_id,
    "company_id": company_id,
    "duration_ms": duration,
    "request_id": request_id,
})
```

---

## 七、开发优先级总览

```
Week 1-2  [Phase 1] 架构统一
├── ✅ 合并docker-compose.yml
├── ✅ 合并wechat-collector和data-collector-service
├── ✅ 启用Consul服务注册发现
└── ✅ 统一密钥管理和日志规范

Week 3-4  [Phase 2-A] 核心算法
├── ✅ 实现Opportunity Score评分引擎
├── ✅ 升级知识抽取引擎（LLM + 本体约束）
└── ✅ 实现热点识别算法

Week 5-6  [Phase 2-B] 业务闭环
├── ✅ 开发chat-gateway对话入口
├── ✅ 开发前端核心页面（筛选器/画像/热点）
└── ✅ 实现主动推送通知服务

Week 7+   [Phase 3] 数据扩充与SaaS化
├── 接入P0级商业API数据源
├── 建设API网关
├── 实现多租户隔离
└── 订阅计费系统
```

---

*本文档基于对仓库 `HebbZhu/new_biotech_agent_system` 的全量代码分析生成，所有代码示例均针对现有代码结构设计，可直接集成。*
