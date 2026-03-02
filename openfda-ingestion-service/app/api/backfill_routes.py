from __future__ import annotations

import asyncio
import logging

from fastapi import APIRouter, BackgroundTasks, Request
from pydantic import BaseModel, Field

from app.services.kafka_publisher import KafkaPublisher
from app.services.openfda_client import OpenFDAClient

logger = logging.getLogger(__name__)
router = APIRouter()


class LimitPayload(BaseModel):
    limit: int = Field(default=100, ge=1, le=1000)


async def _publish_faers(
    client: OpenFDAClient,
    publisher: KafkaPublisher,
    topic: str,
    limit: int,
) -> None:
    try:
        rows = await asyncio.to_thread(client.fetch_latest_adverse_events, limit)
        for row in rows:
            await publisher.publish(topic, row)
        logger.info("openfda_faers_backfill_completed count=%s", len(rows))
    except Exception as exc:  # noqa: BLE001
        logger.exception("openfda_faers_backfill_failed: %s", exc)


async def _publish_recalls(
    client: OpenFDAClient,
    publisher: KafkaPublisher,
    topic: str,
    limit: int,
) -> None:
    try:
        rows = await asyncio.to_thread(client.fetch_latest_recalls, limit)
        for row in rows:
            await publisher.publish(topic, row)
        logger.info("openfda_recall_backfill_completed count=%s", len(rows))
    except Exception as exc:  # noqa: BLE001
        logger.exception("openfda_recall_backfill_failed: %s", exc)


@router.post("/backfill/faers")
async def backfill_faers(payload: LimitPayload, background_tasks: BackgroundTasks, request: Request):
    client: OpenFDAClient = request.app.state.client
    publisher: KafkaPublisher = request.app.state.publisher
    topic: str = request.app.state.settings.kafka_topic_faers_raw
    background_tasks.add_task(_publish_faers, client, publisher, topic, payload.limit)
    return {"status": "accepted", "message": "FAERS 回溯任务已提交"}


@router.post("/backfill/recalls")
async def backfill_recalls(payload: LimitPayload, background_tasks: BackgroundTasks, request: Request):
    client: OpenFDAClient = request.app.state.client
    publisher: KafkaPublisher = request.app.state.publisher
    topic: str = request.app.state.settings.kafka_topic_recall_raw
    background_tasks.add_task(_publish_recalls, client, publisher, topic, payload.limit)
    return {"status": "accepted", "message": "Recall 回溯任务已提交"}

