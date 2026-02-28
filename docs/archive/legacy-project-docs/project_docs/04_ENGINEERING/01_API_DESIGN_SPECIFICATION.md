# 生物医药AI原生智能平台：API设计规范

**文档状态**: 草稿
**版本**: 1.0
**作者**: Manus AI
**日期**: 2026年02月23日

---

## 1. 设计原则

为了确保平台各微服务之间的通信高效、统一、可预测，所有对外暴露的RESTful API必须严格遵循以下设计原则：

- **RESTful**: 严格遵循REST（Representational State Transfer）架构风格。API应是无状态的，并且面向资源进行设计。
- **JSON API规范**: 请求体和响应体统一使用`application/json`格式，并遵循统一的结构规范。
- **清晰的边界**: API网关是所有外部请求的唯一入口，任何服务都不得绕过网关直接对外暴露接口。
- **开发者友好**: API应具备良好的自描述性。得益于FastAPI，所有服务都将自动生成并暴露交互式的OpenAPI (Swagger)文档。

---

## 2. URL与命名规范

- **版本化**: 所有API都必须在URL中包含版本号，格式为`/api/v{n}/`，例如`/api/v1/...`。这有助于未来的平滑升级。
- **资源导向**: URL应表示资源，而不是操作。使用名词复数形式来表示资源集合。
  - **Good**: `/api/v1/drugs`, `/api/v1/companies`
  - **Bad**: `/api/v1/getAllDrugs`, `/api/v1/createCompany`
- **层级关系**: 使用路径来表示资源之间的层级关系。
  - 例如，获取某公司下的所有研发管线：`GET /api/v1/companies/123/pipelines`
- **命名风格**: URL路径全部使用小写字母，并用连字符`-`分隔单词（kebab-case），尽管在我们的场景中更常见的是单个名词。

---

## 3. HTTP方法使用规范

严格按照HTTP方法的语义来对资源进行操作。

| 方法     | 操作              | 描述                                           |
| -------- | ----------------- | ---------------------------------------------- |
| `GET`    | 读取 (Read)       | 从服务器获取一个或多个资源。是安全的、幂等的。 |
| `POST`   | 创建 (Create)     | 在服务器上创建一个新资源。不是幂等的。         |
| `PUT`    | 完全更新 (Update) | 用请求中的数据完全替换目标资源。是幂等的。     |
| `PATCH`  | 部分更新 (Update) | 对目标资源进行部分修改。不是幂等的。           |
| `DELETE` | 删除 (Delete)     | 从服务器删除一个资源。是幂等的。               |

---

## 4. 认证与授权

- **认证机制**: 所有需要认证的API端点，都必须通过API网关进行统一的JWT (JSON Web Token) 认证。
- **令牌传递**: 客户端必须在每个请求的`Authorization`头中携带JWT，格式为`Bearer <token>`。
- **授权**: API网关在解析JWT后，会将用户的角色和权限信息注入到转发给下游服务的请求头中。下游服务根据这些信息执行各自的授权逻辑（RBAC）。

---

## 5. 标准响应格式

为了让客户端（尤其是前端）能以统一的方式处理响应和错误，所有API的响应体都必须遵循以下结构。

### 5.1 成功响应 (`2xx`)

```json
{
  "code": 0,
  "message": "Success",
  "data": { ... } // or [ ... ]
}
```

- `code`: 业务状态码，`0`代表成功。
- `message`: 描述信息，默认为`"Success"`。
- `data`: 实际返回的数据负载。对于单个资源，是一个对象；对于资源集合，是一个数组。

### 5.2 失败响应 (`4xx` or `5xx`)

```json
{
  "code": 40401, // 业务错误码
  "message": "Resource not found: Company with id 123 does not exist.",
  "data": null
}
```

- `code`: 业务错误码，一个唯一的、可供客户端识别的数字。例如，`40401`代表“资源未找到”。
- `message`: 对错误的详细、可读的描述。
- `data`: 失败时，此字段为`null`。

---

## 6. 集合资源的处理 (分页、排序、过滤)

对于返回资源集合的`GET`请求（如`/api/v1/drugs`），必须支持统一的分页、排序和过滤参数。

### 6.1 分页 (Pagination)

使用基于偏移量和限制数量的分页参数。

- `offset`: 偏移量，从第几个资源开始返回。默认为`0`。
- `limit`: 限制数量，本次请求最多返回多少个资源。默认为`20`，最大不超过`100`。

**示例**: `GET /api/v1/drugs?offset=20&limit=10` (获取第21到30个药物)

成功响应中应包含分页信息：

```json
{
  "code": 0,
  "message": "Success",
  "data": {
    "items": [ ... ], // 当前页的资源列表
    "total": 1234,    // 资源总数
    "offset": 20,
    "limit": 10
  }
}
```

### 6.2 排序 (Sorting)

- `sort`: 指定排序字段，默认为`id`或`created_at`。
- `order`: 指定排序方向，`asc`（升序）或`desc`（降序），默认为`desc`。

**示例**: `GET /api/v1/drugs?sort=name&order=asc` (按药物名称升序排序)

### 6.3 过滤 (Filtering)

