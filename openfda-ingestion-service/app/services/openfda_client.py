from __future__ import annotations

import logging
import time
from typing import Any

import requests

from app.core.config import get_settings

logger = logging.getLogger(__name__)


class OpenFDAClient:
    def __init__(self) -> None:
        settings = get_settings()
        self.base_url = settings.openfda_base_url.rstrip("/")
        self.timeout = settings.request_timeout_seconds
        self.max_retries = settings.request_max_retries
        self.backoff = settings.request_backoff_seconds
        self.session = requests.Session()

    def _get_json(self, path: str, params: dict[str, Any]) -> dict[str, Any]:
        last_error: Exception | None = None
        for attempt in range(1, self.max_retries + 1):
            try:
                response = self.session.get(
                    f"{self.base_url}{path}",
                    params=params,
                    timeout=self.timeout,
                )
                response.raise_for_status()
                payload = response.json()
                if isinstance(payload, dict):
                    return payload
                raise ValueError("openFDA response is not JSON object")
            except Exception as exc:  # noqa: BLE001
                last_error = exc
                logger.warning("openfda_request_failed attempt=%s error=%s", attempt, exc)
                if attempt < self.max_retries:
                    time.sleep(self.backoff * (2 ** (attempt - 1)))
        assert last_error is not None
        raise last_error

    def fetch_latest_adverse_events(self, limit: int = 100) -> list[dict[str, Any]]:
        payload = self._get_json(
            "/drug/event.json",
            {"sort": "receiptdate:desc", "limit": max(1, min(limit, 1000))},
        )
        results = payload.get("results", [])
        return [item for item in results if isinstance(item, dict)]

    def fetch_latest_recalls(self, limit: int = 100) -> list[dict[str, Any]]:
        payload = self._get_json(
            "/drug/enforcement.json",
            {"sort": "report_date:desc", "limit": max(1, min(limit, 1000))},
        )
        results = payload.get("results", [])
        return [item for item in results if isinstance(item, dict)]

