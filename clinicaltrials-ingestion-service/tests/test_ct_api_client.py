from __future__ import annotations

from pathlib import Path
import sys

import pytest
import requests

SERVICE_ROOT = Path(__file__).resolve().parents[1]
if str(SERVICE_ROOT) not in sys.path:
    sys.path.insert(0, str(SERVICE_ROOT))
for module_name in [name for name in list(sys.modules) if name == "app" or name.startswith("app.")]:
    sys.modules.pop(module_name, None)

from app.services.ct_api_client import ClinicalTrialsApiClient


class DummyResponse:
    def __init__(self, payload: dict, status_code: int = 200):
        self._payload = payload
        self.status_code = status_code

    def raise_for_status(self) -> None:
        if self.status_code >= 400:
            raise requests.HTTPError(f"status={self.status_code}")

    def json(self) -> dict:
        return self._payload


def test_fetch_updated_studies_pagination_and_retry(mocker):
    session = mocker.Mock()
    session.get.side_effect = [
        requests.Timeout("temporary timeout"),
        DummyResponse(
            {
                "studies": [
                    {
                        "protocolSection": {
                            "identificationModule": {"nctId": "NCT0001"},
                        },
                    }
                ],
                "nextPageToken": "token-2",
            }
        ),
        DummyResponse(
            {
                "studies": [
                    {
                        "protocolSection": {
                            "identificationModule": {"nctId": "NCT0002"},
                        },
                    }
                ]
            }
        ),
    ]

    client = ClinicalTrialsApiClient(
        session=session,
        max_retries=3,
        timeout_seconds=60,
        backoff_seconds=0,
    )

    studies = client.fetch_updated_studies(days=1)
    assert len(studies) == 2
    assert session.get.call_count == 3
    assert session.get.call_args_list[2].kwargs["params"]["pageToken"] == "token-2"


def test_fetch_studies_by_drug_deduplicates_by_nct_id(mocker):
    session = mocker.Mock()
    session.get.side_effect = [
        DummyResponse(
            {
                "studies": [
                    {"protocolSection": {"identificationModule": {"nctId": "NCT100"}}},
                    {"protocolSection": {"identificationModule": {"nctId": "NCT200"}}},
                ]
            }
        ),
        DummyResponse(
            {
                "studies": [
                    {"protocolSection": {"identificationModule": {"nctId": "NCT200"}}},
                    {"protocolSection": {"identificationModule": {"nctId": "NCT300"}}},
                ]
            }
        ),
    ]

    client = ClinicalTrialsApiClient(session=session, backoff_seconds=0)
    merged = client.fetch_studies_by_drug(["pembrolizumab", "MK-3475"])
    nct_ids = {
        item["protocolSection"]["identificationModule"]["nctId"] for item in merged
    }
    assert nct_ids == {"NCT100", "NCT200", "NCT300"}
    assert len(merged) == 3
    assert session.get.call_args_list[0].kwargs["params"]["query.term"] == "pembrolizumab"
    assert session.get.call_args_list[1].kwargs["params"]["query.term"] == "MK-3475"


def test_fetch_updated_studies_raises_after_max_retries(mocker):
    session = mocker.Mock()
    session.get.side_effect = requests.ConnectionError("network down")

    client = ClinicalTrialsApiClient(
        session=session,
        max_retries=3,
        timeout_seconds=60,
        backoff_seconds=0,
    )

    with pytest.raises(requests.ConnectionError):
        client.fetch_updated_studies(days=1)
    assert session.get.call_count == 3
