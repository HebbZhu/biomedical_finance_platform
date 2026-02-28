# 生物医药智能估值平台 - 产品文档

**版本**: v2.1.0  
**最后更新**: 2026-02-24  
**文档状态**: 正式发布  
**项目状态**: 生产级部署就绪

---

## 📚 目录

1. [产品概述](#产品概述)
2. [核心功能](#核心功能)
3. [技术架构](#技术架构)
4. [数据模型](#数据模型)
5. [用户指南](#用户指南)
6. [API文档](#api文档)
7. [部署指南](#部署指南)
8. [运维手册](#运维手册)
9. [常见问题](#常见问题)
10. [附录](#附录)

---

## 产品概述

### 产品定位

生物医药智能估值平台（BioValuation Platform）是一款专为生物医药行业打造的一站式智能化研究和估值平台。该平台整合了四大核心能力：**财务估值、知识图谱、企业研究、智能体协作**，为投资机构、研究人员和企业提供从数据采集到智能分析的完整解决方案。

### 项目背景

本平台由四个独立项目融合而成：

- **生物医药金融估值平台**（biomedical_finance_platform）- 核心财务估值引擎
- **公众号文章获取成库** - 行业资讯自动化采集
- **企业分析Agent** - 企业信息智能分析
- **生物医药智能体系统**（biotech_agent_system）- 多智能体协作

### 目标用户

| 用户角色     | 核心需求                       | 使用场景                           |
| ------------ | ------------------------------ | ---------------------------------- |
| **投资机构** | 快速估值、风险评估、投资决策   | 生物医药项目投资尽调、投资组合管理 |
| **研究机构** | 数据采集、知识管理、研究分析   | 行业研究、技术跟踪、趋势分析       |
| **企业用户** | 战略规划、竞品分析、财务分析   | 企业战略制定、管线规划、融资准备   |
| **AI研究者** | 智能体开发、算法验证、模型优化 | 智能体系统研究、AI应用开发         |

### 核心价值

#### 1. 智能化财务估值

- 基于RNPV（风险调整净现值）模型的专业估值引擎
- Bass创新扩散模型预测市场渗透
- 多管线、多适应症的复杂场景支持
- 敏感性分析和情景模拟

#### 2. 知识图谱驱动

- 生物医药行业实体关系图谱
- 13种实体类型、20+种关系类型
- 实体解析、关系发现、路径推理
- 时序数据管理和版本追踪

#### 3. 自动化情报采集

- 微信公众号文章自动采集
- 文章内容智能处理和结构化
- 实体识别、关键词提取、自动分类
- 定时任务和手动触发双模式

#### 4. 多智能体协作

- 可扩展的智能体框架
- 任务调度和监控
- 智能体间通信和协作
- 进度跟踪和结果管理

#### 5. 生产级可靠性

- 完整的错误处理体系
- 请求日志和链路追踪
- API限流和防刷机制
- Redis缓存层优化
- 数据库自动备份策略
- CI/CD自动化流水线

---

## 核心功能

### 1. 财务估值模块

#### 1.1 估值向导

**功能描述**：引导用户完成生物医药项目估值的完整流程，从项目信息录入到结果导出。

**核心特性**：

- 5步骤表单向导（项目信息→管线配置→参数设置→计算→报告）
- 实时表单验证和参数推荐
- 多种估值场景模板
- 进度保存和恢复

**技术实现**：

- 前端：`client/src/components/ValuationWizard.tsx`
- 后端：`server/services/valuationService.ts`
- 核心算法：`client/src/lib/rnpvEngine.ts`

#### 1.2 RNPV估值引擎

**功能描述**：实现生物医药项目的风险调整净现值计算，支持复杂估值场景。

**核心计算公式**：

```
RNPV = Σ (Probability_t × CashFlow_t / (1 + r)^t)
```

**核心特性**：

- 多管线并行估值
- 临床阶段成功率动态调整
- 峰值销售预测（基于Bass模型）
- 敏感性分析（±10%、±20%、±30%）
- 情景分析（乐观/中性/悲观）

**支持的参数**：
| 参数类别 | 关键参数 | 说明 |
|---------|---------|------|
| 市场参数 | 市场规模、增长率、渗透率 | 市场环境假设 |
| 管线参数 | 临床阶段、适应症、患者数 | 项目基本信息 |
| 成功率 | 各阶段临床成功率、上市成功率 | 风险调整 |
| 财务参数 | COGS、营销费用、折现率 | 财务假设 |
| 时间参数 | 上市时间、专利期、销售峰值年 | 时间轴设置 |

#### 1.3 Bass曲线拟合

**功能描述**：使用Bass创新扩散模型预测药品的市场渗透曲线。

**Bass模型公式**：

```
F(t) = p + q × (N(t)/m)
S(t) = m × F(t) × (1 - F(t-1))
```

其中：

- p：创新系数（外部影响）
- q：模仿系数（内部影响）
- m：市场潜力（最大采用者数）
- F(t)：t时刻的采用率
- S(t)：t时刻的销售量

**核心特性**：

- 参数自动拟合（基于历史数据）
- 市场渗透曲线可视化
- 历史数据对比和回溯测试
- 自定义参数调整和敏感性分析

#### 1.4 估值报告生成

**功能描述**：生成专业、可定制的估值报告，支持多种导出格式。

**报告内容结构**：

1. **执行摘要**
   - 估值结果概览
   - 关键假设总结
   - 核心发现和建议

2. **项目详情**
   - 项目基本信息
   - 管线详情
   - 适应症分析

3. **估值分析**
   - RNPV计算详情
   - 各管线估值贡献
   - 现金流预测

4. **敏感性分析**
   - 关键参数敏感性
   - tornado图表
   - 风险因素评估

5. **情景分析**
   - 乐观情景
   - 中性情景
   - 悲观情景

**支持的导出格式**：

- PDF（可打印）
- Excel（数据可编辑）
- JSON（结构化数据）

---

### 2. 知识图谱模块

#### 2.1 图谱可视化

**功能描述**：交互式的知识图谱可视化界面，支持丰富的探索操作。

**核心特性**：

- 力导向布局（Force-Directed Graph）
- 节点类型颜色编码
- 关系类型标注和粗细表示
- 缩放、拖拽、节点详情面板
- 子图提取和路径发现
- 时间轴导航（时序图谱）

**技术实现**：

- 前端：React + D3.js / Recharts
- 后端：`server/routes/knowledge-graph.ts`
- 数据存储：PostgreSQL（关系数据）+ 可选图数据库

#### 2.2 实体管理

**支持的实体类型**：

| 实体类型                        | 核心属性                               | 来源                 |
| ------------------------------- | -------------------------------------- | -------------------- |
| **Company（企业）**             | 名称、成立时间、地点、简介、官网       | 人工录入、爬虫、API  |
| **Drug（药物）**                | 名称、分子结构、靶点、适应症、阶段     | 人工录入、公共数据库 |
| **ClinicalTrial（临床试验）**   | NCT号、阶段、适应症、主要终点、状态    | ClinicalTrials.gov   |
| **Transaction（交易）**         | 类型、金额、时间、交易方、条款         | 新闻、公告           |
| **Article（文章）**             | 标题、内容、来源、时间、作者           | 微信公众号、RSS      |
| **Document（文档）**            | 标题、类型、内容、页码                 | PDF、Word上传        |
| **KnowledgeItem（知识项）**     | 标题、内容、摘要、状态、标签           | 文档片段、人工创建   |
| **Agent（智能体）**             | 名称、类型、描述、配置、状态           | 系统注册             |
| **AgentTask（智能体任务）**     | 智能体ID、名称、类型、输入、输出、进度 | 任务创建             |
| **ValuationTask（估值任务）**   | 项目名称、参数、结果、状态             | 估值向导             |
| **CompanyAnalysis（企业分析）** | 企业ID、分析内容、状态、时间           | 企业分析Agent        |
| **ReferenceParam（参考参数）**  | 参数名、值、来源、置信度               | 参数库               |
| **User（用户）**                | 姓名、邮箱、角色、租户                 | 用户注册             |

#### 2.3 关系管理

**支持的关系类型**：

| 关系类型          | 源实体          | 目标实体      | 描述                 |
| ----------------- | --------------- | ------------- | -------------------- |
| **OWNS**          | Company         | Drug          | 企业拥有药物         |
| **DEVELOPS**      | Company         | Drug          | 企业研发药物         |
| **LICENSES_IN**   | Company         | Drug          | 企业引进药物         |
| **LICENSES_OUT**  | Company         | Drug          | 企业授权药物         |
| **INVESTS_IN**    | Company         | Company       | 企业投资企业         |
| **ACQUIRES**      | Company         | Company       | 企业并购企业         |
| **PARTNERS_WITH** | Company         | Company       | 企业合作企业         |
| **CONDUCTS**      | Company         | ClinicalTrial | 企业开展临床试验     |
| **FOR**           | Drug            | ClinicalTrial | 药物用于临床试验     |
| **TREATS**        | Drug            | Indication    | 药物治疗适应症       |
| **INVOLVES**      | ClinicalTrial   | Indication    | 临床试验涉及适应症   |
| **TARGETS**       | Transaction     | Drug          | 交易标的为药物       |
| **TARGETS**       | Transaction     | Company       | 交易标的为企业       |
| **MENTIONS**      | Article         | Entity        | 文章提及实体         |
| **REFERS_TO**     | Document        | KnowledgeItem | 文档引用知识项       |
| **SOURCE_OF**     | DocumentSnippet | KnowledgeItem | 文档片段是知识项来源 |
| **EXECUTES**      | Agent           | AgentTask     | 智能体执行任务       |
| **ANALYZES**      | Agent           | Company       | 智能体分析企业       |

#### 2.4 关系发现引擎

**功能描述**：自动从非结构化数据中发现实体间的关系。

**核心能力**：

- 基于规则的关系抽取
- NLP实体关系识别（使用LLM）
- 时序关系追踪
- 关系置信度评分
- 关系验证和人工审核

**技术实现**：`server/services/relation-discovery/relation-discovery-engine.ts`

---

### 3. 时序数据管理模块

#### 3.1 数据版本管理

**功能描述**：追踪所有数据的历史变化，支持数据回滚、历史对比、变更审计。

**核心特性**：

- 自动版本记录（每次修改创建新版本）
- 变更详情记录（修改前后对比）
- 版本时间线可视化
- 版本对比视图
- 数据回滚功能
- 变更审计日志

**数据模型**：

```typescript
// 时序版本记录
model TemporalVersion {
  id          String   @id @default(cuid())
  entityType  String   // 实体类型
  entityId    String   // 实体ID
  version     Int      // 版本号
  data        Json     // 数据快照
  changedBy   String?  // 修改者
  changedAt   DateTime @default(now())
  changeType  String   // create/update/delete
  description String?  // 变更描述
}

// 时序关系
model TemporalRelation {
  id          String   @id @default(cuid())
  versionId   String   // 关联的版本
  relationType String  // 关系类型
  fromId      String   // 源实体
  toId        String   // 目标实体
  validFrom   DateTime // 生效时间
  validTo     DateTime? // 失效时间
  status      String   // active/historical
}
```

#### 3.2 时序图谱

**功能描述**：构建时间维度的知识图谱，展示实体和关系随时间的变化。

**核心特性**：

- 时间轴导航（滑块、时间点选择）
- 时态查询（"2023年的恒瑞医药"）
- 变化动画（实体/关系的出现、消失、变更）
- 趋势分析（数据变化趋势可视化）
- 预测可视化（基于历史数据的预测）

---

### 4. 企业研究模块

#### 4.1 企业画像

**功能描述**：全方位展示生物医药企业的详细信息。

**画像内容**：
| 模块 | 内容 |
|------|------|
| **基本信息** | 企业名称、成立时间、注册地、官网、简介、LOGO |
| **管理团队** | 高管团队、核心技术人员、背景介绍 |
| **股东结构** | 主要股东、持股比例、融资历史 |
| **产品管线** | 在研药物、适应症、临床阶段、进度更新 |
| **财务数据** | 收入、利润、现金流、资产负债、估值历史 |
| **新闻动态** | 相关新闻、公告、媒体报道 |
| **交易记录** | 并购、授权、投资等交易 |
| **知识图谱** | 关联实体、关系网络 |

#### 4.2 企业分析

**功能描述**：多维度的企业深度分析。

**分析维度**：

1. **业务分析**
   - 产品线分析（适应症分布、技术平台）
   - 研发管线分析（阶段分布、进度跟踪）
   - 适应症分析（市场规模、竞争格局）

2. **财务分析**
   - 收入分析（增长率、构成）
   - 利润分析（毛利率、净利率）
   - 现金流分析（经营、投资、融资）
   - 估值分析（历史估值、可比公司）

3. **竞争分析**
   - 市场份额分析
   - 竞品对比矩阵
   - 竞争优势评估
   - SWOT分析

4. **风险分析**
   - 技术风险（研发成功率、技术壁垒）
   - 市场风险（竞争、政策）
   - 监管风险（审批、合规）
   - 财务风险（现金流、负债）

#### 4.3 Excel分析工具

**功能描述**：支持Excel文件的导入和导出，便于与现有分析流程集成。

**核心特性**：

- Excel模板下载（预定义格式）
- 批量数据导入（企业、管线、财务数据）
- 分析结果导出（Excel格式）
- 数据格式校验和错误提示
- 数据映射和转换

---

### 5. 文章管理模块

#### 5.1 公众号文章采集

**功能描述**：自动采集指定微信公众号的文章。

**采集配置**：

- 公众号列表管理（添加、编辑、删除）
- 采集频率设置（小时/天/周/月）
- 关键词过滤（包含/排除关键词）
- 分类规则配置（自动分类）
- 去重策略（URL/标题/内容哈希）

**技术实现**：

- 微服务：`microservices/wechat-crawler/main.py`
- 后端路由：`server/routes/wechat-source.ts`
- 特点：健康检查、任务管理、异步执行

#### 5.2 文章处理

**功能描述**：对采集的文章进行自动化处理。

**处理流程**：

1. **内容提取**
   - 提取文章正文
   - 提取图片（保存到本地/云存储）
   - 提取摘要（LLM生成）

2. **内容清理**
   - 去除广告
   - 去除无关链接
   - 去除无效内容
   - 格式标准化

3. **关键词提取**
   - 生物医药相关关键词
   - TF-IDF + LLM混合方法
   - 关键词权重计算

4. **实体识别**
   - 识别企业、药物、临床试验等实体
   - 链接到知识图谱
   - 实体消歧

5. **自动分类**
   - 基于内容的分类
   - 预定义分类体系
   - 分类置信度

6. **标签生成**
   - 主题标签
   - 实体标签
   - 情感标签
   - 自定义标签

#### 5.3 文章库

**功能描述**：结构化的文章管理和检索。

**库功能**：

- 全文搜索（Elasticsearch/PostgreSQL全文索引）
- 多维度筛选（分类、标签、时间、来源、作者）
- 文章详情页（格式化展示、相关推荐）
- 相关文章推荐（基于内容相似度）
- 文章分享（生成分享链接）
- 收藏夹（个人收藏、分类管理）
- 阅读历史（自动记录、时间线）

---

### 6. 知识管理模块

#### 6.1 文档管理

**功能描述**：管理PDF、Word等格式的文档。

**文档功能**：

- PDF/Word上传（支持拖拽）
- 文档元数据管理（标题、作者、分类、标签）
- 在线预览（PDF.js）
- 文档下载
- 版本管理（文档版本历史）
- 权限控制（查看/编辑/删除权限）

#### 6.2 文档片段提取

**功能描述**：从文档中提取关键片段作为知识管理的基础单元。

**提取方式**：

- **AI自动提取**：使用LLM提取关键内容
  - 分页批量提取
  - 按主题提取
  - 置信度评分
- **手动标注**：用户手动选择片段
  - 文本选择
  - 矩形框选择（PDF）
  - 添加注释
- **关键词搜索**：基于关键词定位片段
  - 关键词高亮
  - 上下文展示
  - 批量提取

**片段属性**：

- 内容文本
- 页码范围
- 提取方式（AI/手动/搜索）
- 提取模型（如使用）
- 置信度
- 审核状态（待审核/已通过/已拒绝）
- 关联知识项

#### 6.3 知识项管理

**功能描述**：管理结构化的知识项，支持全生命周期管理。

**知识项状态流**：

```
候选 (Candidate) → 确认 (Confirmed) → 发布 (Published)
         ↓              ↓
       拒绝          撤销
```

**知识项属性**：

- 标题
- 内容（支持Markdown）
- 摘要
- 状态（candidate/confirmed/published/rejected）
- 标签
- 来源文档
- 来源片段
- 贡献者
- 审核记录（审核人、审核时间、审核意见）
- 版本历史

#### 6.4 知识助手

**功能描述**：基于知识库的智能对话助手。

**助手功能**：

- 自然语言理解（LLM）
- 知识库检索（向量检索 + 关键词检索）
- 多轮对话（上下文记忆）
- 来源引用（显示答案来源）
- 知识卡片展示（结构化展示）
- 追问建议（智能推荐后续问题）

---

### 7. 智能体模块

#### 7.1 智能体管理

**功能描述**：管理多个AI智能体。

**智能体类型**：

| 智能体类型         | 功能描述               | 输入               | 输出         |
| ------------------ | ---------------------- | ------------------ | ------------ |
| **企业分析智能体** | 自动收集和分析企业信息 | 企业名称、分析范围 | 企业分析报告 |
| **文献研究智能体** | 检索和整理科研文献     | 研究主题、时间范围 | 文献综述     |
| **市场情报智能体** | 监测市场动态           | 关键词、来源       | 情报摘要     |
| **估值辅助智能体** | 辅助财务估值计算       | 项目信息、参数     | 估值建议     |
| **知识抽取智能体** | 从文档中抽取知识       | 文档、抽取规则     | 知识项       |

**智能体属性**：

- 名称
- 类型
- 描述
- 配置参数（JSON）
- 状态（active/inactive/error）
- 版本
- 创建时间
- 最后运行时间

#### 7.2 任务调度

**功能描述**：智能体任务的全流程管理。

**任务状态流**：

```
待处理 (Pending) → 运行中 (Running) → 已完成 (Completed)
         ↓                  ↓
      已取消            失败 (Failed)
```

**任务属性**：

- 智能体ID
- 任务名称
- 任务类型
- 输入数据（JSON）
- 优先级（low/normal/high/urgent）
- 状态
- 进度（0-100%）
- 结果数据（JSON）
- 错误信息
- 创建时间
- 开始时间
- 完成时间
- 执行日志

#### 7.3 任务监控

**功能描述**：实时监控智能体任务的执行状态。

**监控功能**：

- 任务列表（按状态/时间/优先级筛选）
- 任务详情（输入、输出、日志）
- 执行日志（实时流式输出）
- 性能图表（执行时间、成功率）
- 异常告警（任务失败、超时）
- 历史记录（任务历史统计）

**技术实现**：

- 微服务：`microservices/biotech-agent/main.py`
- 后端：`server/routes/agents.ts`

---

### 8. 用户反馈模块

#### 8.1 反馈收集

**功能描述**：收集用户对平台功能、内容、算法等的反馈。

**反馈类型**：

- 功能反馈（功能建议、使用问题）
- 内容反馈（内容错误、内容缺失）
- 算法反馈（估值结果、推荐结果）
- Bug报告（系统错误、崩溃）
- 改进建议（新功能、优化）

**反馈属性**：

- 反馈类型
- 反馈内容
- 关联实体（如企业、药物、文章）
- 严重程度（low/medium/high/critical）
- 状态（open/in_progress/resolved/closed）
- 提交用户
- 提交时间
- 处理人
- 处理时间
- 处理备注

#### 8.2 反馈分析

**功能描述**：对收集的反馈进行分析。

**分析功能**：

- 反馈分类（自动分类）
- 趋势分析（反馈数量变化趋势）
- 优先级排序（基于严重程度和数量）
- 问题根因分析（聚类分析）
- 改进建议生成（LLM辅助）

#### 8.3 模型优化建议

**功能描述**：基于用户反馈，自动生成模型和算法的优化建议。

**优化内容**：

- 参数调整建议（估值参数、推荐参数）
- 算法改进方向（新算法、算法优化）
- 训练数据补充（需要补充的数据类型）
- 评估指标优化（新的评估指标）

---

### 9. A/B测试模块

#### 9.1 实验管理

**功能描述**：管理A/B测试实验。

**实验类型**：

- UI交互实验（按钮位置、文案、颜色）
- 算法效果实验（推荐算法、搜索算法）
- 内容展示实验（文章排序、推荐内容）
- 推荐策略实验（不同推荐策略对比）

**实验配置**：

- 实验名称
- 实验类型
- 目标指标（点击率、转化率、满意度）
- 实验分组（A组/B组/多组）
- 流量分配（各组流量比例）
- 持续时间
- 开始时间
- 结束时间

#### 9.2 实验分析

**功能描述**：分析A/B测试结果。

**分析内容**：

- 指标对比（各组指标对比）
- 统计显著性（p值、置信区间）
- 效果评估（提升百分比、绝对提升）
- 置信区间
- 决策建议（是否采用、采用哪个）

---

## 技术架构

### 总体架构图

```
┌─────────────────────────────────────────────────────────────────┐
│                         用户层                                   │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐       │
│  │   Web浏览器   │  │  移动端App    │  │  第三方集成   │       │
│  └──────────────┘  └──────────────┘  └──────────────┘       │
└──────────────────────┬──────────────────────────────────────────┘
                       │
                       ▼
┌─────────────────────────────────────────────────────────────────┐
│                      Nginx反向代理层                             │
│  - SSL终止                                                      │
│  - 负载均衡                                                      │
│  - 静态文件服务                                                  │
│  - Gzip压缩                                                     │
│  - 安全头配置                                                    │
└──────────────────────┬──────────────────────────────────────────┘
                       │
         ┌─────────────┼─────────────┐
         │             │             │
         ▼             ▼             ▼
┌──────────────┐ ┌──────────┐ ┌──────────┐
│  主后端服务   │ │  Redis   │ │PostgreSQL│
│  (Node.js)   │ │  (缓存)   │ │ (数据库)  │
│  :3000       │ │  :6379    │ │  :5432    │
└──────┬───────┘ └──────────┘ └──────────┘
       │
       ├─────────────────────────────────┐
       │                                 │
       ▼                                 ▼
┌──────────────────┐         ┌──────────────────┐
│ WeChat Crawler   │         │ Company Analysis │
│    (Python)      │         │     (Python)     │
│     :8001        │         │      :8002        │
└──────────────────┘         └──────────────────┘
                                         │
                                         ▼
                              ┌──────────────────┐
                              │  Biotech Agent   │
                              │    (Python)      │
                              │      :8003        │
                              └──────────────────┘
```

### 技术栈详情

#### 前端技术栈

| 技术            | 版本     | 用途               |
| --------------- | -------- | ------------------ |
| React           | 19.2.1   | 前端框架           |
| TypeScript      | 5.6.3    | 类型安全           |
| Vite            | 7.1.9    | 构建工具           |
| Tailwind CSS    | 4.1.14   | 样式框架           |
| Radix UI        | -        | UI组件库（无样式） |
| React Query     | 5.90.20  | 数据获取和缓存     |
| React Hook Form | 7.64.0   | 表单处理           |
| Wouter          | 3.3.5    | 路由               |
| Recharts        | 2.15.2   | 图表可视化         |
| Axios           | 1.12.0   | HTTP客户端         |
| Framer Motion   | 12.23.22 | 动画               |
| jsPDF           | 4.0.0    | PDF生成            |
| html2canvas     | 1.4.1    | 截图               |
| Zod             | 4.1.12   | 数据验证           |
| Lucide React    | 0.453.0  | 图标库             |

#### 后端技术栈

| 技术         | 版本   | 用途       |
| ------------ | ------ | ---------- |
| Node.js      | 18+    | 运行时     |
| Express      | 4.21.2 | Web框架    |
| TypeScript   | 5.6.3  | 类型安全   |
| Prisma       | 5.16.2 | ORM        |
| PostgreSQL   | 15/16  | 关系数据库 |
| Redis        | 7      | 缓存       |
| Socket.IO    | 4.8.3  | WebSocket  |
| Multer       | 2.0.2  | 文件上传   |
| Zod          | 4.1.12 | 数据验证   |
| Winston/Pino | -      | 日志       |

#### 微服务技术栈

| 技术     | 版本  | 用途       |
| -------- | ----- | ---------- |
| Python   | 3.11+ | 编程语言   |
| FastAPI  | -     | Web框架    |
| Requests | -     | HTTP客户端 |
| Uvicorn  | -     | ASGI服务器 |

#### 部署和运维技术栈

| 技术           | 版本   | 用途     |
| -------------- | ------ | -------- |
| Docker         | -      | 容器化   |
| Docker Compose | -      | 容器编排 |
| Nginx          | -      | 反向代理 |
| GitHub Actions | -      | CI/CD    |
| Vitest         | 2.1.4  | 单元测试 |
| Playwright     | 1.58.2 | E2E测试  |
| Supertest      | 7.2.2  | API测试  |

### 核心架构组件

#### 1. 前端架构

```
client/src/
├── components/              # 组件
│   ├── ui/                 # UI基础组件
│   ├── valuation/          # 估值相关组件
│   ├── analysis/           # 分析相关组件
│   ├── common/             # 通用组件
│   └── layout/             # 布局组件
├── pages/                  # 页面
├── hooks/                  # 自定义Hooks
├── lib/                    # 工具库
│   ├── api.ts              # API客户端
│   ├── rnpvEngine.ts       # 估值引擎
│   ├── pdfExporter.ts      # PDF导出
│   └── validation.ts       # 验证
├── contexts/               # React Context
│   ├── ThemeContext.tsx    # 主题
│   ├── CurrencyContext.tsx # 货币
│   └── LanguageContext.tsx # 语言
└── App.tsx                 # 应用入口
```

#### 2. 后端架构

```
server/
├── index.ts                 # 入口文件
├── config.ts               # 配置
├── auth.ts                 # 认证
├── routes.ts               # 路由聚合
├── routes/                 # 路由模块
│   ├── drugs.ts
│   ├── companies.ts
│   ├── articles.ts
│   ├── agents.ts
│   ├── knowledge-graph.ts
│   ├── temporal-graph.ts
│   ├── user-feedback.ts
│   ├── ab-testing.ts
│   └── ...
├── services/               # 业务服务
│   ├── valuationService.ts
│   ├── analysisOrchestrator.ts
│   ├── knowledgeAssistant.ts
│   ├── relation-discovery/
│   ├── entity-resolution/
│   ├── temporal-graph/
│   ├── user-feedback/
│   └── ...
├── middleware/             # 中间件
│   ├── error-handler.ts    # 错误处理
│   ├── request-logger.ts   # 请求日志
│   ├── validation.ts       # 验证
│   └── rate-limit.ts       # 限流
├── errors/                 # 错误处理
│   └── index.ts
├── validation/             # 验证Schema
│   ├── index.ts
│   └── schemas.ts
├── db/                     # 数据库
│   ├── prisma.ts
│   └── redis.ts
├── utils/                  # 工具函数
│   ├── cache.ts
│   ├── response.ts
│   ├── pagination.ts
│   └── date.ts
├── observability/          # 可观察性
│   ├── logger.ts
│   └── metrics.ts
├── mq/                     # 消息队列（可选）
│   ├── index.ts
│   └── rabbitmq.ts
├── websocket/              # WebSocket
│   └── index.ts
├── jobs/                   # 定时任务
│   ├── valuationQueue.ts
│   └── analysisQueue.ts
├── providers/              # 第三方服务集成
│   ├── modelProviders.ts
│   ├── sourceProviders.ts
│   └── aminerClient.ts
├── clients/                # 微服务客户端
│   └── microservice-client.ts
└── test/                   # 测试
    ├── setup.ts
    └── api-integration.test.ts
```

#### 3. 微服务架构

```
microservices/
├── wechat-crawler/         # 微信爬虫微服务
│   ├── main.py
│   └── requirements.txt
├── company-analysis/       # 企业分析微服务
│   ├── main.py
│   └── requirements.txt
└── biotech-agent/          # 生物医药智能体微服务
    ├── main.py
    └── requirements.txt
```

### 安全架构

#### 认证与授权

- **API密钥认证**：支持API密钥访问
- **多租户隔离**：数据按租户隔离
- **角色权限控制**：基于角色的访问控制（RBAC）
- **请求签名**：敏感操作请求签名

#### 数据安全

- **输入验证**：前后端双重验证（Zod）
- **SQL注入防护**：Prisma参数化查询
- **XSS防护**：输出编码
- **敏感数据加密**：密码哈希存储（bcrypt）
- **文件上传限制**：大小限制、类型验证

#### 运维安全

- **访问日志**：完整的请求日志（含requestId）
- **异常监控**：异常行为检测
- **API限流**：基于Redis的三重限流（IP/用户/全局）
- **定期备份**：数据库自动备份（每日）
- **安全头**：Nginx配置安全响应头

---

## 数据模型

### 核心数据表

#### 1. 用户与权限

```prisma
model Tenant {
  id          String   @id @default(cuid())
  name        String
  slug        String   @unique
  description String?
  settings    Json?
  users       User[]
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt
}

model User {
  id          String    @id @default(cuid())
  tenantId    String
  tenant      Tenant    @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  email       String    @unique
  name        String?
  role        String    @default("user") // admin/editor/user/viewer
  password    String?   // 哈希后的密码
  apiKeys     ApiKey[]
  createdAt   DateTime  @default(now())
  updatedAt   DateTime  @updatedAt
}

model ApiKey {
  id          String    @id @default(cuid())
  userId      String
  user        User      @relation(fields: [userId], references: [id], onDelete: Cascade)
  name        String
  key         String    @unique
  permissions Json?
  lastUsedAt  DateTime?
  expiresAt   DateTime?
  createdAt   DateTime  @default(now())
  revokedAt   DateTime?
}
```

#### 2. 知识管理

```prisma
model Document {
  id          String              @id @default(cuid())
  tenantId    String
  title       String
  fileName    String
  fileType    String              // pdf/word/other
  fileSize    Int
  fileUrl     String?
  metadata    Json?
  snippets    DocumentSnippet[]
  knowledgeItems KnowledgeItem[]
  uploadedBy  String
  uploadedAt  DateTime            @default(now())
}

model DocumentSnippet {
  id               String         @id @default(cuid())
  documentId       String
  document         Document       @relation(fields: [documentId], references: [id], onDelete: Cascade)
  content          String
  pageStart        Int?
  pageEnd          Int?
  extractionMethod String         // ai/manual/search
  extractionModel  String?
  confidence       Float?
  reviewedAt       DateTime?
  reviewedBy       String?
  reviewStatus     String         @default("pending") // pending/approved/rejected
  knowledgeItem    KnowledgeItem?
  createdAt        DateTime       @default(now())
}

model KnowledgeItem {
  id                  String                 @id @default(cuid())
  tenantId            String
  title               String
  content             String
  summary             String?
  status              String                 @default("candidate") // candidate/confirmed/published/rejected
  tags                String[]
  sourceDocumentId    String?
  sourceDocument      Document?              @relation(fields: [sourceDocumentId], references: [id])
  sourceSnippetId     String?
  sourceSnippet       DocumentSnippet?       @relation(fields: [sourceSnippetId], references: [id])
  contributorId       String
  reviewLogs          KnowledgeItemReviewLog[]
  createdAt           DateTime               @default(now())
  updatedAt           DateTime               @updatedAt
}

model KnowledgeItemReviewLog {
  id              String        @id @default(cuid())
  knowledgeItemId String
  knowledgeItem   KnowledgeItem @relation(fields: [knowledgeItemId], references: [id], onDelete: Cascade)
  reviewerId      String
  oldStatus       String
  newStatus       String
  comment         String?
  createdAt       DateTime      @default(now())
}

model KnowledgeChatSession {
  id        String                  @id @default(cuid())
  tenantId  String
  userId    String
  title     String?
  messages  KnowledgeChatMessage[]
  createdAt DateTime                @default(now())
  updatedAt DateTime                @updatedAt
}

model KnowledgeChatMessage {
  id        String               @id @default(cuid())
  sessionId String
  session   KnowledgeChatSession @relation(fields: [sessionId], references: [id], onDelete: Cascade)
  role      String               // user/assistant
  content   String
  sources   Json?                // 引用的来源
  createdAt DateTime             @default(now())
}
```

#### 3. 企业研究

```prisma
model Company {
  id                  String              @id @default(cuid())
  tenantId            String
  name                String
  nameEn              String?
  aliases             String[]
  foundedAt           DateTime?
  location            String?
  website             String?
  description         String?
  logoUrl             String?
  metadata            Json?
  drugs               Drug[]
  clinicalTrials      ClinicalTrial[]
  transactions        Transaction[]
  articles            Article[]
  analyses            CompanyAnalysis[]
  knowledgeGraphNodes KnowledgeGraphNode[]
  createdAt           DateTime            @default(now())
  updatedAt           DateTime            @updatedAt
}

model CompanyAnalysis {
  id           String   @id @default(cuid())
  companyId    String
  company      Company  @relation(fields: [companyId], references: [id], onDelete: Cascade)
  tenantId     String
  analystId    String
  status       String   @default("pending") // pending/running/completed/failed
  oneLineSummary String?
  businessInfo Json?    // 业务分析
  financialInfo Json?   // 财务分析
  competitiveInfo Json? // 竞争分析
  riskInfo      Json?   // 风险分析
  fullReport    Json?
  startedAt     DateTime?
  completedAt   DateTime?
  createdAt     DateTime @default(now())
}
```

#### 4. 文章管理

```prisma
model Article {
  id                  String              @id @default(cuid())
  tenantId            String
  title               String
  content             String
  summary             String?
  source              String               // 来源：wechat/rss/other
  sourceUrl           String?
  author              String?
  publishedAt         DateTime?
  categoryId          String?
  category            Category?           @relation(fields: [categoryId], references: [id])
  tags                ArticleTag[]
  mentionedCompanies  Company[]
  mentionedDrugs      Drug[]
  mentionedTrials     ClinicalTrial[]
  knowledgeGraphNodes KnowledgeGraphNode[]
  scrapedAt           DateTime            @default(now())
  createdAt           DateTime            @default(now())
}

model Category {
  id       String    @id @default(cuid())
  tenantId String
  name     String
  slug     String
  articles Article[]
  createdAt DateTime @default(now())
}

model Tag {
  id           String       @id @default(cuid())
  tenantId     String
  name         String
  slug         String
  articleTags  ArticleTag[]
  createdAt    DateTime     @default(now())
}

model ArticleTag {
  id        String   @id @default(cuid())
  articleId String
  article   Article  @relation(fields: [articleId], references: [id], onDelete: Cascade)
  tagId     String
  tag       Tag      @relation(fields: [tagId], references: [id], onDelete: Cascade)
  createdAt DateTime @default(now())
  @@unique([articleId, tagId])
}
```

#### 5. 药物与管线

```prisma
model Drug {
  id                  String              @id @default(cuid())
  tenantId            String
  name                String
  nameEn              String?
  aliases             String[]
  molecule            String?
  target              String?
  modality            String? // small_molecule/antibody/other
  companyId           String?
  company             Company?            @relation(fields: [companyId], references: [id])
  indications         String[]
  clinicalTrials      ClinicalTrial[]
  licenses            DrugLicense[]
  transactions        Transaction[]
  articles            Article[]
  knowledgeGraphNodes KnowledgeGraphNode[]
  createdAt           DateTime            @default(now())
  updatedAt           DateTime            @updatedAt
}

model DrugLicense {
  id            String   @id @default(cuid())
  drugId        String
  drug          Drug     @relation(fields: [drugId], references: [id], onDelete: Cascade)
  licensorId    String?
  licensor      Company? @relation("Licensor", fields: [licensorId], references: [id])
  licenseeId    String?
  licensee      Company? @relation("Licensee", fields: [licenseeId], references: [id])
  licenseType   String   // in/out
  territory     String?
  indications   String[]
  dealAmount    Float?
  dealStructure Json?
  announcedAt   DateTime?
  effectiveAt   DateTime?
  createdAt     DateTime @default(now())
}

model ClinicalTrial {
  id                  String              @id @default(cuid())
  tenantId            String
  nctId               String?             // ClinicalTrials.gov ID
  title               String
  phase               String              // I/II/III/IV
  status              String
  indications         String[]
  primaryEndpoint     String?
  secondaryEndpoints  String[]
  sponsorId           String?
  sponsor             Company?            @relation(fields: [sponsorId], references: [id])
  drugId              String?
  drug                Drug?               @relation(fields: [drugId], references: [id])
  startDate           DateTime?
  completionDate      DateTime?
  resultsDate         DateTime?
  results             Json?
  knowledgeGraphNodes KnowledgeGraphNode[]
  createdAt           DateTime            @default(now())
  updatedAt           DateTime            @updatedAt
}

model Transaction {
  id                  String              @id @default(cuid())
  tenantId            String
  type                String              // acquisition/license/investment/other
  title               String
  amount              Float?
  currency            String              @default("USD")
  buyerId             String?
  buyer               Company?            @relation("Buyer", fields: [buyerId], references: [id])
  sellerId            String?
  seller              Company?            @relation("Seller", fields: [sellerId], references: [id])
  targetCompanyId     String?
  targetCompany       Company?            @relation("TargetCompany", fields: [targetCompanyId], references: [id])
  targetDrugId        String?
  targetDrug          Drug?               @relation("TargetDrug", fields: [targetDrugId], references: [id])
  terms               Json?
  announcedAt         DateTime?
  closedAt            DateTime?
  knowledgeGraphNodes KnowledgeGraphNode[]
  createdAt           DateTime            @default(now())
}
```

#### 6. 智能体

```prisma
model Agent {
  id          String      @id @default(cuid())
  tenantId    String
  name        String
  type        String      // company_analysis/literature_research/market_intelligence/valuation_assistant/knowledge_extraction
  description String?
  config      Json?
  status      String      @default("inactive") // active/inactive/error
  version     String      @default("1.0.0")
  tasks       AgentTask[]
  createdAt   DateTime    @default(now())
  updatedAt   DateTime    @updatedAt
  lastRunAt   DateTime?
}

model AgentTask {
  id          String   @id @default(cuid())
  agentId     String
  agent       Agent    @relation(fields: [agentId], references: [id], onDelete: Cascade)
  tenantId    String
  name        String
  type        String
  inputData   Json?
  priority    String   @default("normal") // low/normal/high/urgent
  status      String   @default("pending") // pending/running/completed/failed/cancelled
  progress    Int      @default(0)
  resultData  Json?
  error       String?
  logs        String?
  createdBy   String
  createdAt   DateTime @default(now())
  startedAt   DateTime?
  completedAt DateTime?
}
```

#### 7. 财务估值

```prisma
model ValuationTask {
  id             String   @id @default(cuid())
  tenantId       String
  companyName    String
  region         String
  pipeline       Json     // 管线配置
  parameters     Json     // 估值参数
  status         String   @default("pending") // pending/running/completed/failed
  result         Json?    // 估值结果
  sensitivity    Json?    // 敏感性分析
  scenarios      Json?    // 情景分析
  reportUrl      String?
  createdBy      String
  createdAt      DateTime @default(now())
  startedAt      DateTime?
  completedAt    DateTime?
}

model AnalysisTask {
  id          String   @id @default(cuid())
  tenantId    String
  type        String
  inputData   Json?
  status      String   @default("pending")
  result      Json?
  createdBy   String
  createdAt   DateTime @default(now())
}

model ReferenceParam {
  id          String   @id @default(cuid())
  tenantId    String
  name        String
  value       Float?
  valueRange  Json?
  category    String
  source      String?
  confidence  Float?
  description String?
  tags        String[]
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt
  reviewLogs  ReferenceParamReviewLog[]
}

model ReferenceParamReviewLog {
  id               String         @id @default(cuid())
  referenceParamId String
  referenceParam   ReferenceParam @relation(fields: [referenceParamId], references: [id], onDelete: Cascade)
  reviewerId       String
  oldValue         Float?
  newValue         Float?
  comment          String?
  createdAt        DateTime       @default(now())
}
```

#### 8. 时序数据

```prisma
model TemporalVersion {
  id          String   @id @default(cuid())
  tenantId    String
  entityType  String
  entityId    String
  version     Int
  data        Json
  changedBy   String?
  changedAt   DateTime @default(now())
  changeType  String   // create/update/delete
  description String?
  relations   TemporalRelation[]
}

model TemporalRelation {
  id          String         @id @default(cuid())
  versionId   String
  version     TemporalVersion @relation(fields: [versionId], references: [id], onDelete: Cascade)
  relationType String
  fromId      String
  toId        String
  validFrom   DateTime
  validTo     DateTime?
  status      String   // active/historical
  createdAt   DateTime @default(now())
}
```

#### 9. 知识图谱

```prisma
model KnowledgeGraphNode {
  id          String               @id @default(cuid())
  tenantId    String
  entityType  String
  entityId    String
  properties  Json?
  createdAt   DateTime             @default(now())
  updatedAt   DateTime             @updatedAt
  edgesFrom   KnowledgeGraphEdge[] @relation("FromNode")
  edgesTo     KnowledgeGraphEdge[] @relation("ToNode")
}

model KnowledgeGraphEdge {
  id          String               @id @default(cuid())
  tenantId    String
  fromId      String
  fromNode    KnowledgeGraphNode   @relation("FromNode", fields: [fromId], references: [id])
  toId        String
  toNode      KnowledgeGraphNode   @relation("ToNode", fields: [toId], references: [id])
  relationType String
  properties  Json?
  confidence  Float?
  source      String?
  createdAt   DateTime             @default(now())
  updatedAt   DateTime             @updatedAt
}
```

#### 10. 用户反馈

```prisma
model Feedback {
  id          String   @id @default(cuid())
  tenantId    String
  type        String   // feature/content/algorithm/bug/improvement
  content     String
  entityType  String?
  entityId    String?
  severity    String   @default("medium") // low/medium/high/critical
  status      String   @default("open") // open/in_progress/resolved/closed
  submittedBy String?
  handlerId   String?
  handledAt   DateTime?
  handlingNote String?
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt
}

model FeedbackAnalysis {
  id          String   @id @default(cuid())
  feedbackId  String
  feedback    Feedback @relation(fields: [feedbackId], references: [id], onDelete: Cascade)
  category    String?
  priority    Int?
  rootCause   String?
  suggestions Json?
  analyzedAt  DateTime @default(now())
}

model ModelOptimizationSuggestion {
  id          String   @id @default(cuid())
  tenantId    String
  type        String   // parameter/algorithm/data/metric
  suggestion  String
  details     Json?
  status      String   @default("pending") // pending/implemented/rejected
  createdAt   DateTime @default(now())
}
```

#### 11. A/B测试

```prisma
model ABTest {
  id          String   @id @default(cuid())
  tenantId    String
  name        String
  type        String   // ui/algorithm/content/recommendation
  description String?
  targetMetric String
  groups      Json     // 实验分组配置
  trafficAllocation Json // 流量分配
  status      String   @default("draft") // draft/running/completed
  startDate   DateTime?
  endDate     DateTime?
  results     Json?
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt
}

model ABTestEvent {
  id        String   @id @default(cuid())
  testId    String
  test      ABTest   @relation(fields: [testId], references: [id], onDelete: Cascade)
  userId    String?
  groupId   String
  eventType String
  properties Json?
  timestamp DateTime @default(now())
}
```

#### 12. 分析事件

```prisma
model AnalyticsEvent {
  id          String   @id @default(cuid())
  tenantId    String
  userId      String?
  eventType   String
  properties  Json?
  timestamp   DateTime @default(now())
  sessionId   String?
  pageUrl     String?
  referrerUrl String?
  userAgent   String?
  ipAddress   String?
}
```

---

## 用户指南

### 快速开始

#### 1. 环境要求

**客户端要求**：

- **操作系统**: Windows 10+/macOS 10.15+/Linux
- **浏览器**: Chrome 90+/Firefox 88+/Safari 14+/Edge 90+
- **网络**: 稳定的互联网连接

**服务器要求**（自部署）：

- **CPU**: 4核以上
- **内存**: 16GB以上
- **磁盘**: 100GB以上SSD
- **操作系统**: Ubuntu 20.04+/CentOS 8+/Windows Server 2019+

#### 2. 账户设置

1. **访问平台**
   - 打开浏览器，访问平台地址
   - 如：https://your-domain.com

2. **登录系统**
   - 使用API密钥登录
   - 或使用邮箱密码登录（如已配置）

3. **完善个人信息**
   - 进入"设置"页面
   - 填写个人信息
   - 配置工作区偏好（主题、货币、语言）

4. **获取API密钥**（用于API访问）
   - 进入"设置" → "API密钥"
   - 点击"创建API密钥"
   - 填写密钥名称和权限
   - 保存生成的密钥（仅显示一次）

#### 3. 首次估值

1. **进入估值向导**
   - 点击导航栏"新建估值"
   - 或点击首页"开始估值"按钮

2. **填写项目信息**
   - 输入项目名称
   - 选择目标地区
   - 上传项目简介（可选）
   - 点击"下一步"

3. **配置管线**
   - 点击"添加管线"
   - 填写药物名称、适应症
   - 选择临床阶段
   - 输入预计上市时间
   - 可添加多个管线
   - 点击"下一步"

4. **设置参数**
   - 查看系统推荐的参数
   - 根据需要调整关键假设
   - 确认参数来源
   - 点击"下一步"

5. **查看结果**
   - 等待计算完成（通常几秒钟）
   - 查看估值结果概览
   - 查看详细分析
   - 进行敏感性分析
   - 切换不同情景

6. **导出报告**
   - 点击"导出报告"
   - 选择格式（PDF/Excel）
   - 下载报告文件

### 详细功能指南

#### 估值向导使用

**步骤1: 项目基本信息**

| 字段     | 说明                                | 必填 |
| -------- | ----------------------------------- | ---- |
| 项目名称 | 估值项目的名称，便于识别            | 是   |
| 目标地区 | 主要市场地区（中国/美国/欧洲/全球） | 是   |
| 项目简介 | 项目的简要描述，辅助分析            | 否   |
| 关联企业 | 相关的生物医药企业                  | 否   |

**步骤2: 管线信息**

**添加管线**:

1. 点击"添加管线"按钮
2. 填写管线信息：
   - **药物名称**: 药物的通用名或商品名
   - **适应症**: 治疗的疾病（可多选）
   - **临床阶段**: 当前研发阶段（Preclinical/I/II/III/Submitted/Approved）
   - **预计上市时间**: 预计获批上市的年份
   - **目标患者数**: 适用患者数量（可选）
3. 点击"确认添加"

**编辑管线**:

1. 点击管线卡片的"编辑"按钮
2. 修改管线信息
3. 点击"保存"

**删除管线**:

1. 点击管线卡片的"删除"按钮
2. 确认删除

**临床阶段说明**:
| 阶段 | 说明 | 典型成功率 |
|------|------|-----------|
| Preclinical | 临床前研究 | ~20% |
| I期 | 临床I期（安全性） | ~60% |
| II期 | 临床II期（有效性） | ~30% |
| III期 | 临床III期（确证性） | ~60% |
| Submitted | 已提交上市申请 | ~85% |
| Approved | 已获批上市 | 100% |

**步骤3: 参数配置**

**参数类别**:

1. **市场参数**
   - 市场规模（峰值年）
   - 市场年增长率
   - 峰值渗透率
   - 达到峰值时间

2. **管线参数**
   - 各阶段成功率
   - 上市时间
   - 专利期
   - 销售峰值年

3. **财务参数**
   - COGS（成本占收入比）
   - 研发费用率
   - 营销费用率
   - 管理费用率
   - 折现率
   - 税率

4. **Bass模型参数**
   - 创新系数（p）
   - 模仿系数（q）
   - 市场潜力（m）

**参数调整建议**:

- 优先使用系统推荐的参数
- 参考同类型药物的历史数据
- 对关键参数进行敏感性分析
- 保存常用的参数组合为模板

**步骤4: 估值计算**

**计算内容**:

1. RNPV计算（风险调整净现值）
2. 各管线估值贡献
3. 现金流预测（20年）
4. 敏感性分析（±10%/±20%/±30%）
5. 情景分析（乐观/中性/悲观）

**查看结果**:

- **概览卡片**: 估值结果、关键指标
- **管线详情**: 各管线的估值贡献
- **现金流**: 年度现金流图表
- **敏感性**: 关键参数敏感性tornado图
- **情景**: 三种情景的对比

**步骤5: 结果导出**

**PDF报告**:

- 包含完整的估值分析
- 可打印和分享
- 自动生成目录

**Excel文件**:

- 包含原始数据和计算
- 可进一步编辑和分析
- 包含所有参数和结果

**JSON数据**:

- 结构化的估值数据
- 便于系统集成
- 包含完整的元数据

#### 知识图谱使用

**浏览图谱**:

- **缩放**: 使用鼠标滚轮或点击缩放按钮
- **拖拽**: 拖拽空白处移动视图，拖拽节点移动位置
- **节点详情**: 点击节点查看详情面板
- **关系详情**: 悬停在关系线上查看关系信息

**搜索实体**:

1. 在搜索框输入关键词
2. 选择实体类型过滤（可选）
3. 点击搜索按钮
4. 在结果列表中点击实体，图谱自动定位到该实体

**分析路径**:

1. 点击"路径分析"按钮
2. 选择起点实体
3. 选择终点实体
4. 设置最大搜索深度（默认3）
5. 点击"查找路径"
6. 查看发现的路径列表

**子图提取**:

1. 选择一个或多个节点
2. 点击"提取子图"按钮
3. 选择提取范围（1跳/2跳/3跳）
4. 查看提取的子图
5. 可保存子图为图片

**时序图谱**:

1. 点击"时间轴"按钮
2. 拖动时间滑块选择时间点
3. 观察图谱随时间的变化
4. 点击"播放"按钮自动播放变化过程

#### 文章库使用

**搜索文章**:

1. 在搜索框输入关键词
2. 使用筛选器：
   - 分类（下拉选择）
   - 标签（多选）
   - 时间范围（日期选择）
   - 来源（下拉选择）
3. 选择排序方式（相关性/时间）
4. 点击"搜索"

**阅读文章**:

1. 点击文章卡片进入详情页
2. 查看格式化的文章内容
3. 查看提取的关键词和实体
4. 查看相关文章推荐
5. 点击"上一篇"/"下一篇"浏览

**管理收藏**:

1. 在文章卡片或详情页点击"收藏"按钮
2. 进入"收藏夹"查看所有收藏
3. 创建收藏夹分类
4. 将文章移动到不同分类
5. 取消收藏

**分享文章**:

1. 点击"分享"按钮
2. 复制分享链接
3. 或直接分享到社交媒体

#### 企业研究使用

**查看企业画像**:

1. 进入"企业"页面
2. 搜索或浏览企业列表
3. 点击企业名称进入详情页
4. 查看各个模块的信息：
   - 基本信息
   - 管理团队
   - 股东结构
   - 产品管线
   - 财务数据
   - 新闻动态
   - 交易记录
   - 知识图谱

**创建企业分析**:

1. 在企业详情页点击"创建分析"
2. 选择分析类型（全面分析/专项分析）
3. 选择分析范围
4. 点击"开始分析"
5. 等待分析完成（可在后台运行）
6. 查看分析报告

**使用Excel工具**:

1. 进入"企业" → "Excel工具"
2. 下载Excel模板
3. 填写数据
4. 上传Excel文件
5. 查看导入结果
6. 导出分析结果

---

## API文档

### API基础信息

- **基础URL**: `https://api.your-domain.com/api/v1`
- **认证方式**: Bearer Token (API Key)
- **数据格式**: JSON
- **字符编码**: UTF-8
- **时区**: UTC

### 认证

#### 获取当前用户信息

```http
GET /api/v1/auth/me
Authorization: Bearer {api_key}
```

**响应示例**:

```json
{
  "success": true,
  "data": {
    "tenant_id": "tenant_123",
    "user_id": "user_456",
    "role": "admin",
    "api_key_id": "key_789",
    "key_name": "Production Key",
    "permissions": ["read", "write", "delete"]
  }
}
```

### 估值接口

#### 提交估值任务

```http
POST /api/v1/valuation/submit
Authorization: Bearer {api_key}
Content-Type: application/json

{
  "company_name": "恒瑞医药",
  "region": "CN",
  "pipeline": [
    {
      "drug_name": "SHR-1210",
      "indications": ["非小细胞肺癌", "肝癌"],
      "phase": "III",
      "estimated_launch_year": 2024
    }
  ],
  "parameters": {
    "market_size": 10000000000,
    "growth_rate": 0.15,
    "discount_rate": 0.12,
    "cogs_ratio": 0.3
  }
}
```

**响应示例**:

```json
{
  "success": true,
  "data": {
    "task_id": "val_abc123",
    "status": "pending",
    "estimated_time": 30
  }
}
```

#### 获取估值结果

```http
GET /api/v1/valuation/results/{taskId}
Authorization: Bearer {api_key}
```

**响应示例**:

```json
{
  "success": true,
  "data": {
    "task_id": "val_abc123",
    "status": "completed",
    "result": {
      "rnpv": 5000000000,
      "npv": 8000000000,
      "pipeline_contributions": [
        {
          "drug_name": "SHR-1210",
          "contribution": 5000000000,
          "percentage": 100
        }
      ],
      "cash_flows": [
        { "year": 2024, "cash_flow": -100000000 },
        { "year": 2025, "cash_flow": -200000000 }
      ]
    },
    "sensitivity": {...},
    "scenarios": {...}
  }
}
```

#### 获取估值任务列表

```http
GET /api/v1/valuation/tasks?page=1&limit=20&status=completed
Authorization: Bearer {api_key}
```

**查询参数**:

- `page`: 页码（默认1）
- `limit`: 每页数量（默认20，最大100）
- `status`: 状态过滤（pending/running/completed/failed）

#### 删除估值任务

```http
DELETE /api/v1/valuation/tasks/{taskId}
Authorization: Bearer {api_key}
```

### 知识图谱接口

#### 获取图谱概览

```http
GET /api/v1/knowledge-graph/overview
Authorization: Bearer {api_key}
```

**响应示例**:

```json
{
  "success": true,
  "data": {
    "node_count": 10000,
    "edge_count": 50000,
    "node_types": {
      "Company": 500,
      "Drug": 2000,
      "ClinicalTrial": 3000
    },
    "edge_types": {
      "OWNS": 5000,
      "DEVELOPS": 3000
    }
  }
}
```

#### 获取网络数据

```http
GET /api/v1/knowledge-graph/network?limit=100&types=Company,Drug
Authorization: Bearer {api_key}
```

**查询参数**:

- `limit`: 节点数量限制（默认100，最大1000）
- `types`: 节点类型过滤（逗号分隔）

**响应示例**:

```json
{
  "success": true,
  "data": {
    "nodes": [
      {
        "id": "node_1",
        "type": "Company",
        "label": "恒瑞医药",
        "properties": {...}
      }
    ],
    "edges": [
      {
        "id": "edge_1",
        "source": "node_1",
        "target": "node_2",
        "type": "OWNS",
        "properties": {...}
      }
    ]
  }
}
```

#### 搜索实体

```http
GET /api/v1/knowledge-graph/search?q=恒瑞&type=Company&limit=20
Authorization: Bearer {api_key}
```

**查询参数**:

- `q`: 搜索关键词
- `type`: 实体类型过滤（可选）
- `limit`: 结果数量限制（默认20）

#### 获取实体详情

```http
GET /api/v1/knowledge-graph/entities/{entityId}
Authorization: Bearer {api_key}
```

#### 查找路径

```http
POST /api/v1/knowledge-graph/paths
Authorization: Bearer {api_key}
Content-Type: application/json

{
  "source_id": "node_1",
  "target_id": "node_100",
  "max_depth": 3,
  "limit": 10
}
```

### 企业接口

#### 获取企业列表

```http
GET /api/v1/research/companies?page=1&limit=20&sort=name
Authorization: Bearer {api_key}
```

**响应示例**:

```json
{
  "success": true,
  "data": {
    "items": [
      {
        "id": "comp_123",
        "name": "恒瑞医药",
        "location": "江苏",
        "founded_at": "1970-01-01"
      }
    ],
    "total": 100,
    "page": 1,
    "limit": 20
  }
}
```

#### 获取企业详情

```http
GET /api/v1/research/companies/{companyId}
Authorization: Bearer {api_key}
```

#### 创建企业分析

```http
POST /api/v1/research/companies/{companyId}/analyses
Authorization: Bearer {api_key}
Content-Type: application/json

{
  "oneLineSummary": "恒瑞医药是中国领先的创新药企业",
  "status": "pending",
  "businessInfo": {...}
}
```

### 文章接口

#### 获取文章列表

```http
GET /api/v1/content/articles?page=1&limit=20
Authorization: Bearer {api_key}
```

#### 获取文章详情

```http
GET /api/v1/content/articles/{articleId}
Authorization: Bearer {api_key}
```

#### 创建文章

```http
POST /api/v1/content/articles
Authorization: Bearer {api_key}
Content-Type: application/json

{
  "title": "文章标题",
  "content": "文章内容",
  "categoryId": "cat_123",
  "tagIds": ["tag_1", "tag_2"]
}
```

### 智能体接口

#### 获取智能体列表

```http
GET /api/v1/agents/agents
Authorization: Bearer {api_key}
```

#### 创建智能体任务

```http
POST /api/v1/agents/agent-tasks
Authorization: Bearer {api_key}
Content-Type: application/json

{
  "agentId": "agent_123",
  "name": "企业分析任务",
  "type": "company_analysis",
  "inputData": {...},
  "priority": "normal"
}
```

#### 获取任务列表

```http
GET /api/v1/agents/agent-tasks?page=1&limit=20
Authorization: Bearer {api_key}
```

### 错误码

| 错误码              | 说明             |
| ------------------- | ---------------- |
| VALIDATION_ERROR    | 输入验证失败     |
| NOT_FOUND           | 资源未找到       |
| UNAUTHORIZED        | 未授权           |
| FORBIDDEN           | 禁止访问         |
| INTERNAL_ERROR      | 服务器内部错误   |
| UPLOAD_TOO_LARGE    | 文件过大         |
| KEY_EXISTS          | API密钥已存在    |
| TASK_NOT_COMPLETED  | 任务未完成       |
| VERSION_LOCKED      | 版本已锁定       |
| RATE_LIMIT_EXCEEDED | 超过请求频率限制 |

---

## 部署指南

### 开发环境部署

#### 前置要求

- Node.js 18+
- pnpm 8+
- Docker 20+
- Docker Compose 2+
- Git

#### 部署步骤

1. **克隆代码库**

```bash
git clone <repository-url>
cd biomedical_finance_platform
```

2. **安装依赖**

```bash
pnpm install
```

3. **配置环境变量**

```bash
cp .env.example .env
# 编辑 .env 文件，填入必要的配置
```

4. **启动数据库**

```bash
docker compose up -d db
```

5. **运行数据库迁移**

```bash
pnpm db:migrate
```

6. **填充种子数据**

```bash
pnpm db:seed
```

7. **启动开发服务器**

```bash
# 启动后端和前端
pnpm dev

# 或者分别启动
pnpm dev:server  # 后端
pnpm dev:web     # 前端
```

8. **访问应用**

- 前端: http://localhost:3000
- 后端API: http://localhost:8000

### 生产环境部署

#### 服务器要求

- **CPU**: 4核以上
- **内存**: 16GB以上
- **磁盘**: 100GB以上SSD
- **操作系统**: Ubuntu 20.04+/CentOS 8+
- **网络**: 公网IP、域名

#### 部署步骤

1. **准备服务器**

```bash
# 安装Docker
curl -fsSL https://get.docker.com -o get-docker.sh
sudo sh get-docker.sh

# 安装Docker Compose
sudo apt install docker-compose-plugin
```

2. **上传代码**

```bash
# 使用SCP或Git上传代码到服务器
scp -r biomedical_finance_platform user@server:/opt/
```

3. **配置生产环境**

```bash
cd /opt/biomedical_finance_platform
cp .env.production.example .env.production
# 编辑 .env.production，填入生产配置
```

4. **启动生产环境**

```bash
cd docker
docker-compose -f docker-compose.prod.yml up -d
```

5. **验证部署**

```bash
# 检查容器状态
docker-compose -f docker-compose.prod.yml ps

# 查看日志
docker-compose -f docker-compose.prod.yml logs -f
```

6. **配置Nginx**

```nginx
server {
    listen 80;
    server_name your-domain.com;

    location / {
        proxy_pass http://localhost:3000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    location /api {
        proxy_pass http://localhost:8000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    client_max_body_size 50M;
}
```

7. **配置SSL证书**

```bash
# 使用Let's Encrypt
sudo apt install certbot python3-certbot-nginx
sudo certbot --nginx -d your-domain.com
```

---

## 运维手册

### 日常运维

#### 健康检查

```bash
# 检查容器状态
docker ps

# 检查服务日志
docker logs biomedical_finance_platform-web-1
docker logs biomedical_finance_platform-db-1

# 检查磁盘空间
df -h

# 检查内存使用
free -h

# 检查CPU使用
top
```

#### 备份管理

```bash
# 手动备份数据库
cd docker
./backup-db.sh

# 查看备份文件
ls -lh backups/

# 恢复数据库
docker exec -i biomedical_finance_platform-db-1 psql -U bioval_user -d bioval < backups/backup_20260224_120000.sql
```

#### 日志管理

```bash
# 查看实时日志
docker-compose -f docker-compose.prod.yml logs -f

# 查看特定服务日志
docker-compose -f docker-compose.prod.yml logs web

# 清理旧日志
docker system prune -a

# 日志轮转
# 配置logrotate
```

### 监控告警

#### 系统监控

- **CPU使用率**: 告警阈值 > 80%
- **内存使用率**: 告警阈值 > 85%
- **磁盘使用率**: 告警阈值 > 90%
- **数据库连接数**: 告警阈值 > 100

#### 应用监控

- **API响应时间**: 告警阈值 > 3秒
- **错误率**: 告警阈值 > 5%
- **任务队列积压**: 告警阈值 > 100
- **缓存命中率**: 告警阈值 < 70%

### 故障排查

#### 常见问题

**问题1: 前端无法连接后端**

- 检查后端服务是否启动
- 检查防火墙设置
- 检查CORS配置
- 检查Nginx配置

**问题2: 数据库连接失败**

- 检查数据库容器状态
- 检查数据库连接字符串
- 检查数据库用户权限
- 检查网络连接

**问题3: 文件上传失败**

- 检查文件大小限制
- 检查上传目录权限
- 检查磁盘空间
- 检查Nginx client_max_body_size配置

**问题4: 估值计算超时**

- 检查任务队列状态
- 增加计算资源
- 优化估值算法
- 检查是否有阻塞任务

**问题5: Redis连接失败**

- 检查Redis容器状态
- 检查Redis配置
- 检查网络连接
- 检查认证配置

---

## 常见问题

### 产品相关

**Q: 平台支持哪些估值模型？**
A: 目前主要支持RNPV（风险调整净现值）模型，结合Bass创新扩散模型进行市场渗透预测。未来计划支持更多估值模型。

**Q: 如何获取API密钥？**
A: 管理员可以在设置页面创建和管理API密钥。进入"设置" → "API密钥"，点击"创建API密钥"即可。

**Q: 数据存储在哪里？**
A: 数据存储在PostgreSQL数据库中，支持本地部署和云端部署。敏感数据进行加密存储。

**Q: 支持多租户吗？**
A: 是的，平台支持多租户架构，数据按租户隔离，确保数据安全。

**Q: 可以自定义估值参数吗？**
A: 可以。可以在参考参数管理中创建和管理自定义参数，也可以在估值时直接覆盖默认参数。

### 技术相关

**Q: 支持哪些导出格式？**
A: 目前支持PDF、Excel和JSON格式导出。PDF适合打印和分享，Excel适合进一步编辑，JSON适合系统集成。

**Q: 如何集成第三方数据源？**
A: 可以通过API接口或微服务架构集成第三方数据源。平台提供了完整的API和微服务框架。

**Q: 系统的扩展性如何？**
A: 系统采用微服务架构，支持水平扩展，可以根据需要增加计算资源。各模块相对独立，便于单独扩展。

**Q: 支持移动端吗？**
A: 前端采用响应式设计，支持移动端访问。原生移动端App在后续版本规划中。

**Q: 如何进行性能优化？**
A: 可以通过以下方式优化：

- 启用Redis缓存
- 优化数据库查询
- 使用CDN加速静态资源
- 增加服务器资源
- 启用Gzip压缩

### 安全相关

**Q: 数据安全性如何保障？**
A: 系统采用多种安全措施：

- 数据加密存储
- 访问控制和权限管理
- 完整的审计日志
- API限流和防刷
- 定期安全备份

**Q: 支持SSO吗？**
A: 当前版本支持API密钥认证，SSO（单点登录）功能在后续版本规划中。

**Q: 如何备份数据？**
A: 系统提供自动备份脚本，也支持手动备份和恢复。建议定期测试备份恢复流程。

**Q: 数据可以导出吗？**
A: 可以。所有数据都可以通过API或管理界面导出，确保数据可迁移。

---

## 附录

### 术语表

| 术语       | 说明                                                            |
| ---------- | --------------------------------------------------------------- |
| RNPV       | Risk-adjusted Net Present Value，风险调整净现值                 |
| Bass Model | Bass创新扩散模型，用于预测市场渗透                              |
| 管线       | Pipeline，指企业的药物研发管线                                  |
| 适应症     | Indication，药物治疗的疾病                                      |
| 临床阶段   | Clinical Phase，临床试验的阶段（I/II/III期）                    |
| 知识图谱   | Knowledge Graph，结构化的知识表示                               |
| 实体       | Entity，知识图谱中的节点                                        |
| 关系       | Relation，知识图谱中的边                                        |
| 智能体     | Agent，能够自主执行任务的AI实体                                 |
| 微服务     | Microservice，独立部署的服务单元                                |
| 多租户     | Multi-tenant，多个租户共享同一系统实例，数据隔离                |
| ORM        | Object-Relational Mapping，对象关系映射                         |
| CI/CD      | Continuous Integration/Continuous Deployment，持续集成/持续部署 |

### 参考资源

- [Prisma文档](https://www.prisma.io/docs)
- [React文档](https://react.dev)
- [Express文档](https://expressjs.com)
- [PostgreSQL文档](https://www.postgresql.org/docs)
- [Docker文档](https://docs.docker.com)
- [Tailwind CSS文档](https://tailwindcss.com/docs)
- [TypeScript文档](https://www.typescriptlang.org/docs)

### 项目文件说明

| 文件/目录          | 说明               |
| ------------------ | ------------------ |
| client/            | 前端应用代码       |
| server/            | 后端服务代码       |
| prisma/            | 数据库模型和迁移   |
| microservices/     | Python微服务       |
| docker/            | Docker配置文件     |
| deploy/            | 部署脚本和配置     |
| scripts/           | 工具脚本           |
| execution_logs/    | 项目执行纪要       |
| .env.example       | 环境变量示例       |
| docker-compose.yml | Docker Compose配置 |
| package.json       | 项目依赖和脚本     |

### 联系方式

- **技术支持**: support@example.com
- **产品反馈**: feedback@example.com
- **商务合作**: business@example.com
- **GitHub Issues**: [项目仓库地址]

---

**文档结束**

如有任何问题或建议，请通过上述联系方式与我们取得联系。

**版本历史**:

- v2.1.0 (2026-02-24): 完整产品文档，包含所有模块详细说明
- v2.0.0 (2026-02-20): 融合四大项目后的产品文档
- v1.0.0 (2026-01-01): 初始版本
