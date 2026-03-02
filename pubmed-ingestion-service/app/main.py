from __future__ import annotations

import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI

from app.api.backfill_routes import router as backfill_router
from app.core.config import get_settings
from app.services.kafka_publisher import KafkaPublisher
from app.services.pubmed_client import PubMedClient


@asynccontextmanager
async def lifespan(app: FastAPI):
    settings = get_settings()
    logging.basicConfig(
        level=getattr(logging, settings.log_level.upper(), logging.INFO),
        format="%(asctime)s | %(levelname)s | %(name)s | %(message)s",
    )
    client = PubMedClient()
    publisher = KafkaPublisher()
    await publisher.start()

    app.state.settings = settings
    app.state.client = client
    app.state.publisher = publisher
    try:
        yield
    finally:
        await publisher.stop()


app = FastAPI(title="PubMed Ingestion Service", version="1.0.0", lifespan=lifespan)
app.include_router(backfill_router)


@app.get("/health")
async def health():
    return {"status": "ok"}

