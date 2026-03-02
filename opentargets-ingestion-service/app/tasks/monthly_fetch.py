from __future__ import annotations

import asyncio
import logging

from app.core.config import get_settings
from app.services.kafka_publisher import KafkaPublisher
from app.services.opentargets_client import OpenTargetsClient

logger = logging.getLogger(__name__)


async def run_monthly_fetch(
    client: OpenTargetsClient,
    publisher: KafkaPublisher,
    topic: str,
) -> None:
    settings = get_settings()
    symbols = [item.strip() for item in settings.default_target_symbols.split(",") if item.strip()]
    try:
        for symbol in symbols:
            rows = await asyncio.to_thread(client.fetch_associations, symbol, 50)
            for row in rows:
                await publisher.publish(topic, row)
        logger.info("opentargets_monthly_fetch_completed symbols=%s", len(symbols))
    except Exception as exc:  # noqa: BLE001
        logger.exception("opentargets_monthly_fetch_failed: %s", exc)
        raise

