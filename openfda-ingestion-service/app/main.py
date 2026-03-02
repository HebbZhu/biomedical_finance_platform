from __future__ import annotations

import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI

from app.api.backfill_routes import router as backfill_router
from app.core.config import get_settings
from app.core.scheduler import build_scheduler
from app.services.kafka_publisher import KafkaPublisher
from app.services.openfda_client import OpenFDAClient
from app.tasks.daily_fetch import run_daily_fetch


@asynccontextmanager
async def lifespan(app: FastAPI):
    settings = get_settings()
    logging.basicConfig(
        level=getattr(logging, settings.log_level.upper(), logging.INFO),
        format="%(asctime)s | %(levelname)s | %(name)s | %(message)s",
    )
    client = OpenFDAClient()
    publisher = KafkaPublisher()
    await publisher.start()

    async def _job() -> None:
        await run_daily_fetch(
            client=client,
            publisher=publisher,
            faers_topic=settings.kafka_topic_faers_raw,
            recall_topic=settings.kafka_topic_recall_raw,
        )

    scheduler = build_scheduler(_job, enabled=settings.scheduler_enabled)
    if scheduler is not None:
        scheduler.start()

    app.state.settings = settings
    app.state.client = client
    app.state.publisher = publisher
    app.state.scheduler = scheduler
    try:
        yield
    finally:
        if scheduler is not None:
            scheduler.shutdown(wait=False)
        await publisher.stop()


app = FastAPI(title="openFDA Ingestion Service", version="1.0.0", lifespan=lifespan)
app.include_router(backfill_router)


@app.get("/health")
async def health():
    return {"status": "ok"}

