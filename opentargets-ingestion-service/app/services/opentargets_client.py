from __future__ import annotations

import logging
import time
from typing import Any

import requests

from app.core.config import get_settings

logger = logging.getLogger(__name__)


class OpenTargetsClient:
    def __init__(self) -> None:
        settings = get_settings()
        self.url = settings.graphql_url
        self.timeout = settings.request_timeout_seconds
        self.max_retries = settings.request_max_retries
        self.backoff = settings.request_backoff_seconds
        self.session = requests.Session()

    def _post_graphql(self, query: str, variables: dict[str, Any]) -> dict[str, Any]:
        last_error: Exception | None = None
        for attempt in range(1, self.max_retries + 1):
            try:
                response = self.session.post(
                    self.url,
                    json={"query": query, "variables": variables},
                    timeout=self.timeout,
                )
                response.raise_for_status()
                payload = response.json()
                if isinstance(payload, dict):
                    return payload
                raise ValueError("OpenTargets response is not JSON object")
            except Exception as exc:  # noqa: BLE001
                last_error = exc
                logger.warning("opentargets_request_failed attempt=%s error=%s", attempt, exc)
                if attempt < self.max_retries:
                    time.sleep(self.backoff * (2 ** (attempt - 1)))
        assert last_error is not None
        raise last_error

    def fetch_associations(self, target_symbol: str, limit: int = 25) -> list[dict[str, Any]]:
        query = """
        query TargetAssoc($symbol: String!, $limit: Int!) {
          target(approvedSymbol: $symbol) {
            approvedSymbol
            associatedDiseases(page: {index: 0, size: $limit}) {
              rows {
                score
                disease {
                  id
                  name
                }
              }
            }
          }
        }
        """
        payload = self._post_graphql(
            query,
            {"symbol": target_symbol, "limit": max(1, min(limit, 100))},
        )
        rows = (
            payload.get("data", {})
            .get("target", {})
            .get("associatedDiseases", {})
            .get("rows", [])
        )
        result: list[dict[str, Any]] = []
        for row in rows:
            disease = row.get("disease") if isinstance(row, dict) else {}
            if not isinstance(disease, dict):
                disease = {}
            result.append(
                {
                    "target_symbol": target_symbol,
                    "disease_id": disease.get("id"),
                    "disease_name": disease.get("name"),
                    "score": row.get("score") if isinstance(row, dict) else None,
                }
            )
        return [item for item in result if item["disease_id"]]

