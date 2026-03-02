from __future__ import annotations

from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    service_name: str = "clinicaltrials-ingestion-service"
    service_host: str = "0.0.0.0"
    service_port: int = 8000
    log_level: str = "INFO"

    clinicaltrials_base_url: str = "https://clinicaltrials.gov/api/v2/studies"
    ct_request_timeout_seconds: int = 60
    ct_request_max_retries: int = 3
    ct_request_backoff_seconds: float = 1.0

    kafka_bootstrap_servers: str = "kafka:9092"
    kafka_topic_raw: str = "clinicaltrials_raw_data"

    scheduler_enabled: bool = True


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    return Settings()

