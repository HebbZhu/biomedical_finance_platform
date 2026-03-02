from __future__ import annotations

import asyncio
import logging

from app.services.ct_api_client import ClinicalTrialsApiClient
from app.services.kafka_publisher import KafkaPublisher

logger = logging.getLogger(__name__)


async def run_daily_incremental_fetch(
    api_client: ClinicalTrialsApiClient,
    publisher: KafkaPublisher,
    topic: str,
) -> None:
    try:
        logger.info("clinicaltrials_daily_incremental_fetch_started")
        studies = await asyncio.to_thread(api_client.fetch_updated_studies, 1)
        published_count = 0
        for study in studies:
            await publisher.publish(topic, study)
            published_count += 1
        logger.info(
            "clinicaltrials_daily_incremental_fetch_completed",
            extra={"published_count": published_count},
        )
    except Exception as exc:  # noqa: BLE001
        logger.exception("clinicaltrials_daily_incremental_fetch_failed: %s", exc)
        raise

