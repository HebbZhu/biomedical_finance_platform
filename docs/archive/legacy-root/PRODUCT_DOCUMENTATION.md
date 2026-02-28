# 生物医药金融估值平台 - 产品文档

**版本**: v2.0.0  
**最后更新**: 2026-02-23  
**文档状态**: 正式发布

---

## 📚 目录

1. [产品概述](#产品概述)
2. [核心功能](#核心功能)
3. [技术架构](#技术架构)
4. [用户指南](#用户指南)
5. [API文档](#api文档)
6. [部署指南](#部署指南)
7. [运维手册](#运维手册)
8. [常见问题](#常见问题)

---

## 产品概述

### 产品定位

生物医药金融估值平台是一款专为生物医药行业打造的智能化财务估值和企业研究平台。该平台整合了财务估值、知识图谱、企业研究、文章管理等多个核心模块，为投资机构、研究人员和企业提供一站式的生物医药行业研究和估值解决方案。

### 目标用户

- **投资机构**: 生物医药行业的VC/PE投资团队
- **研究机构**: 生物医药行业的研究人员和分析师
- **企业用户**: 生物医药企业的战略规划和财务团队
- **智能体系统**: 自动化研究和分析的AI智能体

### 核心价值

1. **智能化估值**: 基于RNPV模型和Bass曲线的生物医药项目财务估值
2. **知识图谱**: 构建生物医药行业的知识图谱，发现实体间的关系
3. **时序数据**: 管理和分析生物医药数据的时序变化
4. **企业研究**: 全方位的企业信息收集和分析
5. **文章管理**: 公众号文章的自动采集和知识化处理
6. **智能体协作**: 多智能体协同完成复杂的研究任务

---

## 核心功能

### 1. 财务估值模块

#### 1.1 估值向导

**功能描述**:
引导用户完成生物医药项目估值的完整流程，包括项目信息输入、参数配置、结果展示和报告导出。

**核心特性**:

- 多步骤表单向导
- 实时参数验证
- 参数推荐系统
- 多种估值场景支持

**技术实现**:

- 前端: `client/src/components/ValuationWizard.tsx`
- 后端: `server/routes.ts` (估值相关路由)
- 核心算法: `client/src/lib/rnpvEngine.ts`

#### 1.2 RNPV估值引擎

**功能描述**:
实现生物医药项目的风险调整净现值（RNPV）计算，支持多管线、多适应症的复杂估值场景。

**核心特性**:

- 多管线估值
- 临床阶段成功率调整
- 峰值销售预测
- 敏感性分析
- 情景分析（乐观/中性/悲观）

**计算公式**:

```
RNPV = Σ (Probability_t × CashFlow_t / (1 + r)^t)
```

#### 1.3 Bass曲线拟合

**功能描述**:
使用Bass创新扩散模型预测药品的市场渗透曲线，为峰值销售预测提供科学依据。

**核心特性**:

- 参数自动拟合
- 市场渗透曲线可视化
- 历史数据对比
- 自定义参数调整

**Bass模型公式**:

```
F(t) = p + q × (N(t)/m)
S(t) = m × F(t) × (1 - F(t-1))
```

#### 1.4 估值报告

**功能描述**:
生成完整的估值报告，支持PDF和CSV格式导出，便于分享和存档。

**报告内容**:

- 估值摘要
- 管线分析详情
- 财务指标汇总
- 敏感性分析图表
- 数据来源说明

---

### 2. 知识图谱模块

#### 2.1 图谱可视化

**功能描述**:
交互式的知识图谱可视化界面，支持缩放、拖拽、节点详情查看等操作。

**核心特性**:

- 力导向布局
- 节点类型颜色编码
- 关系类型标注
- 节点详情面板
- 子图提取
- 路径发现

**技术实现**:

- 前端: 使用React + D3.js/Recharts
- 后端: `server/routes/knowledge-graph.ts`
- 数据存储: PostgreSQL + Prisma

#### 2.2 实体管理

**支持的实体类型**:

1. **企业 (Company)**: 生物医药企业基本信息
2. **药物 (Drug)**: 药物分子和产品信息
3. **临床试验 (ClinicalTrial)**: 临床试验信息
4. **交易 (Transaction)**: 授权、并购等交易信息
5. **文章 (Article)**: 行业资讯和研究报告
6. **文档 (Document)**: 科研文献和政策文件
7. **知识项 (KnowledgeItem)**: 结构化的知识条目
8. **智能体 (Agent)**: AI智能体信息
9. **智能体任务 (AgentTask)**: 智能体任务记录

#### 2.3 关系发现

**支持的关系类型**:

- **企业-药物**: 拥有、研发、授权
- **企业-企业**: 投资、并购、合作
- **药物-临床试验**: 开展、参与
- **药物-交易**: 标的、授权
- **文章-实体**: 提及、引用
- **文档-知识项**: 来源、支撑

**关系发现引擎**:

- 基于规则的关系抽取
- NLP实体关系识别
- 时序关系追踪
- 置信度评分

---

### 3. 时序数据管理模块

#### 3.1 数据版本管理

**功能描述**:
追踪数据的历史变化，支持数据回滚、历史对比、变更审计等功能。

**核心特性**:

- 自动版本记录
- 变更详情记录
- 版本时间线
- 版本对比视图
- 数据回滚

**数据模型**:

- `TemporalVersion`: 数据版本记录
- `TemporalRelation`: 版本间关系

#### 3.2 时序图谱

**功能描述**:
构建时间维度的知识图谱，展示实体和关系随时间的变化。

**核心特性**:

- 时间轴导航
- 时态查询
- 变化动画
- 趋势分析
- 预测可视化

---

### 4. 企业研究模块

#### 4.1 企业画像

**功能描述**:
全方位展示生物医药企业的详细信息，包括基本信息、管线、财务、团队、新闻等。

**画像内容**:

- 企业基本信息
- 产品管线
- 财务数据
- 管理团队
- 股东结构
- 新闻动态
- 相关交易
- 知识图谱关联

#### 4.2 企业分析

**功能描述**:
多维度的企业分析，包括业务分析、财务分析、竞争分析、风险分析等。

**分析维度**:

- 业务分析: 产品线、适应症、研发进度
- 财务分析: 收入、利润、现金流、估值
- 竞争分析: 市场份额、竞品对比、竞争优势
- 风险分析: 技术风险、市场风险、监管风险

#### 4.3 Excel分析工具

**功能描述**:
支持Excel文件导入和导出，便于与现有分析流程集成。

**核心特性**:

- Excel模板下载
- 批量数据导入
- 分析结果导出
- 数据格式校验
- 错误提示

---

### 5. 文章管理模块

#### 5.1 公众号文章采集

**功能描述**:
自动采集指定公众号的文章，支持定时任务和手动触发。

**采集配置**:

- 公众号列表管理
- 采集频率设置
- 关键词过滤
- 分类规则配置
- 去重策略

**技术实现**:

- 微服务: `microservices/wechat-crawler/`
- 后端路由: `server/routes/wechat-source.ts`

#### 5.2 文章处理

**功能描述**:
对采集的文章进行自动化处理，包括内容清理、标签提取、分类标注等。

**处理流程**:

1. 内容提取: 提取文章正文、图片、摘要
2. 内容清理: 去除广告、链接、无效内容
3. 关键词提取: 提取生物医药相关关键词
4. 实体识别: 识别文章中的企业、药物等实体
5. 自动分类: 根据内容自动分类
6. 标签生成: 生成多维度标签

#### 5.3 文章库

**功能描述**:
结构化的文章库，支持搜索、筛选、阅读、分享等功能。

**库功能**:

- 全文搜索
- 多维度筛选（分类、标签、时间、来源）
- 文章详情页
- 相关文章推荐
- 文章分享
- 收藏夹

---

### 6. 知识管理模块

#### 6.1 文档管理

**功能描述**:
管理PDF、Word等格式的文档，支持上传、预览、下载、标注等功能。

**文档功能**:

- PDF上传
- 文档元数据管理
- 在线预览
- 文档下载
- 版本管理
- 权限控制

#### 6.2 文档片段提取

**功能描述**:
从文档中自动或手动提取关键片段，作为知识管理的基础单元。

**提取方式**:

- AI自动提取: 使用LLM提取关键内容
- 手动标注: 用户手动选择片段
- 分页提取: 按页面批量提取
- 关键词搜索: 基于关键词定位片段

**片段属性**:

- 内容文本
- 页码范围
- 提取方式
- 提取模型
- 置信度
- 审核状态

#### 6.3 知识项管理

**功能描述**:
管理结构化的知识项，支持知识的创建、审核、发布、检索等全生命周期管理。

**知识项状态流**:

```
候选 (Candidate) → 确认 (Confirmed) → 发布 (Published)
         ↓              ↓
       拒绝          撤销
```

**知识项属性**:

- 标题
- 内容
- 摘要
- 状态
- 标签
- 来源文档
- 来源片段
- 贡献者
- 审核记录

#### 6.4 知识助手

**功能描述**:
基于知识库的智能对话助手，支持自然语言提问和知识检索。

**助手功能**:

- 自然语言理解
- 知识库检索
- 多轮对话
- 来源引用
- 知识卡片展示

---

### 7. 智能体模块

#### 7.1 智能体管理

**功能描述**:
管理多个AI智能体，包括智能体配置、状态监控、任务分配等。

**智能体类型**:

- **企业分析智能体**: 负责企业信息收集和分析
- **文献研究智能体**: 负责科研文献检索和整理
- **市场情报智能体**: 负责市场动态监测
- **估值辅助智能体**: 辅助财务估值计算

**智能体属性**:

- 名称
- 类型
- 描述
- 配置参数
- 状态
- 版本

#### 7.2 任务调度

**功能描述**:
智能体任务的创建、调度、执行、监控全流程管理。

**任务状态流**:

```
待处理 (Pending) → 运行中 (Running) → 已完成 (Completed)
         ↓                  ↓
      已取消            失败
```

**任务属性**:

- 智能体ID
- 任务名称
- 任务类型
- 输入数据
- 优先级
- 状态
- 进度
- 结果数据
- 错误信息

#### 7.3 任务监控

**功能描述**:
实时监控智能体任务的执行状态，提供任务日志、性能指标、异常告警等。

**监控功能**:

- 任务列表
- 任务详情
- 执行日志
- 性能图表
- 异常告警
- 历史记录

---

### 8. 用户反馈模块

#### 8.1 反馈收集

**功能描述**:
收集用户对平台功能、内容、算法等的反馈，用于持续改进。

**反馈类型**:

- 功能反馈
- 内容反馈
- 算法反馈
- Bug报告
- 改进建议

**反馈属性**:

- 反馈类型
- 反馈内容
- 关联实体
- 严重程度
- 状态
- 提交用户
- 提交时间

#### 8.2 反馈分析

**功能描述**:
对收集的反馈进行分析，识别趋势、优先级和改进方向。

**分析功能**:

- 反馈分类
- 趋势分析
- 优先级排序
- 问题根因分析
- 改进建议生成

#### 8.3 模型优化建议

**功能描述**:
基于用户反馈，自动生成模型和算法的优化建议。

**优化内容**:

- 参数调整建议
- 算法改进方向
- 训练数据补充
- 评估指标优化

---

### 9. A/B测试模块

#### 9.1 实验管理

**功能描述**:
管理A/B测试实验，包括实验创建、配置、启动、停止等。

**实验类型**:

- UI交互实验
- 算法效果实验
- 内容展示实验
- 推荐策略实验

**实验配置**:

- 实验名称
- 实验类型
- 目标指标
- 实验分组
- 流量分配
- 持续时间

#### 9.2 实验分析

**功能描述**:
分析A/B测试结果，提供统计显著性检验、效果评估、决策建议。

**分析内容**:

- 指标对比
- 统计显著性
- 效果评估
- 置信区间
- 决策建议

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
│                       前端应用层                                 │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │  React 19 + TypeScript + Vite + Tailwind CSS           │  │
│  │  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐ │  │
│  │  │ 页面组件  │ │ UI组件   │ │ 业务组件 │ │ 状态管理 │ │  │
│  │  └──────────┘ └──────────┘ └──────────┘ └──────────┘ │  │
│  └──────────────────────────────────────────────────────────┘  │
└──────────────────────┬──────────────────────────────────────────┘
                       │ HTTPS / REST API
                       ▼
┌─────────────────────────────────────────────────────────────────┐
│                      Nginx反向代理层                             │
│  - SSL终止                                                      │
│  - 负载均衡                                                      │
│  - 静态文件服务                                                  │
│  - Gzip压缩                                                     │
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

| 技术            | 版本     | 用途           |
| --------------- | -------- | -------------- |
| React           | 19.2.1   | 前端框架       |
| TypeScript      | 5.6.3    | 类型安全       |
| Vite            | 7.1.9    | 构建工具       |
| Tailwind CSS    | 4.1.14   | 样式框架       |
| Radix UI        | -        | UI组件库       |
| React Query     | 5.90.20  | 数据获取和缓存 |
| React Hook Form | 7.64.0   | 表单处理       |
| Wouter          | 3.3.5    | 路由           |
| Recharts        | 2.15.2   | 图表可视化     |
| Axios           | 1.12.0   | HTTP客户端     |
| Framer Motion   | 12.23.22 | 动画           |
| jsPDF           | 4.0.0    | PDF生成        |
| html2canvas     | 1.4.1    | 截图           |

#### 后端技术栈

| 技术           | 版本   | 用途       |
| -------------- | ------ | ---------- |
| Node.js        | -      | 运行时     |
| Express        | 4.21.2 | Web框架    |
| TypeScript     | 5.6.3  | 类型安全   |
| Prisma         | 5.16.2 | ORM        |
| PostgreSQL     | 16     | 关系数据库 |
| Redis          | 7      | 缓存       |
| Docker         | -      | 容器化     |
| Docker Compose | -      | 容器编排   |

#### 微服务技术栈

| 技术     | 版本  | 用途       |
| -------- | ----- | ---------- |
| Python   | 3.11+ | 编程语言   |
| FastAPI  | -     | Web框架    |
| Requests | -     | HTTP客户端 |

### 数据模型

#### 核心数据表

1. **用户与权限**
   - `Tenant`: 租户
   - `User`: 用户
   - `Role`: 角色
   - `ApiKey`: API密钥

2. **知识管理**
   - `Document`: 文档
   - `DocumentSnippet`: 文档片段
   - `KnowledgeItem`: 知识项
   - `KnowledgeChatSession`: 知识对话会话
   - `KnowledgeChatMessage`: 知识对话消息

3. **企业研究**
   - `Company`: 企业
   - `CompanyAnalysis`: 企业分析

4. **文章管理**
   - `Article`: 文章
   - `Category`: 分类
   - `Tag`: 标签
   - `ArticleTag`: 文章-标签关联

5. **药物与管线**
   - `Drug`: 药物
   - `DrugLicense`: 药物授权
   - `ClinicalTrial`: 临床试验
   - `Transaction`: 交易

6. **智能体**
   - `Agent`: 智能体
   - `AgentTask`: 智能体任务

7. **财务估值**
   - `ValuationTask`: 估值任务
   - `AnalysisTask`: 分析任务
   - `ReferenceParam`: 参考参数

8. **时序数据**
   - `TemporalVersion`: 时序版本
   - `TemporalRelation`: 时序关系

9. **用户反馈**
   - `Feedback`: 反馈
   - `FeedbackAnalysis`: 反馈分析
   - `ModelOptimizationSuggestion`: 模型优化建议

10. **分析事件**
    - `AnalyticsEvent`: 分析事件

### 安全架构

#### 认证与授权

- **API密钥认证**: 支持API密钥访问
- **多租户隔离**: 数据按租户隔离
- **角色权限控制**: 基于角色的访问控制
- **请求签名**: 敏感操作请求签名

#### 数据安全

- **输入验证**: 前后端双重验证
- **SQL注入防护**: Prisma参数化查询
- **XSS防护**: 输出编码
- **敏感数据加密**: 密码哈希存储

#### 运维安全

- **访问日志**: 完整的请求日志
- **异常监控**: 异常行为检测
- **API限流**: 防止滥用
- **定期备份**: 数据库自动备份

---

## 用户指南

### 快速开始

#### 1. 环境要求

- **操作系统**: Windows 10+/macOS 10.15+/Linux
- **浏览器**: Chrome 90+/Firefox 88+/Safari 14+
- **网络**: 稳定的互联网连接

#### 2. 账户设置

1. 访问平台首页
2. 使用API密钥登录或注册
3. 完善个人信息
4. 配置工作区偏好

#### 3. 首次估值

1. 点击"新建估值"
2. 按照向导填写项目信息
3. 配置估值参数
4. 查看估值结果
5. 导出估值报告

### 详细功能指南

#### 估值向导使用

**步骤1: 项目基本信息**

- 输入项目名称
- 选择目标地区
- 上传项目简介（可选）

**步骤2: 管线信息**

- 添加管线
- 填写适应症
- 选择临床阶段
- 输入预计上市时间

**步骤3: 参数配置**

- 查看推荐参数
- 调整关键假设
- 确认参数来源

**步骤4: 估值计算**

- 等待计算完成
- 查看初步结果
- 进行敏感性分析

**步骤5: 结果导出**

- 查看完整报告
- 下载PDF/CSV
- 分享给团队

#### 知识图谱使用

**浏览图谱**

- 使用鼠标滚轮缩放
- 拖拽节点移动位置
- 点击节点查看详情

**搜索实体**

- 使用搜索框输入关键词
- 选择实体类型过滤
- 点击结果定位到图谱

**分析路径**

- 选择起点和终点实体
- 设置最大搜索深度
- 查看发现的路径

#### 文章库使用

**搜索文章**

- 输入关键词
- 使用筛选器（分类、标签、时间）
- 按相关性或时间排序

**阅读文章**

- 点击文章卡片
- 查看文章详情
- 查看相关文章推荐

**管理收藏**

- 点击收藏按钮
- 在收藏夹查看
- 整理和分类收藏

---

## API文档

### API基础信息

- **基础URL**: `https://api.example.com/api/v1`
- **认证方式**: Bearer Token (API Key)
- **数据格式**: JSON
- **字符编码**: UTF-8

### 认证接口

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
    "api_key_id": "key_456",
    "role": "admin",
    "key_name": "Production Key"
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
  "pipeline": [...]
}
```

#### 获取估值结果

```http
GET /api/v1/valuation/results/{taskId}
Authorization: Bearer {api_key}
```

#### 获取估值任务列表

```http
GET /api/v1/valuation/tasks
Authorization: Bearer {api_key}
```

### 知识图谱接口

#### 获取图谱概览

```http
GET /api/v1/knowledge-graph/overview
Authorization: Bearer {api_key}
```

#### 获取网络数据

```http
GET /api/v1/knowledge-graph/network?limit=100
Authorization: Bearer {api_key}
```

#### 搜索实体

```http
GET /api/v1/knowledge-graph/search?q=恒瑞&type=company
Authorization: Bearer {api_key}
```

### 企业接口

#### 获取企业列表

```http
GET /api/v1/research/companies?page=1&limit=20
Authorization: Bearer {api_key}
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

| 错误码             | 说明           |
| ------------------ | -------------- |
| VALIDATION_ERROR   | 输入验证失败   |
| NOT_FOUND          | 资源未找到     |
| UNAUTHORIZED       | 未授权         |
| FORBIDDEN          | 禁止访问       |
| INTERNAL_ERROR     | 服务器内部错误 |
| UPLOAD_TOO_LARGE   | 文件过大       |
| KEY_EXISTS         | API密钥已存在  |
| TASK_NOT_COMPLETED | 任务未完成     |
| VERSION_LOCKED     | 版本已锁定     |

---

## 部署指南

### 开发环境部署

#### 前置要求

- Node.js 18+
- pnpm 8+
- Docker 20+
- Docker Compose 2+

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
    }

    location /api {
        proxy_pass http://localhost:8000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
    }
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
```

#### 备份管理

```bash
# 手动备份数据库
cd docker
./backup-db.sh

# 查看备份文件
ls -lh backups/

# 恢复数据库
docker exec -i biomedical_finance_platform-db-1 psql -U bioval_user -d bioval < backups/backup_20260223_120000.sql
```

#### 日志管理

```bash
# 查看实时日志
docker-compose -f docker-compose.prod.yml logs -f

# 查看特定服务日志
docker-compose -f docker-compose.prod.yml logs web

# 清理旧日志
docker system prune -a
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

### 故障排查

#### 常见问题

**问题1: 前端无法连接后端**

- 检查后端服务是否启动
- 检查防火墙设置
- 检查CORS配置

**问题2: 数据库连接失败**

- 检查数据库容器状态
- 检查数据库连接字符串
- 检查数据库用户权限

**问题3: 文件上传失败**

- 检查文件大小限制
- 检查上传目录权限
- 检查磁盘空间

**问题4: 估值计算超时**

- 检查任务队列状态
- 增加计算资源
- 优化估值算法

---

## 常见问题

### 产品相关

**Q: 平台支持哪些估值模型？**
A: 目前主要支持RNPV（风险调整净现值）模型，结合Bass创新扩散模型进行市场渗透预测。

**Q: 如何获取API密钥？**
A: 管理员可以在设置页面创建和管理API密钥。

**Q: 数据存储在哪里？**
A: 数据存储在PostgreSQL数据库中，支持本地部署和云端部署。

**Q: 支持多租户吗？**
A: 是的，平台支持多租户架构，数据按租户隔离。

### 技术相关

**Q: 如何自定义估值参数？**
A: 可以在参考参数管理中创建和管理自定义参数，也可以在估值时直接覆盖。

**Q: 支持哪些导出格式？**
A: 目前支持PDF和CSV格式导出。

**Q: 如何集成第三方数据源？**
A: 可以通过API接口或微服务架构集成第三方数据源。

**Q: 系统的扩展性如何？**
A: 系统采用微服务架构，支持水平扩展，可以根据需要增加计算资源。

### 安全相关

**Q: 数据安全性如何保障？**
A: 系统采用多种安全措施，包括数据加密、访问控制、审计日志等。

**Q: 支持SSO吗？**
A: 当前版本支持API密钥认证，SSO功能在后续版本规划中。

**Q: 如何备份数据？**
A: 系统提供自动备份脚本，也支持手动备份和恢复。

---

## 附录

### 术语表

| 术语       | 说明                                            |
| ---------- | ----------------------------------------------- |
| RNPV       | Risk-adjusted Net Present Value，风险调整净现值 |
| Bass Model | Bass创新扩散模型，用于预测市场渗透              |
| 管线       | Pipeline，指企业的药物研发管线                  |
| 适应症     | Indication，药物治疗的疾病                      |
| 临床阶段   | Clinical Phase，临床试验的阶段（I/II/III期）    |
| 知识图谱   | Knowledge Graph，结构化的知识表示               |
| 实体       | Entity，知识图谱中的节点                        |
| 关系       | Relation，知识图谱中的边                        |
| 智能体     | Agent，能够自主执行任务的AI实体                 |
| 微服务     | Microservice，独立部署的服务单元                |

### 参考资源

- [Prisma文档](https://www.prisma.io/docs)
- [React文档](https://react.dev)
- [Express文档](https://expressjs.com)
- [PostgreSQL文档](https://www.postgresql.org/docs)
- [Docker文档](https://docs.docker.com)

### 联系方式

- **技术支持**: support@example.com
- **产品反馈**: feedback@example.com
- **商务合作**: business@example.com

---

**文档结束**

如有任何问题或建议，请通过上述联系方式与我们取得联系。
