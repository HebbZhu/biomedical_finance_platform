from __future__ import annotations

import logging
import time
from datetime import datetime, timedelta, timezone
from typing import Any

import requests

from app.core.config import get_settings

logger = logging.getLogger(__name__)


class ClinicalTrialsApiClient:
    def __init__(
        self,
        base_url: str | None = None,
        timeout_seconds: int | None = None,
        max_retries: int | None = None,
        backoff_seconds: float | None = None,
        session: requests.Session | None = None,
    ) -> None:
        settings = get_settings()
        self.base_url = (base_url or settings.clinicaltrials_base_url).rstrip("/")
        self.timeout_seconds = timeout_seconds or settings.ct_request_timeout_seconds
        self.max_retries = max_retries or settings.ct_request_max_retries
        self.backoff_seconds = (
            backoff_seconds if backoff_seconds is not None else settings.ct_request_backoff_seconds
        )
        self.session = session or requests.Session()

    def _request_json(self, url: str, params: dict[str, Any] | None = None) -> dict[str, Any]:
        last_error: Exception | None = None
        for attempt in range(1, self.max_retries + 1):
            try:
                response = self.session.get(
                    url,
                    params=params,
                    timeout=self.timeout_seconds,
                )
                response.raise_for_status()
                payload = response.json()
                if isinstance(payload, dict):
                    return payload
                raise ValueError("ClinicalTrials API response is not a JSON object")
            except Exception as exc:  # noqa: BLE001
                last_error = exc
                logger.warning(
                    "clinicaltrials_request_failed",
                    extra={
                        "url": url,
                        "attempt": attempt,
                        "max_retries": self.max_retries,
                        "error": str(exc),
                    },
                )
                if attempt >= self.max_retries:
                    break
                sleep_seconds = self.backoff_seconds * (2 ** (attempt - 1))
                time.sleep(sleep_seconds)
        assert last_error is not None
        raise last_error

    @staticmethod
    def _extract_nct_id(study: dict[str, Any]) -> str | None:
        nct_id = (
            study.get("protocolSection", {})
            .get("identificationModule", {})
            .get("nctId")
        )
        if nct_id:
            return str(nct_id)
        top_level = study.get("nctId")
        return str(top_level) if top_level else None

    def _fetch_paginated(self, params: dict[str, Any]) -> list[dict[str, Any]]:
        studies: list[dict[str, Any]] = []
        page_token: str | None = None

        while True:
            current_params = dict(params)
            if page_token:
                current_params["pageToken"] = page_token

            payload = self._request_json(self.base_url, current_params)
            page_studies = payload.get("studies", [])
            if isinstance(page_studies, list):
                studies.extend(item for item in page_studies if isinstance(item, dict))

            next_page_token = payload.get("nextPageToken")
            if not next_page_token:
                break
            page_token = str(next_page_token)

        return studies

    def fetch_updated_studies(self, days: int = 1) -> list[dict[str, Any]]:
        try:
            end_date = datetime.now(timezone.utc).date()
            start_date = end_date - timedelta(days=max(days, 0))
            params = {
                "filter.advanced": f"AREA[LastUpdatePostDate]RANGE[{start_date},{end_date}]",
                "pageSize": 1000,
                "format": "json",
                "countTotal": "true",
            }
            studies = self._fetch_paginated(params)
            logger.info(
                "clinicaltrials_incremental_fetch_completed",
                extra={"days": days, "count": len(studies)},
            )
            return studies
        except Exception as exc:  # noqa: BLE001
            logger.exception("clinicaltrials_incremental_fetch_failed: %s", exc)
            raise

    def fetch_studies_by_drug(self, drug_names: list[str]) -> list[dict[str, Any]]:
        try:
            deduped: dict[str, dict[str, Any]] = {}
            fallback_studies: list[dict[str, Any]] = []

            for raw_name in drug_names:
                term = str(raw_name or "").strip()
                if not term:
                    continue

                params = {
                    "query.term": term,
                    "pageSize": 1000,
                    "format": "json",
                    "countTotal": "true",
                }
                for study in self._fetch_paginated(params):
                    nct_id = self._extract_nct_id(study)
                    if nct_id:
                        deduped[nct_id] = study
                    else:
                        fallback_studies.append(study)

            return [*deduped.values(), *fallback_studies]
        except Exception as exc:  # noqa: BLE001
            logger.exception("clinicaltrials_fetch_by_drug_failed: %s", exc)
            raise

    def fetch_study_by_nct_id(self, nct_id: str) -> dict[str, Any]:
        try:
            clean_nct_id = str(nct_id).strip()
            if not clean_nct_id:
                raise ValueError("nct_id must not be empty")
            url = f"{self.base_url}/{clean_nct_id}"
            payload = self._request_json(url, params={"format": "json"})
            if "study" in payload and isinstance(payload["study"], dict):
                return payload["study"]
            return payload
        except Exception as exc:  # noqa: BLE001
            logger.exception("clinicaltrials_fetch_by_nct_failed: %s", exc)
            raise

