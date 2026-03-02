from __future__ import annotations

import asyncio
import json
from contextlib import asynccontextmanager, suppress
from typing import Any

from fastapi import FastAPI
from sqlalchemy import text

from app.core.config import get_settings
from app.core.database import get_async_session
from app.etl.clinicaltrials_loader import ClinicalTrialsLoader
from app.etl.clinicaltrials_transformer import ClinicalTrialsTransformer
from app.etl.tier1_loader import Tier1DataLoader
from app.etl.tier1_transformers import (
    transform_chembl,
    transform_openfda_faers,
    transform_openfda_recall,
    transform_opentargets,
    transform_pubmed,
    transform_who_gho,
)
from app.utils.logger import get_logger

try:
    from aiokafka import AIOKafkaConsumer, AIOKafkaProducer
except ImportError:  # pragma: no cover - dependency guard for degraded startup
    AIOKafkaConsumer = None  # type: ignore[assignment]
    AIOKafkaProducer = None  # type: ignore[assignment]

logger = get_logger(__name__)


async def ensure_storage_tables() -> None:
    extension_sql = text("CREATE EXTENSION IF NOT EXISTS pgcrypto;")
    ddl_statements = [
        text(
            """
            CREATE TABLE IF NOT EXISTS clinical_trials (
              id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
              nct_id VARCHAR(20) UNIQUE NOT NULL,
              brief_title TEXT NULL,
              overall_status VARCHAR(50) NULL,
              phase VARCHAR(20) NULL,
              study_type VARCHAR(50) NULL,
              enrollment_count INTEGER NULL,
              lead_sponsor VARCHAR(500) NULL,
              conditions JSONB NULL,
              interventions JSONB NULL,
              primary_outcomes JSONB NULL,
              has_results BOOLEAN DEFAULT FALSE,
              last_update_post_date VARCHAR(20) NULL,
              raw_json JSONB NULL,
              created_at TIMESTAMP WITHOUT TIME ZONE DEFAULT NOW(),
              updated_at TIMESTAMP WITHOUT TIME ZONE DEFAULT NOW()
            );
            """
        ),
        text(
            """
            CREATE TABLE IF NOT EXISTS openfda_adverse_events (
              id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
              report_id VARCHAR(80) UNIQUE NOT NULL,
              drug_name TEXT NULL,
              generic_name TEXT NULL,
              seriousness VARCHAR(32) NULL,
              receipt_date VARCHAR(20) NULL,
              reactions JSONB NULL,
              raw_json JSONB NULL,
              updated_at TIMESTAMP WITHOUT TIME ZONE DEFAULT NOW()
            );
            """
        ),
        text(
            """
            CREATE TABLE IF NOT EXISTS openfda_recalls (
              id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
              recall_id VARCHAR(80) UNIQUE NOT NULL,
              drug_name TEXT NULL,
              classification VARCHAR(64) NULL,
              reason TEXT NULL,
              report_date VARCHAR(20) NULL,
              raw_json JSONB NULL,
              updated_at TIMESTAMP WITHOUT TIME ZONE DEFAULT NOW()
            );
            """
        ),
        text(
            """
            CREATE TABLE IF NOT EXISTS pubmed_publications (
              id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
              pmid VARCHAR(32) UNIQUE NOT NULL,
              nct_id VARCHAR(20) NULL,
              title TEXT NULL,
              journal TEXT NULL,
              pub_date VARCHAR(32) NULL,
              abstract TEXT NULL,
              authors JSONB NULL,
              raw_json JSONB NULL,
              updated_at TIMESTAMP WITHOUT TIME ZONE DEFAULT NOW()
            );
            """
        ),
        text(
            """
            CREATE TABLE IF NOT EXISTS opentargets_associations (
              id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
              target_symbol VARCHAR(80) NOT NULL,
              disease_id VARCHAR(80) NOT NULL,
              disease_name TEXT NULL,
              score DOUBLE PRECISION NULL,
              raw_json JSONB NULL,
              updated_at TIMESTAMP WITHOUT TIME ZONE DEFAULT NOW(),
              UNIQUE(target_symbol, disease_id)
            );
            """
        ),
        text(
            """
            CREATE TABLE IF NOT EXISTS chembl_activities (
              id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
              activity_id VARCHAR(80) UNIQUE NOT NULL,
              drug_name TEXT NULL,
              chembl_id VARCHAR(80) NULL,
              target_symbol VARCHAR(80) NULL,
              target_name TEXT NULL,
              standard_type VARCHAR(80) NULL,
              standard_value VARCHAR(80) NULL,
              standard_units VARCHAR(80) NULL,
              raw_json JSONB NULL,
              updated_at TIMESTAMP WITHOUT TIME ZONE DEFAULT NOW()
            );
            """
        ),
        text(
            """
            CREATE TABLE IF NOT EXISTS who_gho_epi_data (
              id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
              disease_name TEXT NOT NULL,
              indicator_code VARCHAR(80) NOT NULL,
              indicator_name TEXT NULL,
              year INTEGER NULL,
              value DOUBLE PRECISION NULL,
              unit VARCHAR(80) NULL,
              country VARCHAR(80) NULL,
              raw_json JSONB NULL,
              updated_at TIMESTAMP WITHOUT TIME ZONE DEFAULT NOW(),
              UNIQUE(disease_name, indicator_code, year, country)
            );
            """
        ),
        text("CREATE INDEX IF NOT EXISTS idx_clinical_trials_nct_id ON clinical_trials(nct_id);"),
        text("CREATE INDEX IF NOT EXISTS idx_pubmed_nct_id ON pubmed_publications(nct_id);"),
        text("CREATE INDEX IF NOT EXISTS idx_openfda_ae_drug ON openfda_adverse_events(drug_name);"),
        text("CREATE INDEX IF NOT EXISTS idx_chembl_drug_name ON chembl_activities(drug_name);"),
        text("CREATE INDEX IF NOT EXISTS idx_epi_disease_name ON who_gho_epi_data(disease_name);"),
    ]
    async with get_async_session() as session:
        await session.execute(extension_sql)
        for ddl in ddl_statements:
            await session.execute(ddl)
        await session.commit()


