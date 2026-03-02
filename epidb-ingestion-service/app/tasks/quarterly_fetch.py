from __future__ import annotations

import asyncio
import logging

from app.core.config import get_settings
from app.services.kafka_publisher import KafkaPublisher
from app.services.who_gho_client import WhoGhoClient

logger = logging.getLogger(__name__)


async def run_quarterly_fetch(
    client: WhoGhoClient,
    publisher: KafkaPublisher,
    topic: str,
) -> None:
    settings = get_settings()
    indicators = [item.strip() for item in settings.default_indicators.split(",") if item.strip()]
    try:
        for indicator in indicators:
            rows = await asyncio.to_thread(client.fetch_indicator_rows, indicator, 300)
            for row in rows:
                await publisher.publish(topic, row)
        logger.info("who_gho_quarterly_fetch_completed indicators=%s", len(indicators))
    except Exception as exc:  # noqa: BLE001
        logger.exception("who_gho_quarterly_fetch_failed: %s", exc)
        raise

