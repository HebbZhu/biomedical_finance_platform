from __future__ import annotations

import logging
import time
from typing import Any

import requests

from app.core.config import get_settings

logger = logging.getLogger(__name__)


class WhoGhoClient:
    def __init__(self) -> None:
        settings = get_settings()
        self.base_url = settings.who_gho_base_url.rstrip("/")
        self.timeout = settings.request_timeout_seconds
        self.max_retries = settings.request_max_retries
        self.backoff = settings.request_backoff_seconds
        self.session = requests.Session()

    def _get_json(self, url: str) -> dict[str, Any]:
        last_error: Exception | None = None
        for attempt in range(1, self.max_retries + 1):
            try:
                response = self.session.get(url, timeout=self.timeout)
                response.raise_for_status()
                payload = response.json()
                if isinstance(payload, dict):
                    return payload
                raise ValueError("WHO GHO response is not JSON object")
            except Exception as exc:  # noqa: BLE001
                last_error = exc
                logger.warning("who_gho_request_failed attempt=%s error=%s", attempt, exc)
                if attempt < self.max_retries:
                    time.sleep(self.backoff * (2 ** (attempt - 1)))
        assert last_error is not None
        raise last_error

    def fetch_indicator_rows(self, indicator_code: str, limit: int = 200) -> list[dict[str, Any]]:
        payload = self._get_json(
            f"{self.base_url}/{indicator_code}?$format=json&$top={max(1, min(limit, 500))}"
        )
        rows = payload.get("value", [])
        result: list[dict[str, Any]] = []
        for row in rows:
            if not isinstance(row, dict):
                continue
            result.append(
                {
                    "disease_name": row.get("DIMENSION") or row.get("Display"),
                    "indicator_code": indicator_code,
                    "indicator_name": row.get("Indicator") or row.get("IndicatorCode"),
                    "year": row.get("TimeDim"),
                    "value": row.get("NumericValue"),
                    "unit": row.get("Comments"),
                    "country": row.get("SpatialDim"),
                }
            )
        return result

