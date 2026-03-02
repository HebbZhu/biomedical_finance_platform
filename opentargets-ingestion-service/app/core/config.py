from __future__ import annotations

from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    service_name: str = "opentargets-ingestion-service"
    service_host: str = "0.0.0.0"
    service_port: int = 8000
    log_level: str = "INFO"

    graphql_url: str = "https://api.platform.opentargets.org/api/v4/graphql"
    request_timeout_seconds: int = 60
    request_max_retries: int = 3
    request_backoff_seconds: float = 1.0

    kafka_bootstrap_servers: str = "kafka:9092"
    kafka_topic_opentargets_association_raw: str = "opentargets_association_raw"
    default_target_symbols: str = "EGFR,PDCD1,VEGFA"
    scheduler_enabled: bool = True


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    return Settings()