def _decode_kafka_value(message_value: Any) -> dict[str, Any] | list[dict[str, Any]]:
    if isinstance(message_value, (bytes, bytearray)):
        parsed = json.loads(message_value.decode("utf-8"))
    elif isinstance(message_value, str):
        parsed = json.loads(message_value)
    else:
        parsed = message_value

    if isinstance(parsed, dict):
        return parsed
    if isinstance(parsed, list):
        return [item for item in parsed if isinstance(item, dict)]
    raise ValueError("Unsupported Kafka payload type")


async def consume_all_kafka_topics() -> None:
    settings = get_settings()
    if AIOKafkaConsumer is None or AIOKafkaProducer is None:
        logger.warning("aiokafka not installed; kafka consumers disabled")
        return

    topics = [
        settings.kafka_topic_raw,
        settings.kafka_topic_openfda_faers_raw,
        settings.kafka_topic_openfda_recall_raw,
        settings.kafka_topic_pubmed_abstract_raw,
        settings.kafka_topic_opentargets_association_raw,
        settings.kafka_topic_chembl_activity_raw,
        settings.kafka_topic_who_gho_epi_raw,
    ]
    consumer = AIOKafkaConsumer(
        *topics,
        bootstrap_servers=settings.kafka_bootstrap_servers,
        group_id=settings.kafka_group_id,
        enable_auto_commit=True,
        auto_offset_reset=settings.kafka_auto_offset_reset,
    )
    dlq_producer = AIOKafkaProducer(
        bootstrap_servers=settings.kafka_bootstrap_servers,
        value_serializer=lambda value: json.dumps(value, ensure_ascii=False).encode("utf-8"),
    )

    ct_transformer = ClinicalTrialsTransformer()
    ct_loader = ClinicalTrialsLoader()
    tier1_loader = Tier1DataLoader()

    await consumer.start()
    await dlq_producer.start()
    logger.info("storage_kafka_consumers_started")
    try:
        async for message in consumer:
            raw_payload: Any = None
            try:
                raw_payload = _decode_kafka_value(message.value)

                if message.topic == settings.kafka_topic_raw:
                    if not isinstance(raw_payload, dict):
                        raise ValueError("clinicaltrials payload must be dict")
                    transformed = ct_transformer.transform(raw_payload)
                    await ct_loader.load(transformed)
                    continue

                if message.topic == settings.kafka_topic_openfda_faers_raw:
                    await tier1_loader.load_openfda_faers(transform_openfda_faers(raw_payload))
                    continue
                if message.topic == settings.kafka_topic_openfda_recall_raw:
                    await tier1_loader.load_openfda_recall(transform_openfda_recall(raw_payload))
                    continue
                if message.topic == settings.kafka_topic_pubmed_abstract_raw:
                    await tier1_loader.load_pubmed_publications(transform_pubmed(raw_payload))
                    continue
                if message.topic == settings.kafka_topic_opentargets_association_raw:
                    await tier1_loader.load_opentargets_associations(transform_opentargets(raw_payload))
                    continue
                if message.topic == settings.kafka_topic_chembl_activity_raw:
                    await tier1_loader.load_chembl_activities(transform_chembl(raw_payload))
                    continue
                if message.topic == settings.kafka_topic_who_gho_epi_raw:
                    await tier1_loader.load_who_gho_epi(transform_who_gho(raw_payload))
                    continue

                logger.warning("Unhandled topic: %s", message.topic)
            except Exception as exc:  # noqa: BLE001
                logger.exception("kafka_message_processing_failed: %s", exc)
                dlq_topic = (
                    settings.kafka_topic_dlq
                    if message.topic == settings.kafka_topic_raw
                    else settings.kafka_topic_tier1_dlq
                )
                await dlq_producer.send_and_wait(
                    dlq_topic,
                    {
                        "error": str(exc),
                        "topic": message.topic,
                        "partition": message.partition,
                        "offset": message.offset,
                        "raw": raw_payload if isinstance(raw_payload, (dict, list)) else {"raw": str(raw_payload)},
                    },
                )
    except asyncio.CancelledError:
        logger.info("storage_kafka_consumers_cancelled")
        raise
    except Exception as exc:  # noqa: BLE001
        logger.exception("storage_kafka_consumers_crashed: %s", exc)
        raise
    finally:
        with suppress(Exception):
            await consumer.stop()
        with suppress(Exception):
            await dlq_producer.stop()
        logger.info("storage_kafka_consumers_stopped")


