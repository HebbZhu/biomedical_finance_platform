from __future__ import annotations

import asyncio
import logging

from app.services.kafka_publisher import KafkaPublisher
from app.services.openfda_client import OpenFDAClient

logger = logging.getLogger(__name__)


async def run_daily_fetch(
    client: OpenFDAClient,
    publisher: KafkaPublisher,
    faers_topic: str,
    recall_topic: str,
) -> None:
    try:
        faers = await asyncio.to_thread(client.fetch_latest_adverse_events, 200)
        recalls = await asyncio.to_thread(client.fetch_latest_recalls, 200)
        for item in faers:
            await publisher.publish(faers_topic, item)
        for item in recalls:
            await publisher.publish(recall_topic, item)
        logger.info("openfda_daily_fetch_completed faers=%s recalls=%s", len(faers), len(recalls))
    except Exception as exc:  # noqa: BLE001
        logger.exception("openfda_daily_fetch_failed: %s", exc)
        raise

