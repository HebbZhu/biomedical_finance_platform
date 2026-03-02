from __future__ import annotations

from pathlib import Path
import sys

import pytest

SERVICE_ROOT = Path(__file__).resolve().parents[1]
if str(SERVICE_ROOT) not in sys.path:
    sys.path.insert(0, str(SERVICE_ROOT))
for module_name in [name for name in list(sys.modules) if name == "app" or name.startswith("app.")]:
    sys.modules.pop(module_name, None)

from app.etl.clinicaltrials_loader import ClinicalTrialsLoader


class AsyncSessionContext:
    def __init__(self, session):
        self._session = session

    async def __aenter__(self):
        return self._session

    async def __aexit__(self, exc_type, exc, tb):
        return False


class SyncSessionContext:
    def __init__(self, session):
        self._session = session

    def __enter__(self):
        return self._session

    def __exit__(self, exc_type, exc, tb):
        return False


@pytest.mark.asyncio
async def test_loader_uses_merge_cypher(mocker):
    async_session = mocker.Mock()
    async_session.execute = mocker.AsyncMock()
    async_session.commit = mocker.AsyncMock()

    tx = mocker.Mock()
    neo_session = mocker.Mock()
    neo_session.execute_write = mocker.Mock(
        side_effect=lambda fn, data: fn(tx, data)
    )
    neo_session.write_transaction = mocker.Mock(
        side_effect=lambda fn, data: fn(tx, data)
    )
    neo_driver = mocker.Mock()
    neo_driver.session.return_value = SyncSessionContext(neo_session)

    loader = ClinicalTrialsLoader(
        session_factory=lambda: AsyncSessionContext(async_session),
        neo4j_driver_getter=lambda: neo_driver,
    )
    sample = {
        "nctId": "NCT1000",
        "briefTitle": "Trial A",
        "overallStatus": "RECRUITING",
        "phase": "PHASE2",
        "studyType": "INTERVENTIONAL",
        "enrollmentCount": 100,
        "leadSponsor": "Acme Bio",
        "conditions": ["Lung Cancer"],
        "interventions": [{"name": "Drug A", "aliases": ["DA-1"]}],
        "primaryOutcomes": ["ORR"],
        "hasResults": False,
        "lastUpdatePostDate": "2026-02-28",
        "rawJson": {"nctId": "NCT1000"},
    }

    await loader.load(sample)

    async_session.execute.assert_awaited_once()
    async_session.commit.assert_awaited_once()
    assert neo_session.execute_write.call_count + neo_session.write_transaction.call_count == 1
    tx.run.assert_called_once()
    cypher = tx.run.call_args.args[0]
    assert "MERGE (t:ClinicalTrial {nctId: $nctId})" in cypher
    assert "CREATE (t:ClinicalTrial" not in cypher


@pytest.mark.asyncio
async def test_loader_idempotent_merge_for_same_nct_id(mocker):
    async_session = mocker.Mock()
    async_session.execute = mocker.AsyncMock()
    async_session.commit = mocker.AsyncMock()

    tx = mocker.Mock()
    neo_session = mocker.Mock()
    neo_session.execute_write = mocker.Mock(
        side_effect=lambda fn, data: fn(tx, data)
    )
    neo_session.write_transaction = mocker.Mock(
        side_effect=lambda fn, data: fn(tx, data)
    )
    neo_driver = mocker.Mock()
    neo_driver.session.return_value = SyncSessionContext(neo_session)

    loader = ClinicalTrialsLoader(
        session_factory=lambda: AsyncSessionContext(async_session),
        neo4j_driver_getter=lambda: neo_driver,
    )
    sample = {
        "nctId": "NCT2000",
        "briefTitle": "Trial B",
        "overallStatus": "COMPLETED",
        "phase": "PHASE3",
        "studyType": "INTERVENTIONAL",
        "enrollmentCount": 220,
        "leadSponsor": "Beta Pharma",
        "conditions": ["Melanoma"],
        "interventions": [{"name": "Drug B", "aliases": ["DB-1"]}],
        "primaryOutcomes": ["PFS"],
        "hasResults": True,
        "lastUpdatePostDate": "2026-02-27",
        "rawJson": {"nctId": "NCT2000"},
    }

    await loader.load(sample)
    await loader.load(sample)

    assert async_session.execute.await_count == 2
    assert neo_session.execute_write.call_count + neo_session.write_transaction.call_count == 2
    for call in tx.run.call_args_list:
        params = call.kwargs
        assert params["nctId"] == "NCT2000"


def test_loader_sanitizes_interventions_before_neo4j_merge(mocker):
    tx = mocker.Mock()
    payload = {
        "nctId": "NCT3000",
        "conditions": ["Melanoma", " ", "Melanoma", "NSCLC"],
        "interventions": [
            {"name": " ", "aliases": ["X"]},
            {"name": "Drug C", "aliases": ["DC-1", "DC-1", "  "]},
            {"name": "Drug D", "aliases": ["DD-1"]},
        ],
    }

    ClinicalTrialsLoader._load_to_neo4j(tx, payload)

    kwargs = tx.run.call_args.kwargs
    assert kwargs["nctId"] == "NCT3000"
    assert kwargs["conditions"] == ["Melanoma", "NSCLC"]
    assert kwargs["interventions"] == [
        {"name": "Drug C", "type": None, "aliases": ["DC-1"]},
        {"name": "Drug D", "type": None, "aliases": ["DD-1"]},
    ]
