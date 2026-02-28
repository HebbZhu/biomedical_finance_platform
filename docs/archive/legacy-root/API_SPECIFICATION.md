# API统一规范

## 概述

本文档定义了生物医药智能平台的统一API规范。所有API遵循RESTful设计原则，使用JSON作为数据交换格式。

## 基础信息

### API前缀

所有API路径以 `/api/v1` 开头。

### 统一响应格式

```typescript
interface ApiResponse&lt;T = any&gt; {
  success: boolean;
  data?: T;
  error?: {
    message: string;
    code: string;
    details?: any;
  };
  timestamp: number;
}
```

### 分页格式

```typescript
interface PaginatedResponse&lt;T&gt; {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}
```

### 错误代码

| 错误代码         | 说明           |
| ---------------- | -------------- |
| BAD_REQUEST      | 请求参数错误   |
| UNAUTHORIZED     | 未授权         |
| FORBIDDEN        | 无权限         |
| NOT_FOUND        | 资源不存在     |
| CONFLICT         | 资源冲突       |
| INTERNAL_ERROR   | 服务器内部错误 |
| VALIDATION_ERROR | 数据验证失败   |

---

## API模块

### 1. 知识管理API (`/api/v1/knowledge`)

#### 1.1 文章管理

##### 获取文章列表

```
GET /api/v1/knowledge/articles
Query:
  - page: number (默认 1)
  - pageSize: number (默认 20)
  - search?: string
  - categoryId?: string
  - tagId?: string
  - status?: string
  - mpId?: string

Response:
  success: boolean
  data: PaginatedResponse&lt;Article&gt;
```

##### 获取文章详情

```
GET /api/v1/knowledge/articles/:id

Response:
  success: boolean
  data: Article
```

##### 创建文章

```
POST /api/v1/knowledge/articles
Body:
  title: string
  author?: string
  publishDate?: string
  url: string
  mpId?: string
  mpName?: string
  summary?: string
  content?: string
  categoryId?: string
  tags?: string[]

Response:
  success: boolean
  data: Article
```

##### 更新文章

```
PUT /api/v1/knowledge/articles/:id
Body: (同创建文章，字段可选)

Response:
  success: boolean
  data: Article
```

##### 删除文章

```
DELETE /api/v1/knowledge/articles/:id

Response:
  success: boolean
```

#### 1.2 标签管理

##### 获取标签列表

```
GET /api/v1/knowledge/tags

Response:
  success: boolean
  data: Tag[]
```

##### 创建标签

```
POST /api/v1/knowledge/tags
Body:
  name: string
  description?: string

Response:
  success: boolean
  data: Tag
```

#### 1.3 分类管理

##### 获取分类树

```
GET /api/v1/knowledge/categories

Response:
  success: boolean
  data: Category[]
```

#### 1.4 搜索

##### 全文搜索

```
GET /api/v1/knowledge/search
Query:
  q: string
  type?: "article" | "document" | "all"
  limit?: number

Response:
  success: boolean
  data: {
    articles?: Article[]
    documents?: Document[]
  }
```

#### 1.5 数据源管理

##### 获取数据源列表

```
GET /api/v1/knowledge/data-sources

Response:
  success: boolean
  data: DataSource[]
```

##### 创建数据源

```
POST /api/v1/knowledge/data-sources
Body:
  name: string
  type: string
  config: object

Response:
  success: boolean
  data: DataSource
```

---

### 2. 企业研究API (`/api/v1/company`)

#### 2.1 企业管理

##### 获取企业列表

```
GET /api/v1/company/companies
Query:
  - page: number
  - pageSize: number
  - search?: string
  - industry?: string
  - region?: string

Response:
  success: boolean
  data: PaginatedResponse&lt;Company&gt;
```

##### 获取企业详情

```
GET /api/v1/company/companies/:id

Response:
  success: boolean
  data: Company &amp; {
    latestAnalysis?: CompanyAnalysis
  }
```

##### 创建企业

```
POST /api/v1/company/companies
Body:
  name: string
  stockCode?: string
  stockExchange?: string
  businessScope?: string
  region?: string
  industry?: string

Response:
  success: boolean
  data: Company
```

#### 2.2 企业分析

##### 批量分析（Excel上传）

```
POST /api/v1/company/analysis/batch
Content-Type: multipart/form-data
Body:
  file: File
  config?: object

Response:
  success: boolean
  data: {
    taskId: string
    totalCount: number
  }
```

##### 分析单个企业

```
POST /api/v1/company/companies/:id/analyze
Body:
  config?: object

Response:
  success: boolean
  data: {
    taskId: string
  }
```

##### 获取分析任务状态

```
GET /api/v1/company/analysis/tasks/:taskId

Response:
  success: boolean
  data: {
    status: string
    progress: number
    result?: any
    error?: string
  }
```

