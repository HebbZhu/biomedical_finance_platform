# 工商信息API知识层整合开发方案

**版本**: 2.0
**日期**: 2026-02-28
**作者**: Manus AI

---

## 1. 项目概述与目标

本文档旨在提供一个完整的、可执行的开发方案，用于将第三方工商信息API的数据全面整合到现有的生物医药知识图谱中。方案的核心是**将API返回的扁平化企业数据深度解析并“图谱化”**，从而极大地丰富 `Company` 实体的维度，构建企业360度全景视图，并为下游的风险预警、机会发现、智能招商等应用提供坚实的数据基础。

**关键修正**: 本方案已包含针对API数据源中“股东持股比例”字段数值错误的修正规则（**乘以100**）。

---

## 2. 知识图谱 Schema 扩展设计

为容纳工商信息，需对现有 Neo4j Schema 进行如下扩展：

### 2.1. 节点 (Nodes) 定义

| 节点标签 | 类型 | 关键属性 (Properties) | 备注 |
|---|---|---|---|
| `Company` | **扩展** | `creditCode`, `status`, `companyType`, `foundDate`, `regCapital`, `address`, `industry`, `scope`, `regAuthority` | `creditCode` 作为唯一标识 |
| `Person` | **扩展/新建** | `name`, `personId` (内部生成) | `name` 作为唯一标识（暂定） |
| `Shareholder` | **新建** | `name`, `shareholderType` | `name` 作为唯一标识 |
| `LegalCase` | **新建** | `caseId` (内部生成), `caseType`, `caseCode`, `court`, `publishDate`, `details` | 存储行政处罚、失信、执行等信息 |
| `License` | **新建** | `licenseId` (内部生成), `licenseName`, `issueDate`, `endDate` | 存储行政许可信息 |
| `ChangeEvent` | **新建** | `eventId` (内部生成), `changeField`, `before`, `after`, `changeDate` | 存储公司变更历史 |
| `Branch` | **新建** | `creditCode`, `name`, `legalPerson` | 存储分支机构信息 |

### 2.2. 关系 (Relationships) 定义

| 起始节点 | 关系类型 | 目标节点 | 关键属性 | 备注 |
|---|---|---|---|---|
| `Company` | `HAS_LEGAL_REPRESENTATIVE` | `Person` | - | 法定代表人 |
| `Person` | `WORKS_FOR` | `Company` | `position` (职位) | 高管任职 |
| `Shareholder` | `HOLDS_SHARES_IN` | `Company` | `percentage`, `amount` | 股东持股 |
| `Company` | `HAS_LEGAL_CASE` | `LegalCase` | - | 公司涉诉 |
| `Company` | `HAS_LICENSE` | `License` | - | 持有许可 |
| `Company` | `HAS_CHANGE_EVENT` | `ChangeEvent` | - | 发生变更 |
| `Company` | `HAS_BRANCH` | `Branch` | - | 拥有分支机构 |
| `Company` | `USED_NAME` | - | `name` (字符串) | 存储曾用名 |

---

## 3. 字段解析与转换 (Transform) 核心规则

这是整合工作的核心。所有解析逻辑应在 `storage-service` 的 `CompanyDataProcessor` 中实现。对于API返回的半结构化字符串，**严禁使用 `eval`**，应优先使用 `ast.literal_eval` 或正则表达式。

| 字段名 | 解析策略与代码逻辑 | 目标节点/关系 |
|---|---|---|
| **企业名称, 统一社会信用代码, ...** | **直接映射**：简单字段直接赋值给 `Company` 节点的属性。 | `Company` |
| **股东信息详情** | **正则解析 + 关键修正**：
```python
# 示例: '郭玉 0.100000% 5.0万元(自然人股东) | ...'
import re
shareholders = []
pattern = re.compile(r"(.*?)\s+([\d.]+)%\s+(.*?)\((.*?)\)")
for part in details_str.split(" | "):
    match = pattern.match(part.strip())
    if match:
        name, pct_str, amount, s_type = match.groups()
        # 关键修正：API数据错误，需乘以100
        percentage = float(pct_str) * 100 
        shareholders.append({
            "name": name.strip(),
            "percentage": percentage,
            "amount": amount.strip(),
            "type": s_type.strip()
        })
``` | `Shareholder`, `HOLDS_SHARES_IN` |
| **人员信息详情** | **正则解析**：
```python
# 示例: '李胜(经理,董事,财务负责人) | 郭玉(监事)'
pattern = re.compile(r"(.*?)\((.*?)\)")
# ... 循环解析 ...
``` | `Person`, `WORKS_FOR` |
| **变更记录详情, 行政处罚详情, 失信信息详情, 执行信息详情, 分支机构详情, 动产抵押详情, 纳税信息详情, 抽查检查详情** | **JSON字符串列表解析**：这些字段是 `|` 分隔的伪JSON对象字符串。
```python
import ast
items = []
for item_str in details_str.split(" | "):
    try:
        # ast.literal_eval 比 eval 安全得多
        item_dict = ast.literal_eval(item_str.strip())
        items.append(item_dict)
    except (ValueError, SyntaxError):
        # 处理非字典格式的脏数据，如'行政许可详情'中的简单文本
        items.append({"name": item_str.strip()})
``` | `ChangeEvent`, `LegalCase`, `Branch`, ... |
| **曾用名详情** | **简单分割**：`details_str.split(" | ")` | `Company.usedNames` (属性) |
| **行政许可详情** | **混合内容解析**：同上，使用 `try-except` 块处理，因为其内容可能是伪JSON和纯文本混合。 | `License` |

