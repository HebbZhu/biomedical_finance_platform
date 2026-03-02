from __future__ import annotations

import asyncio
import logging

from fastapi import APIRouter, BackgroundTasks, Request
from pydantic import BaseModel, Field

from app.services.kafka_publisher import KafkaPublisher
from app.services.who_gho_client import WhoGhoClient

logger = logging.getLogger(__name__)
router = APIRouter()


class EpiPayload(BaseModel):
    indicator_codes: list[str] = Field(default_factory=list, min_length=1)
    limit: int = Field(default=200, ge=1, le=500)


async def _run_backfill(
    client: WhoGhoClient,
    publisher: KafkaPublisher,
    topic: str,
    indicator_codes: list[str],
    limit: int,
) -> None:
    try:
        for code in indicator_codes:
            rows = await asyncio.to_thread(client.fetch_indicator_rows, code.strip(), limit)
            for row in rows:
                await publisher.publish(topic, row)
        logger.info("who_gho_backfill_completed indicators=%s", len(indicator_codes))
    except Exception as exc:  # noqa: BLE001
        logger.exception("who_gho_backfill_failed: %s", exc)


@router.post("/backfill/epidemiology")
async def backfill_epidemiology(payload: EpiPayload, background_tasks: BackgroundTasks, request: Request):
    client: WhoGhoClient = request.app.state.client
    publisher: KafkaPublisher = request.app.state.publisher
    topic: str = request.app.state.settings.kafka_topic_who_gho_epi_raw
    background_tasks.add_task(
        _run_backfill,
        client,
        publisher,
        topic,
        payload.indicator_codes,
        payload.limit,
    )
    return {"status": "accepted", "message": "WHO GHO 回溯任务已提交"}