##### 获取企业分析列表

```
GET /api/v1/company/companies/:id/analyses
Query:
  - page: number
  - pageSize: number

Response:
  success: boolean
  data: PaginatedResponse&lt;CompanyAnalysis&gt;
```

##### 获取分析详情

```
GET /api/v1/company/analyses/:id

Response:
  success: boolean
  data: CompanyAnalysis
```

---

### 3. 智能体API (`/api/v1/agent`)

#### 3.1 智能体管理

##### 获取智能体列表

```
GET /api/v1/agent/agents

Response:
  success: boolean
  data: Agent[]
```

##### 获取智能体详情

```
GET /api/v1/agent/agents/:id

Response:
  success: boolean
  data: Agent
```

##### 更新智能体配置

```
PUT /api/v1/agent/agents/:id/config
Body:
  config: object

Response:
  success: boolean
  data: Agent
```

#### 3.2 任务管理

##### 创建智能体任务

```
POST /api/v1/agent/tasks
Body:
  agentId: string
  name: string
  type: string
  inputData: object
  priority?: string

Response:
  success: boolean
  data: AgentTask
```

##### 获取任务列表

```
GET /api/v1/agent/tasks
Query:
  - page: number
  - pageSize: number
  - agentId?: string
  - status?: string
  - priority?: string

Response:
  success: boolean
  data: PaginatedResponse&lt;AgentTask&gt;
```

##### 获取任务详情

```
GET /api/v1/agent/tasks/:id

Response:
  success: boolean
  data: AgentTask
```

##### 取消任务

```
POST /api/v1/agent/tasks/:id/cancel

Response:
  success: boolean
```

---

### 4. 内容创作API (`/api/v1/content`)

#### 4.1 热点识别

##### 获取热点列表

```
GET /api/v1/content/hotspots
Query:
  - page: number
  - pageSize: number
  - status?: string
  - startDate?: string
  - endDate?: string

Response:
  success: boolean
  data: PaginatedResponse&lt;Hotspot&gt;
```

##### 触发热点识别

```
POST /api/v1/content/hotspots/refresh

Response:
  success: boolean
  data: {
    taskId: string
  }
```

#### 4.2 内容管理

##### 获取内容列表

```
GET /api/v1/content/items
Query:
  - page: number
  - pageSize: number
  - type?: string
  - status?: string
  - hotspotId?: string

Response:
  success: boolean
  data: PaginatedResponse&lt;ContentItem&gt;
```

##### 创建内容

```
POST /api/v1/content/items
Body:
  title: string
  type: string
  content: object
  sourceHotspotId?: string

Response:
  success: boolean
  data: ContentItem
```

##### 生成内容

```
POST /api/v1/content/generate
Body:
  type: string
  hotspotId?: string
  config?: object

Response:
  success: boolean
  data: {
    taskId: string
  }
```

#### 4.3 播客管理

##### 获取播客列表

```
GET /api/v1/content/podcasts
Query:
  - page: number
  - pageSize: number
  - status?: string

Response:
  success: boolean
  data: PaginatedResponse&lt;Podcast&gt;
```

##### 创建播客

```
POST /api/v1/content/podcasts
Body:
  title: string
  description?: string

Response:
  success: boolean
  data: Podcast
```

---

### 5. 数据采集API (`/api/v1/collection`)

#### 5.1 公众号爬虫

##### 爬取单个公众号

```
POST /api/v1/collection/wechat/crawl
Body:
  mpId: string
  limit?: number
  forceUpdate?: boolean

Response:
  success: boolean
  data: {
    taskId: string
  }
```

##### 批量爬取公众号

```
POST /api/v1/collection/wechat/crawl-batch
Body:
  mpIds: string[]
  limitPerMp?: number

Response:
  success: boolean
  data: {
    taskId: string
    totalMps: number
  }
```

##### 获取爬取任务状态

```
GET /api/v1/collection/tasks/:taskId

Response:
  success: boolean
  data: {
    status: string
    progress: number
    result?: any
  }
```

#### 5.2 数据采集任务管理

##### 获取采集任务列表

```
GET /api/v1/collection/tasks
Query:
  - page: number
  - pageSize: number
  - dataSourceId?: string
  - status?: string

Response:
  success: boolean
  data: PaginatedResponse&lt;DataCollectionTask&gt;
```

##### 创建采集任务

```
POST /api/v1/collection/tasks
Body:
  dataSourceId: string
  name: string
  type: string
  config: object
  schedule?: object

Response:
  success: boolean
  data: DataCollectionTask
```

##### 执行采集任务

```
POST /api/v1/collection/tasks/:id/run

Response:
  success: boolean
  data: {
    taskId: string
  }
```

---

### 6. 估值API (`/api/v1/valuation`)

（保留主项目现有API）

##### 创建估值任务

