# MMR 算法集成开发计划

**版本**: 1.0
**日期**: 2026-02-28
**作者**: Manus AI

---

## 1. 项目概述

### 1.1. 背景与目标

当前系统的检索增强生成（RAG）流程在处理高度同质化的生物医药信息时，存在返回结果内容单一、信息维度不足的问题。为了提升检索结果的多样性与信息丰富度，本项目旨在将“最大边际相关性”（Maximal Marginal Relevance, MMR）算法集成到现有的检索流程中。

**核心目标**：通过在检索的“精排”阶段引入 MMR 算法，在保证结果与查询高度相关的前提下，最大化结果的多样性，确保在有限的上下文窗口（Context Window）内为大语言模型（LLM）提供信息熵最高的内容，从而显著提升下游生成任务的质量。

### 1.2. 预期成果

1.  一个可独立调用和测试的 MMR 算法模块。
2.  改造后的 `storage-service`，其向量检索接口支持 MMR 精排，并能根据业务意图动态调整多样性参数。
3.  一份完整的测试报告，验证 MMR 算法在典型查询场景下的有效性。
4.  更新后的 API 文档。

---

## 2. 现状分析与架构定位

### 2.1. 现有 RAG 流程诊断

经过对 `new_biotech_agent_system` 代码库的分析，我们确定了当前 RAG 的核心实现路径：

1.  **向量化 (Vectorization)**: 由 `storage-service` 中的 `vectorizer.py` 负责，使用 OpenAI 的 `text-embedding-3-small` 模型将文本块转换为 1536 维向量。
2.  **向量存储与检索 (Storage & Retrieval)**: 由 `storage-service` 中的 `vector_store.py` 负责，使用 `pgvector` 扩展在 PostgreSQL 数据库中进行存储和相似度检索。其核心方法 `search_similar` 直接通过 SQL 的 `<=>` (cosine distance) 操作符查询，并按 `similarity` 降序返回 Top-K 结果。
3.  **检索接口 (API)**: `storage-service` 通过 `knowledge_routes.py` 中的 `/api/v1/knowledge/search/similar` 接口暴露向量检索能力。
4.  **调用关系**: 上层服务（如 `backend` 中的各类 Agent）目前对向量检索的调用较为分散，存在直接调用或使用自定义检索逻辑的情况。

**核心结论**: 当前检索流程是一个典型的“一步式”ANN（近似最近邻）检索，缺少“精排”（Re-ranking）环节。MMR 算法的最佳集成点，正是在 `vector_store.py` 的 `search_similar` 方法中，对数据库返回的初步结果进行二次排序。

### 2.2. 拟定的新架构

我们将引入“**粗筛 + 精排**”的两阶段检索架构：

