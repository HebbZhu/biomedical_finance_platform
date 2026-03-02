from __future__ import annotations

from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    service_name: str = "openfda-ingestion-service"
    service_host: str = "0.0.0.0"
    service_port: int = 8000
    log_level: str = "INFO"

    openfda_base_url: str = "https://api.fda.gov"
    request_timeout_seconds: int = 60
    request_max_retries: int = 3
    request_backoff_seconds: float = 1.0

    kafka_bootstrap_servers: str = "kafka:9092"
    kafka_topic_faers_raw: str = "openfda_faers_raw"
    kafka_topic_recall_raw: str = "openfda_recall_raw"
    scheduler_enabled: bool = True


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    return Settings()

