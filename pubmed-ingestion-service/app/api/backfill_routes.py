from __future__ import annotations

import asyncio
import logging

from fastapi import APIRouter, BackgroundTasks, Request
from pydantic import BaseModel, Field

from app.services.kafka_publisher import KafkaPublisher
from app.services.pubmed_client import PubMedClient

logger = logging.getLogger(__name__)
router = APIRouter()


class NctPayload(BaseModel):
    nct_ids: list[str] = Field(default_factory=list, min_length=1)


async def _run_backfill(
    client: PubMedClient,
    publisher: KafkaPublisher,
    topic: str,
    nct_ids: list[str],
) -> None:
    try:
        for nct_id in nct_ids:
            rows = await asyncio.to_thread(client.search_articles_by_nctid, nct_id.strip())
            for row in rows:
                await publisher.publish(topic, row)
        logger.info("pubmed_backfill_completed nct_count=%s", len(nct_ids))
    except Exception as exc:  # noqa: BLE001
        logger.exception("pubmed_backfill_failed: %s", exc)


@router.post("/backfill/publications")
async def backfill_publications(payload: NctPayload, background_tasks: BackgroundTasks, request: Request):
    client: PubMedClient = request.app.state.client
    publisher: KafkaPublisher = request.app.state.publisher
    topic: str = request.app.state.settings.kafka_topic_pubmed_abstract_raw
    background_tasks.add_task(_run_backfill, client, publisher, topic, payload.nct_ids)
    return {"status": "accepted", "message": "PubMed 回溯任务已提交"}

