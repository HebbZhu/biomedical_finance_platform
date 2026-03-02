from __future__ import annotations

import asyncio
import logging

from fastapi import APIRouter, BackgroundTasks, Request
from pydantic import BaseModel, Field

from app.services.ct_api_client import ClinicalTrialsApiClient
from app.services.kafka_publisher import KafkaPublisher

logger = logging.getLogger(__name__)
router = APIRouter()


class BackfillDrugPayload(BaseModel):
    drug_names: list[str] = Field(default_factory=list, min_length=1)


async def _run_drug_backfill(
    api_client: ClinicalTrialsApiClient,
    publisher: KafkaPublisher,
    topic: str,
    drug_names: list[str],
) -> None:
    try:
        studies = await asyncio.to_thread(api_client.fetch_studies_by_drug, drug_names)
        published_count = 0
        for study in studies:
            await publisher.publish(topic, study)
            published_count += 1
        logger.info(
            "clinicaltrials_backfill_completed",
            extra={"drug_names": drug_names, "published_count": published_count},
        )
    except Exception as exc:  # noqa: BLE001
        logger.exception("clinicaltrials_backfill_failed: %s", exc)


@router.post("/backfill/drug")
async def submit_drug_backfill(
    payload: BackfillDrugPayload,
    background_tasks: BackgroundTasks,
    request: Request,
) -> dict[str, str | bool]:
    try:
        api_client: ClinicalTrialsApiClient = request.app.state.ct_api_client
        publisher: KafkaPublisher = request.app.state.kafka_publisher
        topic: str = request.app.state.settings.kafka_topic_raw
        background_tasks.add_task(
            _run_drug_backfill,
            api_client,
            publisher,
            topic,
            payload.drug_names,
        )
        return {
            "status": "accepted",
            "message": "回溯任务已提交，正在后台处理",
        }
    except Exception as exc:  # noqa: BLE001
        logger.exception("submit_drug_backfill_failed: %s", exc)
        return {"success": False, "error": str(exc)}
