from __future__ import annotations

import asyncio
import logging

from fastapi import APIRouter, BackgroundTasks, Request
from pydantic import BaseModel, Field

from app.services.kafka_publisher import KafkaPublisher
from app.services.opentargets_client import OpenTargetsClient

logger = logging.getLogger(__name__)
router = APIRouter()


class TargetPayload(BaseModel):
    target_symbols: list[str] = Field(default_factory=list, min_length=1)
    limit: int = Field(default=25, ge=1, le=100)


async def _run_backfill(
    client: OpenTargetsClient,
    publisher: KafkaPublisher,
    topic: str,
    target_symbols: list[str],
    limit: int,
) -> None:
    try:
        for symbol in target_symbols:
            rows = await asyncio.to_thread(client.fetch_associations, symbol.strip(), limit)
            for row in rows:
                await publisher.publish(topic, row)
        logger.info("opentargets_backfill_completed targets=%s", len(target_symbols))
    except Exception as exc:  # noqa: BLE001
        logger.exception("opentargets_backfill_failed: %s", exc)


@router.post("/backfill/associations")
async def backfill_associations(payload: TargetPayload, background_tasks: BackgroundTasks, request: Request):
    client: OpenTargetsClient = request.app.state.client
    publisher: KafkaPublisher = request.app.state.publisher
    topic: str = request.app.state.settings.kafka_topic_opentargets_association_raw
    background_tasks.add_task(
        _run_backfill,
        client,
        publisher,
        topic,
        payload.target_symbols,
        payload.limit,
    )
    return {"status": "accepted", "message": "OpenTargets 回溯任务已提交"}