@asynccontextmanager
async def lifespan(app: FastAPI):
    try:
        await ensure_storage_tables()
    except Exception as exc:  # noqa: BLE001
        logger.exception("ensure_storage_tables_failed: %s", exc)
    task = asyncio.create_task(consume_all_kafka_topics())
    app.state.kafka_consumer_task = task
    try:
        yield
    finally:
        task.cancel()
        with suppress(asyncio.CancelledError):
            await task


app = FastAPI(title="Storage Service", version="1.1.0", lifespan=lifespan)


@app.get("/health")
async def health() -> dict[str, Any]:
    return {"status": "ok", "service": "storage-service"}


@app.get("/clinical-trials/recent")
async def list_recent_clinical_trials(limit: int = 20):
    try:
        safe_limit = max(1, min(limit, 200))
        query = text(
            """
            SELECT nct_id, brief_title, overall_status, phase, study_type, enrollment_count,
                   lead_sponsor, conditions, interventions, has_results, last_update_post_date, updated_at
            FROM clinical_trials
            ORDER BY updated_at DESC
            LIMIT :limit
            """
        )
        async with get_async_session() as session:
            result = await session.execute(query, {"limit": safe_limit})
            items = [dict(row._mapping) for row in result.fetchall()]
        return {"success": True, "items": items}
    except Exception as exc:  # noqa: BLE001
        logger.exception("list_recent_clinical_trials_failed: %s", exc)
        return {"success": False, "error": str(exc)}


