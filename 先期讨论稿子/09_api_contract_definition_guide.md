'''
# API契约定义与协作指南 (v1.0)

**文档目标**: 本指南旨在建立一个标准的、基于OpenAPI规范的“API优先”开发流程。通过预先定义API契约，我们可以实现前后端并行开发，自动生成客户端代码和API文档，并确保接口的一致性和稳定性。

**核心工具**: 
- **规范**: OpenAPI Specification (OAS) 3.0
- **语言**: YAML
- **编辑器**: VS Code with OpenAPI (Swagger) plugin, or Swagger Editor online
- **集成**: FastAPI (自动生成交互式文档)

---

## 第一步：理解“API优先”工作流

传统的开发模式是后端先实现API，然后前端再根据实现进行调用。这种模式的缺点是：
1.  **阻塞**: 前端必须等待后端完成。
2.  **沟通成本高**: 接口的变更依赖于人工沟通和文档更新，容易出错。

“API优先”工作流颠覆了这个过程：

1.  **定义 (Define)**: 首先，我们共同编写一份机器可读的`openapi.yaml`文件，这份文件就是API的“法律”。
2.  **对齐 (Align)**: 基于这份文件，前后端就接口的格式、参数、返回达成共识。
3.  **开发 (Develop)**: 
    - **后端**: 使用FastAPI等框架，可以基于此文件快速实现API的骨架。
    - **前端**: 可以使用工具（如`openapi-typescript-codegen`）从此文件自动生成类型安全的客户端调用代码和mock server。
4.  **测试 (Test)**: 可以自动生成API的测试用例。

**最终结果**: 开发过程从串行变为并行，沟通效率极大提升，接口的准确性由机器保证。

---

## 第二步：创建`openapi.yaml`文件

在项目的根目录下，创建一个名为`openapi.yaml`的文件。这将是我们项目中所有API的“唯一事实来源”。

```yaml
openapi: 3.0.3
info:
  title: BioPharm Valuation Engine API
  description: >-
    The official API documentation for the BioPharm Valuation Engine.
    This API provides services for data acquisition, financial modeling, 
    and report generation for biopharmaceutical asset valuation.
  version: 1.0.0

servers:
  - url: http://localhost:8000/api/v1
    description: Local Development Server

paths:
  # 这是我们定义的第一个，也是最重要的端点
  /report/{reportId}/snapshot:
    get:
      tags:
        - Reporting
      summary: Get the Project Snapshot data
      description: >-
        Retrieves all necessary data to render the 'Project Snapshot' 
        (一图读懂) module for a given valuation report.
      operationId: getProjectSnapshot
      parameters:
        - name: reportId
          in: path
          required: true
          description: The unique identifier of the valuation report.
          schema:
            type: string
            format: uuid
      responses:
        '200':
          description: Successful retrieval of snapshot data.
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/ProjectSnapshotResponse'
        '404':
          description: Report not found.
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/ErrorResponse'

components:
  schemas:
    # 核心响应模型：项目快照
    ProjectSnapshotResponse:
      type: object
      properties:
        thePrize:
          $ref: '#/components/schemas/ThePrizeComponent'
        theUncertainty:
          $ref: '#/components/schemas/TheUncertaintyComponent'
        valueDrivers:
          $ref: '#/components/schemas/ValueDriversComponent'
        risksAndMilestones:
          $ref: '#/components/schemas/RisksAndMilestonesComponent'
        theJourney:
          $ref: '#/components/schemas/TheJourneyComponent'

    # 组件1: 核心价值结论
    ThePrizeComponent:
      type: object
      properties:
        rnpv: 
          type: number
          format: double
          description: Risk-adjusted Net Present Value in millions USD.
          example: 850.5
        peakSales: 
          type: number
          format: double
          description: Estimated peak sales in millions USD.
          example: 1200.0
        yearToPeak: 
          type: integer
          description: The year in which peak sales are expected to be achieved.
          example: 2032

    # 组件2: 估值概率分布
    TheUncertaintyComponent:
      type: object
      description: Data for the valuation probability distribution histogram.
      properties:
        mean: 
          type: number
          example: 850.5
        p10: 
          type: number
          example: 500.0
        p90: 
          type: number
          example: 1200.0
        # MVP阶段，后端直接返回图片URL
        chartUrl: 
          type: string
          format: uri
          description: URL to the pre-rendered histogram image.
          example: "/static/charts/uncertainty_hist_report123.png"

    # 组件3 & 4: 价值驱动与风险 (通用结构)
    SensitivityItem:
      type: object
      properties:
        label: 
          type: string
          description: The name of the parameter or risk event.
          example: "Market Share"
        valueChange: 
          type: number
          description: The impact on rNPV in millions USD (positive for drivers, negative for risks).
          example: 250.0
        probability: 
          type: number
          format: float
          description: (For risks only) The probability of the risk event occurring.
          example: 0.25

    ValueDriversComponent:
      type: object
      properties:
        chartUrl: 
          type: string
          format: uri
          description: URL to the pre-rendered tornado chart image.
        drivers:
          type: array
          items:
            $ref: '#/components/schemas/SensitivityItem'

    RisksAndMilestonesComponent:
      type: object
      properties:
        chartUrl: 
          type: string
          format: uri
        risks:
          type: array
          items:
            $ref: '#/components/schemas/SensitivityItem'

    # 组件5: 价值实现之旅
    TheJourneyComponent:
      type: object
      properties:
        chartUrl: 
          type: string
          format: uri
          description: URL to the pre-rendered journey area chart image.

    # 通用错误响应
    ErrorResponse:
      type: object
      properties:
        code: 
          type: integer
          example: 40401
        message: 
          type: string
          example: "Report with the specified ID was not found."
```

---

## 第三步：集成到开发工作流

1.  **后端 (FastAPI)**:
    FastAPI可以原生读取OpenAPI文件并自动生成交互式文档。

    在`backend/app/main.py`中：

    ```python
    from fastapi import FastAPI
    import yaml

    # 从文件中加载OpenAPI定义
    with open("../openapi.yaml", "r") as f:
        openapi_spec = yaml.safe_load(f)

    # 将其传递给FastAPI实例
    app = FastAPI(openapi_spec=openapi_spec)

    # ... 在这里实现你的API逻辑 ...
    ```

    现在，当您启动后端服务并访问`http://localhost:8000/docs`时，您将看到一个完全由`openapi.yaml`文件定义的、漂亮的、可交互的Swagger UI文档。

2.  **前端 (React/TypeScript)**:
    前端团队不再需要手动编写API调用函数。他们可以使用代码生成器。

    ```bash
    # 安装代码生成器
    npm install -D openapi-typescript-codegen

    # 在package.json中添加一个脚本
    # "scripts": {
    #   "generate-api": "openapi-typescript-codegen --input ./openapi.yaml --output ./src/generated/api --client axios"
    # }

    # 运行生成命令
    npm run generate-api
    ```

    这将在`src/generated/api`目录下生成所有必要的TypeScript类型和可以直接调用的API服务函数。例如，可能会生成一个`ReportingService.getProjectSnapshot(...)`函数，它已经拥有了完整的类型定义，包括参数和返回值。

---

## 第四步：维护与迭代

**唯一规则**: **`openapi.yaml`是唯一的事实来源**。

- **当需要修改API时**: **永远先修改`openapi.yaml`文件**。
- **修改后**: 
    - 提交`openapi.yaml`的变更到Git。
    - 后端开发者根据新的规范调整实现。
    - 前端开发者重新运行`npm run generate-api`来更新客户端代码。

**结论**: 通过将`openapi.yaml`作为项目的核心资产进行管理，我们建立了一个健壮、高效、可扩展的API开发流程。它将沟通成本降至最低，将接口的准确性提升至最高，是现代软件工程团队的必备实践。
'''
