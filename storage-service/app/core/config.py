from __future__ import annotations

from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    service_name: str = "storage-service"
    service_host: str = "0.0.0.0"
    service_port: int = 8000
    log_level: str = "INFO"

    postgres_dsn: str = "postgresql+asyncpg://postgres:postgres@localhost:5432/postgres"
    neo4j_uri: str = "bolt://localhost:7687"
    neo4j_user: str = "neo4j"
    neo4j_password: str = "neo4j"

    kafka_bootstrap_servers: str = "kafka:9092"
    kafka_topic_raw: str = "clinicaltrials_raw_data"
    kafka_topic_dlq: str = "clinicaltrials_raw_data_dlq"
    kafka_topic_openfda_faers_raw: str = "openfda_faers_raw"
    kafka_topic_openfda_recall_raw: str = "openfda_recall_raw"
    kafka_topic_pubmed_abstract_raw: str = "pubmed_abstract_raw"
    kafka_topic_opentargets_association_raw: str = "opentargets_association_raw"
    kafka_topic_chembl_activity_raw: str = "chembl_activity_raw"
    kafka_topic_who_gho_epi_raw: str = "who_gho_epi_raw"
    kafka_topic_tier1_dlq: str = "tier1_raw_data_dlq"
    kafka_group_id: str = "storage-service-clinicaltrials-consumer"
    kafka_auto_offset_reset: str = "latest"


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    return Settings()
