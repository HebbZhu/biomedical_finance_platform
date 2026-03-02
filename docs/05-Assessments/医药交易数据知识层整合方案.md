# 医药交易数据知识层整合方案

**版本**: 1.0
**日期**: 2026-02-29
**作者**: Manus AI

---

## 1. 数据洞察与整合策略

经过对医药魔方交易数据的深度分析，我们得出以下关键洞察，这些洞察将指导我们的整合策略：

1.  **交易为核心，项目为资产**：数据以“交易 (Deal)”为核心实体。每一笔交易可能涉及一个或多个“交易标的 (Deal Asset)”，即具体的药品、技术平台等。在提供的Excel中，这两者被合并到了一行，交易信息完整，但具体的项目（靶点、疾病等）信息缺失，需要从其他数据源（如药品库）进行补全。
2.  **多对多关系是关键**：一笔交易可以涉及多个“转让方”和多个“交易标的”。这是知识图谱建模的核心。
3.  **丰富的分类标签**：“交易类型”、“热门标签”、“受让方类型”等字段为交易提供了丰富的分类维度，是进行统计分析和模式发现的基础。

**核心整合策略**：我们将以“交易”为中心，创建一个新的 `Deal` 节点，并将其与已有的 `Company` 和 `Drug` (或新建的 `Asset`) 节点连接起来，形成一个“公司-交易-资产”的完整图谱网络。

---

## 2. 知识图谱 Schema 扩展设计

### 2.1. 节点 (Nodes) 定义

| 节点标签 | 类型 | 关键属性 (Properties) | 备注 |
|---|---|---|---|
| `Company` | **扩展** | `companyType` (新增: Top20 MNC, NewCo) | `companyType` 属性用于标记公司类型 |
| `Drug` / `Asset` | **扩展/新建** | `name`, `targets`, `diseases`, `moa` | `name` 作为唯一标识。建议使用 `Asset` 涵盖更广的交易标的。 |
| `Deal` | **新建** | `dealId` (内部生成), `name`, `date`, `totalValue`, `upfrontPayment`, `milestonePayment`, `status`, `type1`, `type2`, `tags` | `dealId` 作为唯一标识，存储交易的核心信息。 |
| `DiseaseArea` | **新建** | `name` | 存储疾病领域，如“肿瘤”、“免疫性疾病” |

### 2.2. 关系 (Relationships) 定义

| 起始节点 | 关系类型 | 目标节点 | 关键属性 | 备注 |
|---|---|---|---|---|
| `Company` | `SELLS_IN` | `Deal` | `role: 'Licensor'` | 转让方 |
| `Company` | `BUYS_IN` | `Deal` | `role: 'Licensee'` | 受让方 |
| `Deal` | `INCLUDES_ASSET` | `Asset` | `equityInfo` (权益信息) | 交易包含的资产 |
| `Asset` | `TARGETS` | `Target` | - | 资产关联的靶点 |
| `Asset` | `TREATS` | `DiseaseArea` | - | 资产关联的疾病领域 |

---

## 3. 字段解析与转换 (Transform) 核心规则

ETL 过程的重点在于解析多值字段和识别不同的实体。

| 字段名 | 解析策略与代码逻辑 | 目标节点/关系 |
|---|---|---|
| **交易名称, 交易时间, 金额...** | **直接映射**：简单字段直接赋值给 `Deal` 节点的属性。 | `Deal` |
| **转让方, 受让方** | **多值分割与实体链接**：
```python
# 转让方可能包含 ";" 或 "、"
licensors = re.split(r'[;、]', seller_str)
# 受让方需要提取括号内的类型
buyer_match = re.match(r'(.+?)(?:\((.+?)\))?$', buyer_str)
if buyer_match:
    buyer_name, buyer_type = buyer_match.groups()
``` | `Company`, `SELLS_IN`, `BUYS_IN` |
| **项目名称** | **多值分割**：`assets = project_name_str.split(';')` | `Asset`, `INCLUDES_ASSET` |
| **交易类型一, 热门标签** | **多值分割**：`tags = type1_str.split(';')`。这些作为 `Deal` 节点的 `tags` 或 `type1` 属性。 | `Deal` (属性) |
| **靶点, 疾病, 疾病领域, 药理类型** | **多值分割与实体链接**：这些字段在当前数据中为空，但在整合流程中需设计好。当数据补全后，通过分割字符串创建或链接到 `Target`, `DiseaseArea` 等节点。 | `Asset`, `TARGETS`, `TREATS` |

---

## 4. ETL (Extract, Transform, Load) 实施计划

### 4.1. Extract & Transform: 数据解析器

1.  **位置**: `storage-service/app/etl/pharma_deal_processor.py`
2.  **功能**: 创建 `PharmaDealProcessor` 类，负责读取 Excel 文件，并按行解析数据。每一行都会生成一个包含 `deal`, `licensors`, `licensees`, `assets` 等键的结构化字典。

### 4.2. Load: Neo4j 加载器

加载逻辑需严格遵循“先实体，后关系”的原则，并使用 `MERGE` 保证幂等性。

**关键 Cypher 查询片段**:

```cypher
// 1. 创建/更新 Deal 节点
MERGE (d:Deal {name: $deal.name, date: $deal.date})
ON CREATE SET d = $deal, d.createdAt = timestamp()
ON MATCH SET d += $deal, d.updatedAt = timestamp()

// 2. 批量处理转让方 (Licensors)
UNWIND $licensors as licensor_name
MERGE (c:Company {name: licensor_name})
MERGE (c)-[:SELLS_IN {role: 'Licensor'}]->(d)

// 3. 处理受让方 (Licensee)
MERGE (c_buyer:Company {name: $licensee.name})
ON CREATE SET c_buyer.companyType = $licensee.type
MERGE (c_buyer)-[:BUYS_IN {role: 'Licensee'}]->(d)

// 4. 批量处理交易资产
UNWIND $assets as asset_name
MERGE (a:Asset {name: asset_name})
MERGE (d)-[:INCLUDES_ASSET]->(a)
```

---

## 5. 数据治理与后续步骤

### 5.1. 数据治理

1.  **数据源标识**: 所有节点和关系添加 `source: 'NextPharma'` 属性。
2.  **实体对齐 (Entity Alignment)**：
    *   **公司对齐**: “转让方/受让方”的名称需要与工商信息整合进来的 `Company` 节点进行对齐。优先使用“统一社会信用代码”作为桥梁，如果不行，则使用公司名称进行模糊匹配和人工审核。
    *   **资产对齐**: “项目名称”需要与公司已有的药品管线、技术平台等资产进行对齐。
3.  **数据补全策略**: 当前数据中项目相关的详细信息（靶点、疾病等）缺失。ETL流程需要增加一个**补全步骤**：在解析出“项目名称”后，应立即查询内部药品数据库或外部API，获取该项目的详细信息，然后再进行加载。

### 5.2. 后续步骤

1.  **开发ETL脚本**: 根据本方案，在 `storage-service` 中开发 `pharma_deal_processor.py` 和相应的加载逻辑。
2.  **历史数据导入**: 执行一次性的历史数据导入任务，将提供的 Excel 文件内容全部加载到知识图谱中。
3.  **建立增量更新机制**: 与医药魔方沟通，确定是否有API或定期数据推送服务，以实现交易数据的增量更新。

这份方案为你提供了一个从数据分析到图谱构建的完整路线图。核心挑战在于**实体对齐**和**数据补全**，这需要将交易数据与其他数据源（如公司库、药品库）进行联动。