---

## 4. ETL (Extract, Transform, Load) 实施计划

### 4.1. Extract: API 客户端

1.  **位置**: `storage-service/app/clients/aliyun_market_client.py`
2.  **功能**: 封装一个 `async def get_company_data(company_name: str)` 方法，负责处理 HTTP 请求、签名认证和错误处理。AppCode 从 `settings` 读取。

### 4.2. Transform: 数据处理器

1.  **位置**: `storage-service/app/etl/company_data_processor.py`
2.  **核心类**: `CompanyDataProcessor`，包含一个主 `parse` 方法和多个私有的 `_parse_...` 方法，严格按照第3节的规则实现对每个字段的解析。

### 4.3. Load: Neo4j 加载器

1.  **位置**: `storage-service/app/etl/loader.py` (扩展现有功能)
2.  **核心逻辑**: 必须使用 `MERGE` 和 `UNWIND` 实现幂等性写入，确保数据可重复执行而不会产生冗余。

**关键 Cypher 查询片段**:

```cypher
// 1. 创建/更新公司
MERGE (c:Company {creditCode: $company.creditCode})
ON CREATE SET c = $company, c.createdAt = timestamp()
ON MATCH SET c += $company, c.updatedAt = timestamp()

// 2. 批量处理股东 (使用 UNWIND 提高性能)
UNWIND $shareholders as shareholder
MERGE (sh:Shareholder {name: shareholder.name})
ON CREATE SET sh.type = shareholder.type
MERGE (sh)-[r:HOLDS_SHARES_IN]->(c)
ON CREATE SET r.percentage = shareholder.percentage, r.amount = shareholder.amount, r.createdAt = timestamp()
ON MATCH SET r.percentage = shareholder.percentage, r.amount = shareholder.amount, r.updatedAt = timestamp()

// 3. 批量处理变更记录
UNWIND $change_events as event
CREATE (ev:ChangeEvent {eventId: apoc.create.uuid()}) // 使用apoc生成唯一ID
SET ev += event
MERGE (c)-[:HAS_CHANGE_EVENT]->(ev)
```

---

## 5. 数据治理与测试

### 5.1. 数据治理规则

1.  **数据源标识**: 所有通过此API创建/更新的节点和关系，都应添加属性 `source: 'aliyun_market'`。
2.  **数据质量校验**: 在 `CompanyDataProcessor` 中加入校验逻辑，例如：
    *   **股东比例校验**: 解析完所有股东后，`assert abs(sum(s['percentage'] for s in shareholders) - 100.0) < 0.1`，确保总和约为100%。
    *   **关键字段非空**: `creditCode` 和 `name` 不能为空。
3.  **更新策略**: 建立缓存机制。对同一家公司，24小时内不再重复调用API，直接使用知识图谱中的数据。超过24小时后，再次查询时触发后台更新任务。

### 5.2. 测试计划

1.  **单元测试**: 针对 `CompanyDataProcessor` 中的每一个 `_parse_...` 方法编写单元测试，提供各种格式的输入字符串（包括正常、异常、边界情况），断言其解析结果的正确性。
2.  **集成测试**: 编写一个完整的集成测试，覆盖从“调用API -> 解析 -> 存入Neo4j”的全流程。测试结束后，查询图数据库，验证节点和关系是否按预期创建。
3.  **回归测试**: 将本次发现的“股东比例”问题作为一个永久的回归测试用例，确保未来的代码修改不会破坏此修正规则。

---

## 6. 部署与排期

| 阶段 | 任务 | 负责人 | 预计工时 |
|---|---|---|---|
| **阶段一: 开发** | 4.1. API客户端封装 | 后端工程师 | 0.5 天 |
| | 4.2. 数据解析器开发 (核心) | 后端工程师 | 2.5 天 |
| | 4.3. Neo4j加载逻辑开发 | 后端工程师 | 1 天 |
| **阶段二: 测试** | 5.2. 单元测试与集成测试 | 后端/测试工程师 | 2 天 |
| **阶段三: 部署** | 部署 `storage-service` 新版本 | DevOps | 0.5 天 |
| **总计** | | | **6.5 人日** |