```
POST /api/v1/valuation/tasks
Body:
  inputs: object

Response:
  success: boolean
  data: ValuationTask
```

##### 获取估值任务

```
GET /api/v1/valuation/tasks/:id

Response:
  success: boolean
  data: ValuationTask
```

---

## WebSocket API

### 实时更新

连接: `ws://your-server/ws`

#### 订阅任务进度

```json
{
  "action": "subscribe",
  "type": "task_progress",
  "taskId": "task-uuid"
}
```

#### 任务进度更新

```json
{
  "type": "task_update",
  "taskId": "task-uuid",
  "status": "running",
  "progress": 50,
  "message": "Processing..."
}
```

---

## 类型定义

### 基础类型

```typescript
interface BaseModel {
  id: string;
  createdAt: string;
  updatedAt: string;
}

interface TenantScoped extends BaseModel {
  tenantId: string;
}
```

### 知识管理类型

```typescript
interface Article extends TenantScoped {
  articleId?: string;
  title: string;
  author?: string;
  publishDate?: string;
  url: string;
  mpId?: string;
  mpName?: string;
  summary?: string;
  content?: string;
  rawContent?: string;
  contentLength: number;
  wordCount: number;
  readCount: number;
  likeCount: number;
  imageCount: number;
  categoryId?: string;
  status: string;
  contentHash?: string;
  sourceType: string;
  sourceRef?: string;
}

interface Tag extends TenantScoped {
  name: string;
  description?: string;
  usageCount: number;
}

interface Category extends TenantScoped {
  name: string;
  description?: string;
  parentId?: string;
  children?: Category[];
}

interface DataSource extends TenantScoped {
  name: string;
  type: string;
  config: object;
  status: string;
  lastSyncAt?: string;
  lastSyncStatus?: string;
  healthCheckInterval?: number;
  lastHealthCheckAt?: string;
  healthStatus?: string;
}
```

### 企业研究类型

```typescript
interface Company extends TenantScoped {
  name: string;
  normalizedName?: string;
  stockCode?: string;
  stockExchange?: string;
  businessScope?: string;
  registeredCapital?: string;
  establishmentDate?: string;
  legalRepresentative?: string;
  region?: string;
  industry?: string;
  parentCompanyName?: string;
  topShareholderName?: string;
  companyStatus?: string;
  businessInfoRaw?: object;
}

interface CompanyAnalysis extends TenantScoped {
  companyId: string;
  oneLineSummary?: string;
  matchedTechPath?: string;
  newTagCandidates?: string;
  status: string;
  sourceRow?: number;
  businessInfo?: object;
  techInfo?: object;
  marketInfo?: object;
  riskInfo?: object;
  sources?: object;
  maxRerankScore?: number;
  usedDocCount?: number;
  weakEvidence: boolean;
  processingTimeMs?: number;
  llmTokensUsed?: number;
  errorMessage?: string;
}
```

### 智能体类型

```typescript
interface Agent extends TenantScoped {
  name: string;
  type: string;
  description?: string;
  config: object;
  status: string;
  version?: string;
}

interface AgentTask extends TenantScoped {
  agentId: string;
  name: string;
  type: string;
  inputData: object;
  resultData?: object;
  status: string;
  priority: string;
  startedAt?: string;
  completedAt?: string;
  processingTimeMs?: number;
  errorMessage?: string;
  metadata?: object;
  parentTaskId?: string;
}
```

### 内容创作类型

```typescript
interface Hotspot extends TenantScoped {
  title: string;
  summary?: string;
  keywords?: string[];
  articles?: object;
  clusterId?: string;
  trendScore?: number;
  sourceCount: number;
  firstDetectedAt?: string;
  lastSeenAt?: string;
  status: string;
}

interface ContentItem extends TenantScoped {
  title: string;
  type: string;
  content: object;
  status: string;
  sourceHotspotId?: string;
  agentTaskId?: string;
}

interface Podcast extends TenantScoped {
  title: string;
  description?: string;
  script?: object;
  audioUrl?: string;
  durationSeconds?: number;
  status: string;
  agentTaskId?: string;
}
```

### 数据采集类型

```typescript
interface DataCollectionTask extends TenantScoped {
  dataSourceId: string;
  name: string;
  type: string;
  config: object;
  schedule?: object;
  status: string;
  startedAt?: string;
  completedAt?: string;
  progress: number;
  totalItems: number;
  processedItems: number;
  failedItems: number;
  errorMessage?: string;
  resultSummary?: object;
}
```

---

## 注意事项

1. 所有时间格式使用 ISO 8601 标准 (UTC)
2. 所有金额使用最小单位存储（如分）
3. 分页参数默认值：page=1, pageSize=20
4. 所有API需要认证（除了健康检查等公开接口）
5. 上传文件大小限制为 10MB
6. WebSocket连接需要在握手时传递认证token
