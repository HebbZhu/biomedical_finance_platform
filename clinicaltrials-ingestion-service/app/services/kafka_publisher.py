from __future__ import annotations

import json
import logging
from typing import Any

try:
    from aiokafka import AIOKafkaProducer
except ImportError:  # pragma: no cover - dependency guard for degraded startup
    AIOKafkaProducer = None  # type: ignore[assignment]

from app.core.config import get_settings

logger = logging.getLogger(__name__)


class KafkaPublisher:
    def __init__(self, bootstrap_servers: str | None = None) -> None:
        settings = get_settings()
        self.bootstrap_servers = bootstrap_servers or settings.kafka_bootstrap_servers
        self._producer: Any | None = None

    async def start(self) -> None:
        try:
            if self._producer is not None:
                return
            if AIOKafkaProducer is None:
                raise RuntimeError("aiokafka is not installed")

            self._producer = AIOKafkaProducer(
                bootstrap_servers=self.bootstrap_servers,
                value_serializer=lambda value: json.dumps(
                    value,
                    ensure_ascii=False,
                ).encode("utf-8"),
            )
            await self._producer.start()
            logger.info("kafka_publisher_started")
        except Exception as exc:  # noqa: BLE001
            logger.exception("kafka_publisher_start_failed: %s", exc)
            raise

    async def stop(self) -> None:
        try:
            if self._producer is None:
                return
            await self._producer.stop()
            self._producer = None
            logger.info("kafka_publisher_stopped")
        except Exception as exc:  # noqa: BLE001
            logger.exception("kafka_publisher_stop_failed: %s", exc)
            raise

    async def publish(self, topic: str, data: dict[str, Any]) -> None:
        try:
            if self._producer is None:
                raise RuntimeError("Kafka producer has not been started")
            await self._producer.send_and_wait(topic, data)
        except Exception as exc:  # noqa: BLE001
            logger.exception(
                "kafka_publish_failed: %s",
                exc,
                extra={"topic": topic},
            )
            raise