![MMR Integration Architecture](https://i.imgur.com/example.png)  <!-- Placeholder for a real diagram -->

**数据流**：

1.  **粗筛 (Recall)**: `vector_store.py` 向 PostgreSQL 请求一个较大数量的候选集（例如，最终需要10条，则请求50条）。数据库利用 `pgvector` 的索引高效完成此步骤。
2.  **精排 (Re-rank)**: 在 `vector_store.py` 的 Python 代码中，MMR 算法对这50条候选结果进行迭代计算，选出最终的10条兼具相关性与多样性的结果。
3.  **返回**: 将精排后的结果通过 API 返回给调用方。

---

## 3. 详细实施计划

### 阶段一：核心算法与服务改造 (预计3天)

#### 任务 3.1: 实现 MMR 核心算法模块

1.  **创建文件**: 在 `storage-service/app/services/` 目录下创建新文件 `reranker.py`。
2.  **编写代码**: 在 `reranker.py` 中实现 MMR 算法。代码需要包含详细的注释，并进行类型标注。

    ```python
    # storage-service/app/services/reranker.py
    from typing import List, Dict, Callable
    import numpy as np

    def cosine_similarity(v1: List[float], v2: List[float]) -> float:
        """计算两个向量的余弦相似度"""
        vec1 = np.array(v1)
        vec2 = np.array(v2)
        return np.dot(vec1, vec2) / (np.linalg.norm(vec1) * np.linalg.norm(vec2))

    def mmr_rerank(
        query_embedding: List[float],
        candidate_docs: List[Dict],
        top_k: int = 10,
        lambda_param: float = 0.5,
        embedding_field: str = 'vector',
        sim_func: Callable = cosine_similarity
    ) -> List[Dict]:
        """对候选文档列表进行MMR重排序"""
        if not candidate_docs:
            return []

        selected_docs = []
        # 确保候选文档有与查询的初始相关性分数
        for doc in candidate_docs:
            if 'query_similarity' not in doc:
                 doc['query_similarity'] = sim_func(query_embedding, doc[embedding_field])

        # 1. 选出与查询最相关的文档作为起点
        best_initial_doc = max(candidate_docs, key=lambda doc: doc['query_similarity'])
        selected_docs.append(best_initial_doc)
        candidate_docs.remove(best_initial_doc)

        # 2. 迭代选择，直到满足 top_k
        while len(selected_docs) < top_k and candidate_docs:
            mmr_scores = {}
            for doc in candidate_docs:
                relevance_score = doc['query_similarity']
                redundancy_score = max([sim_func(doc[embedding_field], sel_doc[embedding_field]) for sel_doc in selected_docs])
                
                mmr_score = lambda_param * relevance_score - (1 - lambda_param) * redundancy_score
                mmr_scores[doc['id']] = (mmr_score, doc)

            if not mmr_scores:
                break

            # 选出 MMR 分数最高的文档
            best_id = max(mmr_scores, key=lambda k: mmr_scores[k][0])
            best_doc = mmr_scores[best_id][1]
            
            selected_docs.append(best_doc)
            # 从候选集中移除已选择的文档
            candidate_docs = [d for d in candidate_docs if d['id'] != best_doc['id']]

        return selected_docs
    ```

3.  **添加依赖**: 在 `storage-service/requirements.txt` 中添加 `numpy`。

#### 任务 3.2: 改造 `vector_store.py`

1.  **导入新模块**: 在 `vector_store.py` 顶部导入 `mmr_rerank`。
2.  **修改 `search_similar` 方法**: 重写该方法以集成 MMR。

    ```python
    # storage-service/app/services/vector_store.py

    # ... imports ...
    from app.services.reranker import mmr_rerank

    class VectorStore:
        # ... other methods ...

        async def search_similar(
            self, 
            query: str, 
            top_k: int = 10, 
            threshold: float = 0.5, # 相似度阈值，用于粗筛
            lambda_param: float = 0.5, # MMR多样性参数
            use_mmr: bool = True
        ) -> Dict[str, Any]:
            """语义搜索相似文本，支持MMR重排序"""
            try:
                logger.info(f"开始语义搜索，查询: {query[:50]}...")
                query_vector = await vectorizer.vectorize(query)
                if not query_vector: # ... 错误处理 ...

                # 1. 粗筛：获取比最终结果多5倍的候选集
                candidate_multiplier = 5
                candidate_k = top_k * candidate_multiplier

                async with get_db() as session:
                    search_sql = """SELECT id, content, metadata, vector, 1 - (vector <=> :query_vector) as similarity FROM vector_store WHERE 1 - (vector <=> :query_vector) > :threshold ORDER BY similarity DESC LIMIT :top_k"""
                    result = await session.execute(text(search_sql), {"query_vector": query_vector, "threshold": threshold, "top_k": candidate_k})
                    
                    candidate_docs = []
                    for row in result:
                        candidate_docs.append({
                            "id": row.id,
                            "content": row.content,
                            "metadata": row.metadata,
                            "vector": row.vector, # 必须获取向量用于MMR计算
                            "query_similarity": float(row.similarity)
                        })

                if not use_mmr or len(candidate_docs) <= top_k:
                    # 如果不使用MMR或候选集不足，直接返回粗筛结果
                    final_results = candidate_docs[:top_k]
                else:
                    # 2. 精排：使用MMR重排序
                    logger.info(f"对 {len(candidate_docs)} 个候选结果进行MMR重排序...")
                    final_results = mmr_rerank(
                        query_embedding=query_vector,
                        candidate_docs=candidate_docs,
                        top_k=top_k,
                        lambda_param=lambda_param
                    )

                # 清理结果中的向量信息，避免返回给前端
                for res in final_results:
                    del res['vector']

                # ... 构建并返回最终结果 ...
                return { "success": True, "data": { "results": final_results, ... } }

            except Exception as e:
                # ... 异常处理 ...
    ```

#### 任务 3.3: 更新 API 接口

1.  **修改 `knowledge_routes.py`**: 在 `/search/similar` 接口的定义中，加入 `lambda_param` 和 `use_mmr` 参数。

    ```python
    # storage-service/app/api/knowledge_routes.py

    @router.post("/search/similar", ...)
    async def search_similar_texts(
        query: str = Body(..., embed=True),
        top_k: int = Body(10, embed=True),
        threshold: float = Body(0.5, embed=True),
        lambda_param: float = Body(0.5, embed=True, ge=0.0, le=1.0),
        use_mmr: bool = Body(True, embed=True)
    ):
        results = await vector_store.search_similar(query, top_k, threshold, lambda_param, use_mmr)
        # ... 返回结果 ...
    ```

### 阶段二：测试与验证 (预计2天)

#### 任务 3.4: 编写单元测试

1.  **创建测试文件**: 在 `storage-service/tests/` 目录下创建 `test_reranker.py`。
2.  **编写测试用例**: 针对 `mmr_rerank` 函数编写多个测试用例，覆盖边界条件：
    *   `lambda_param = 1.0` (应等同于纯相似度排序)
    *   `lambda_param = 0.0` (应优先选择与已选结果最不相似的)
    *   候选集为空或数量小于 `top_k`。
    *   典型的 `lambda_param = 0.5` 场景。

#### 任务 3.5: 编写集成测试

1.  **修改现有测试**: 修改 `storage-service/tests/test_knowledge_engine.py` 中对 `/search/similar` 接口的测试。
2.  **增加测试场景**: 添加新的测试用例，调用接口时分别传入不同的 `lambda_param` 值，断言返回结果的数量和大致的多样性（例如，断言返回结果的来源不应过于单一）。

### 阶段三：部署与文档 (预计1天)

#### 任务 3.6: 更新 Docker 配置并部署

1.  **构建 Docker 镜像**: 由于 `requirements.txt` 发生变化，需要重新构建 `storage-service` 的 Docker 镜像。
    ```bash
    docker-compose build storage-service
    ```
2.  **重启服务**: 使用 Docker Compose 重启服务以应用变更。
    ```bash
    docker-compose up -d --no-deps storage-service
    ```

#### 任务 3.7: 更新 API 文档

1.  FastAPI 会自动根据代码更新 `/docs` 路径下的 Swagger UI 和 ReDoc 文档。开发人员需要访问该页面，确保新参数（`lambda_param`, `use_mmr`）已正确显示，并包含清晰的描述。

---

## 4. 时间线与资源

| 阶段 | 任务 | 负责人 | 预计工时 |
|---|---|---|---|
| **阶段一** | 3.1. 实现MMR核心算法 | 后端工程师A | 0.5 天 |
| | 3.2. 改造`vector_store.py` | 后端工程师A | 1.5 天 |
| | 3.3. 更新API接口 | 后端工程师A | 1 天 |
| **阶段二** | 3.4. 编写单元测试 | 后端工程师A/B | 1 天 |
| | 3.5. 编写集成测试 | 后端工程师A/B | 1 天 |
| **阶段三** | 3.6. 部署与验证 | DevOps / 后端工程师A | 0.5 天 |
| | 3.7. 更新API文档 | 后端工程师A | 0.5 天 |
| **总计** | | | **6 人日** |

---

## 5. 未来展望：意图驱动的动态 λ

本次集成完成后，下一步的关键优化是实现**意图驱动的动态 λ (lambda) 参数调整**。这需要与 `backend` 中的意图识别模块（`IntentRouter`，如果尚不存在则需新建）联动。

**建议流程**：

1.  上游服务（如 `chat-gateway`）接收到用户查询后，首先调用 `IntentRouter` 进行意图分类（如“事实查询”、“分析总结”等）。
2.  `IntentRouter` 根据分类返回一个推荐的 `lambda_param` 值。
3.  上游服务在调用 `storage-service` 的 `/search/similar` 接口时，传入这个动态获取的 `lambda_param` 值。

这将使 RAG 系统更加“智能”，能够根据用户的真实需求自适应地调整检索策略，是后续迭代的重要方向。