- 允许根据资源的特定字段进行过滤，参数名即字段名。

**示例**: `GET /api/v1/pipelines?company_id=123&phase=PHASE_II` (获取123号公司的所有II期临床管线)

---

## 7. HTTP状态码使用规范

合理使用HTTP状态码来反映操作的结果。

| 范围  | 含义           | 常用状态码                                                                                          |
| ----- | -------------- | --------------------------------------------------------------------------------------------------- |
| `2xx` | **成功**       | `200 OK`, `201 Created`, `204 No Content`                                                           |
| `4xx` | **客户端错误** | `400 Bad Request`, `401 Unauthorized`, `403 Forbidden`, `404 Not Found`, `422 Unprocessable Entity` |
| `5xx` | **服务器错误** | `500 Internal Server Error`, `502 Bad Gateway`, `503 Service Unavailable`                           |

---

## 6. 核心服务API端点定义 (v1.0)

以下是v1.0阶段核心微服务需要暴露给API网关的具体端点定义。所有请求和响应体均为JSON格式。

### 6.1 用户与权限中心 (uac-svc)

- **POST** `/api/v1/auth/register`
  - **描述**: 用户注册。
  - **请求体**: `{ "email": "user@example.com", "password": "string", "name": "string" }`
  - **响应体 (201)**: `{ "id": "uuid", "email": "user@example.com", "name": "string" }`

- **POST** `/api/v1/auth/login`
  - **描述**: 用户登录。
  - **请求体**: `{ "email": "user@example.com", "password": "string" }`
  - **响应体 (200)**: `{ "access_token": "string (jwt)", "refresh_token": "string (jwt)" }`

- **POST** `/api/v1/auth/refresh-token`
  - **描述**: 使用刷新令牌获取新的访问令牌。
  - **请求体**: `{ "refresh_token": "string (jwt)" }`
  - **响应体 (200)**: `{ "access_token": "string (jwt)" }`

### 6.2 统一知识服务 (knowledge-api)

- **GET** `/api/v1/knowledge/search`
  - **描述**: 统一知识检索。
  - **查询参数**:
    - `q` (string, required): 搜索关键词。
    - `type` (string, optional): 文档类型, e.g., 'drug', 'company', 'trial'。
    - `limit` (int, optional, default: 20): 返回结果数量。
    - `offset` (int, optional, default: 0): 分页偏移量。
  - **响应体 (200)**:
    ```json
    {
      "total": 123,
      "results": [
        {
          "id": "uuid",
          "document_type": "drug",
          "title": "Paxlovid",
          "snippet": "... a new drug named Paxlovid ...",
          "source_url": "http://..."
        }
      ]
    }
    ```

- **GET** `/api/v1/knowledge/graph`
  - **描述**: 获取知识图谱的子图。
  - **查询参数**:
    - `entity_ids` (string, required): 中心实体的UUID列表，逗号分隔。
    - `depth` (int, optional, default: 1): 探索深度。
  - **响应体 (200)**:
    ```json
    {
      "nodes": [
        { "id": "uuid", "label": "Company", "properties": { "name": "Pfizer" } }
      ],
      "edges": [
        { "from": "uuid1", "to": "uuid2", "type": "DEVELOPS", "properties": {} }
      ]
    }
    ```

- **GET** `/api/v1/knowledge/drugs/{id}`
  - **描述**: 获取单个药物的详细信息。
  - **响应体 (200)**: `{ "id": "uuid", "primary_name": "string", ... }`

### 6.3 智能估值服务 (valuation-svc)

- **POST** `/api/v1/valuation/projects`
  - **描述**: 创建一个新的估值项目。
  - **请求体**: `{ "project_name": "string", "drug_id": "uuid" }`
  - **响应体 (201)**: `{ "id": "uuid", "project_name": "string", ... }`

- **GET** `/api/v1/valuation/projects`
  - **描述**: 获取当前用户的所有估值项目列表。
  - **响应体 (200)**: `[ { "id": "uuid", "project_name": "string", ... } ]`

- **GET** `/api/v1/valuation/projects/{id}`
  - **描述**: 获取单个估值项目的详细信息，包括所有参数。
  - **响应体 (200)**: `{ "id": "uuid", ..., "parameters": { "market_size": 1000000, ... } }`

- **PUT** `/api/v1/valuation/projects/{id}/parameters`
  - **描述**: 更新估值项目的一批参数。
  - **请求体**: `{ "market_size": 1200000, "clinical_phase2_success_rate": 0.65 }`
  - **响应体 (200)**: `{ "id": "uuid", ..., "parameters": { ... } }`

- **GET** `/api/v1/valuation/projects/{id}/suggestions`
  - **描述**: 获取某个参数的AI建议值。
  - **查询参数**: `param_key` (string, required): e.g., 'clinical_phase2_success_rate'。
  - **响应体 (200)**:
    ```json
    {
      "suggestions": [
        {
          "value": 0.62,
          "source": "Historical data for similar drugs",
          "confidence": "high"
        },
        {
          "value": 0.7,
          "source": "Expert opinion from Nature Reviews",
          "confidence": "medium"
        }
      ]
    }
    ```
