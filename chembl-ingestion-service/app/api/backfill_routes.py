from __future__ import annotations

import asyncio
import logging

from fastapi import APIRouter, BackgroundTasks, Request
from pydantic import BaseModel, Field

from app.services.chembl_client import ChemblClient
from app.services.kafka_publisher import KafkaPublisher

logger = logging.getLogger(__name__)
router = APIRouter()


class DrugPayload(BaseModel):
    drug_names: list[str] = Field(default_factory=list, min_length=1)
    limit: int = Field(default=50, ge=1, le=1000)


async def _run_backfill(
    client: ChemblClient,
    publisher: KafkaPublisher,
    topic: str,
    drug_names: list[str],
    limit: int,
) -> None:
    try:
        for drug_name in drug_names:
            rows = await asyncio.to_thread(client.fetch_activities_by_drug_name, drug_name.strip(), limit)
            for row in rows:
                await publisher.publish(topic, row)
        logger.info("chembl_backfill_completed drug_count=%s", len(drug_names))
    except Exception as exc:  # noqa: BLE001
        logger.exception("chembl_backfill_failed: %s", exc)


@router.post("/backfill/activities")
async def backfill_activities(payload: DrugPayload, background_tasks: BackgroundTasks, request: Request):
    client: ChemblClient = request.app.state.client
    publisher: KafkaPublisher = request.app.state.publisher
    topic: str = request.app.state.settings.kafka_topic_chembl_activity_raw
    background_tasks.add_task(_run_backfill, client, publisher, topic, payload.drug_names, payload.limit)
    return {"status": "accepted", "message": "ChEMBL 回溯任务已提交"}