@app.get("/drugs/{drug_name}/adverse-events")
async def list_drug_adverse_events(drug_name: str, limit: int = 100):
    try:
        safe_limit = max(1, min(limit, 500))
        query = text(
            """
            SELECT report_id, drug_name, generic_name, seriousness, receipt_date, reactions, updated_at
            FROM openfda_adverse_events
            WHERE lower(coalesce(drug_name, '')) LIKE lower(:name)
               OR lower(coalesce(generic_name, '')) LIKE lower(:name)
            ORDER BY updated_at DESC
            LIMIT :limit
            """
        )
        async with get_async_session() as session:
            result = await session.execute(query, {"name": f"%{drug_name}%", "limit": safe_limit})
            items = [dict(row._mapping) for row in result.fetchall()]
        return {"success": True, "items": items}
    except Exception as exc:  # noqa: BLE001
        logger.exception("list_drug_adverse_events_failed: %s", exc)
        return {"success": False, "error": str(exc)}


@app.get("/drugs/{drug_name}/activities")
async def list_drug_activities(drug_name: str, limit: int = 100):
    try:
        safe_limit = max(1, min(limit, 500))
        query = text(
            """
            SELECT activity_id, drug_name, chembl_id, target_symbol, target_name,
                   standard_type, standard_value, standard_units, updated_at
            FROM chembl_activities
            WHERE lower(coalesce(drug_name, '')) LIKE lower(:name)
            ORDER BY updated_at DESC
            LIMIT :limit
            """
        )
        async with get_async_session() as session:
            result = await session.execute(query, {"name": f"%{drug_name}%", "limit": safe_limit})
            items = [dict(row._mapping) for row in result.fetchall()]
        return {"success": True, "items": items}
    except Exception as exc:  # noqa: BLE001
        logger.exception("list_drug_activities_failed: %s", exc)
        return {"success": False, "error": str(exc)}


@app.get("/trials/{nct_id}/publications")
async def list_trial_publications(nct_id: str, limit: int = 100):
    try:
        safe_limit = max(1, min(limit, 500))
        query = text(
            """
            SELECT pmid, nct_id, title, journal, pub_date, abstract, authors, updated_at
            FROM pubmed_publications
            WHERE nct_id = :nct_id
            ORDER BY updated_at DESC
            LIMIT :limit
            """
        )
        async with get_async_session() as session:
            result = await session.execute(query, {"nct_id": nct_id, "limit": safe_limit})
            items = [dict(row._mapping) for row in result.fetchall()]
        return {"success": True, "items": items}
    except Exception as exc:  # noqa: BLE001
        logger.exception("list_trial_publications_failed: %s", exc)
        return {"success": False, "error": str(exc)}


@app.get("/targets/{target_symbol}/associations")
async def list_target_associations(target_symbol: str, limit: int = 100):
    try:
        safe_limit = max(1, min(limit, 500))
        query = text(
            """
            SELECT target_symbol, disease_id, disease_name, score, updated_at
            FROM opentargets_associations
            WHERE lower(target_symbol) = lower(:symbol)
            ORDER BY score DESC NULLS LAST, updated_at DESC
            LIMIT :limit
            """
        )
        async with get_async_session() as session:
            result = await session.execute(query, {"symbol": target_symbol, "limit": safe_limit})
            items = [dict(row._mapping) for row in result.fetchall()]
        return {"success": True, "items": items}
    except Exception as exc:  # noqa: BLE001
        logger.exception("list_target_associations_failed: %s", exc)
        return {"success": False, "error": str(exc)}


@app.get("/diseases/{disease_name}/epidemiology")
async def list_disease_epidemiology(disease_name: str, limit: int = 100):
    try:
        safe_limit = max(1, min(limit, 500))
        query = text(
            """
            SELECT disease_name, indicator_code, indicator_name, year, value, unit, country, updated_at
            FROM who_gho_epi_data
            WHERE lower(disease_name) LIKE lower(:name)
            ORDER BY year DESC NULLS LAST, updated_at DESC
            LIMIT :limit
            """
        )
        async with get_async_session() as session:
            result = await session.execute(query, {"name": f"%{disease_name}%", "limit": safe_limit})
            items = [dict(row._mapping) for row in result.fetchall()]
        return {"success": True, "items": items}
    except Exception as exc:  # noqa: BLE001
        logger.exception("list_disease_epidemiology_failed: %s", exc)
        return {"success": False, "error": str(exc)}

