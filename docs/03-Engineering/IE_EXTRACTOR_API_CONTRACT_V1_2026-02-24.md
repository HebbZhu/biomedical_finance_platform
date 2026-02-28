# IE 抽取引擎 API 契约 v1（2026-02-24）

## 1. 设计原则

1. 输出必须结构化且可追溯。
2. `research` 与 `disclosure` 使用同一引擎，不同策略开关。
3. 披露模式强制证据字段；缺失即失败。

## 2. 统一请求头

- `X-Trace-Id`: string, 必填
- `X-Tenant-Id`: string, 必填
- `Content-Type: application/json`

## 3. 健康检查

### `GET /healthz`

返回：

```json
{
  "status": "ok",
  "service": "ie-extractor",
  "model_version": "uie-biomed-v1",
  "uptime_sec": 10234
}
```

## 4. 统一抽取接口

### `POST /v1/extract`

请求：

```json
{
  "mode": "research",
  "language": "zh",
  "task_types": ["ner", "re", "ee"],
  "items": [
    {
      "item_id": "doc_001",
      "title": "示例标题",
      "text": "原始文本",
      "source_type": "wechat",
      "source_ref": "mp://abc123",
      "source_url": "https://example.com/a",
      "published_at": "2026-02-24T08:00:00.000Z"
    }
  ],
  "constraints": {
    "entity_types": [
      "company",
      "drug",
      "indication",
      "clinical_trial",
      "transaction"
    ],
    "relation_types": [
      "owns_pipeline",
      "targets",
      "treats",
      "invests_in",
      "located_in"
    ],
    "event_types": [
      "regulatory_event",
      "financing_event",
      "trial_progress_event"
    ]
  },
  "options": {
    "max_entities_per_item": 200,
    "max_relations_per_item": 300,
    "return_token_offsets": true
  }
}
```

响应：

```json
{
  "trace_id": "3fefb7f2-67cd-4f4b-9ebd-a38a2f2f304e",
  "mode": "research",
  "model_version": "uie-biomed-v1",
  "results": [
    {
      "item_id": "doc_001",
      "entities": [
        {
          "entity_tmp_id": "e1",
          "text": "恒瑞医药",
          "normalized_text": "江苏恒瑞医药股份有限公司",
          "entity_type": "company",
          "start": 12,
          "end": 16,
          "confidence": 0.97,
          "evidence_span": "......恒瑞医药......"
        }
      ],
      "relations": [
        {
          "relation_tmp_id": "r1",
          "source_tmp_id": "e1",
          "target_tmp_id": "e2",
          "relation_type": "owns_pipeline",
          "confidence": 0.93,
          "evidence_span": "......恒瑞医药推进SHR-xxxx......"
        }
      ],
      "events": [
        {
          "event_tmp_id": "ev1",
          "event_type": "trial_progress_event",
          "trigger": "进入III期",
          "start": 55,
          "end": 59,
          "confidence": 0.9,
          "arguments": [
            { "role": "subject", "value": "SHR-xxxx", "entity_tmp_id": "e2" }
          ],
          "evidence_span": "......SHR-xxxx进入III期......"
        }
      ],
      "quality": {
        "inference_ms": 842,
        "warnings": []
      }
    }
  ],
  "errors": []
}
```

## 5. 披露模式附加校验

当 `mode=disclosure` 时，以下字段必须存在且非空：

- item 级：`source_url`
- 实体/关系/事件级：`evidence_span`
- 响应级：`model_version`

否则返回 `422 DISCLOSURE_EVIDENCE_REQUIRED`。

## 6. 错误码

- `400 INVALID_REQUEST`
- `408 EXTRACT_TIMEOUT`
- `422 DISCLOSURE_EVIDENCE_REQUIRED`
- `429 RATE_LIMITED`
- `500 MODEL_INFERENCE_FAILED`

## 7. 服务端落库前置规则（平台侧）

1. 先过 `entity-resolution`（简称/别名/锚点）。
2. 再过 `knowledge-governance`（关系白名单/禁用关系）。
3. 不满足 provenance/evidence 约束的数据不进入 trusted layer。
