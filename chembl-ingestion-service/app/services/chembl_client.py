from __future__ import annotations

import logging
import time
from typing import Any

import requests

from app.core.config import get_settings

logger = logging.getLogger(__name__)


class ChemblClient:
    def __init__(self) -> None:
        settings = get_settings()
        self.base_url = settings.chembl_base_url.rstrip("/")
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
                raise ValueError("ChEMBL response is not JSON object")
            except Exception as exc:  # noqa: BLE001
                last_error = exc
                logger.warning("chembl_request_failed attempt=%s error=%s", attempt, exc)
                if attempt < self.max_retries:
                    time.sleep(self.backoff * (2 ** (attempt - 1)))
        assert last_error is not None
        raise last_error

    def fetch_activities_by_drug_name(self, drug_name: str, limit: int = 50) -> list[dict[str, Any]]:
        payload = self._get_json(
            "/activity.json",
            {
                "molecule_pref_name__icontains": drug_name,
                "limit": max(1, min(limit, 1000)),
            },
        )
        rows = payload.get("activities", [])
        result: list[dict[str, Any]] = []
        for item in rows:
            if not isinstance(item, dict):
                continue
            result.append(
                {
                    "activity_id": item.get("activity_id"),
                    "drug_name": drug_name,
                    "molecule_chembl_id": item.get("molecule_chembl_id"),
                    "target_symbol": item.get("target_pref_name"),
                    "target_name": item.get("target_pref_name"),
                    "smiles": item.get("canonical_smiles"),
                    "molecule_type": item.get("molecule_type"),
                    "standard_type": item.get("standard_type"),
                    "standard_value": item.get("standard_value"),
                    "standard_units": item.get("standard_units"),
                }
            )
        return [row for row in result if row["activity_id"]]
