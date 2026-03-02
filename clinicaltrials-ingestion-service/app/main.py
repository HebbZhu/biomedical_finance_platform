from __future__ import annotations

import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI

from app.api.backfill_routes import router as backfill_router
from app.core.config import get_settings
from app.core.scheduler import build_scheduler
from app.services.ct_api_client import ClinicalTrialsApiClient
from app.services.kafka_publisher import KafkaPublisher
from app.tasks.incremental_fetch import run_daily_incremental_fetch


@asynccontextmanager
async def lifespan(app: FastAPI):
    settings = get_settings()
    logging.basicConfig(
        level=getattr(logging, settings.log_level.upper(), logging.INFO),
        format="%(asctime)s | %(levelname)s | %(name)s | %(message)s",
    )
    logger = logging.getLogger(__name__)

    api_client = ClinicalTrialsApiClient()
    publisher = KafkaPublisher()
    await publisher.start()

    async def _scheduled_job() -> None:
        await run_daily_incremental_fetch(
            api_client=api_client,
            publisher=publisher,
            topic=settings.kafka_topic_raw,
        )

    scheduler = build_scheduler(_scheduled_job, enabled=settings.scheduler_enabled)
    if scheduler is not None:
        scheduler.start()
        logger.info("clinicaltrials_scheduler_started")
    else:
        logger.warning("clinicaltrials_scheduler_disabled_or_unavailable")

    app.state.settings = settings
    app.state.ct_api_client = api_client
    app.state.kafka_publisher = publisher
    app.state.scheduler = scheduler

    try:
        yield
    finally:
        try:
            if scheduler is not None:
                scheduler.shutdown(wait=False)
        finally:
            await publisher.stop()


app = FastAPI(
    title="ClinicalTrials Ingestion Service",
    version="1.0.0",
    lifespan=lifespan,
)
app.include_router(backfill_router)


@app.get("/health")
async def health() -> dict[str, str]:
    return {"status": "ok"}

