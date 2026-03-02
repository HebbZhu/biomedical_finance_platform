from __future__ import annotations

from typing import Any, Callable

from sqlalchemy import text

from app.core.database import get_async_session, get_neo4j_driver
from app.utils.logger import get_logger

logger = get_logger(__name__)

UPSERT_SQL = text(
    """
    INSERT INTO clinical_trials (
      nct_id,
      brief_title,
      overall_status,
      phase,
      study_type,
      enrollment_count,
      lead_sponsor,
      conditions,
      interventions,
      primary_outcomes,
      has_results,
      last_update_post_date,
      raw_json,
      created_at,
      updated_at
    ) VALUES (
      :nct_id,
      :brief_title,
      :overall_status,
      :phase,
      :study_type,
      :enrollment_count,
      :lead_sponsor,
      :conditions,
      :interventions,
      :primary_outcomes,
      :has_results,
      :last_update_post_date,
      :raw_json,
      NOW(),
      NOW()
    )
    ON CONFLICT (nct_id) DO UPDATE SET
      brief_title = EXCLUDED.brief_title,
      overall_status = EXCLUDED.overall_status,
      phase = EXCLUDED.phase,
      study_type = EXCLUDED.study_type,
      enrollment_count = EXCLUDED.enrollment_count,
      lead_sponsor = EXCLUDED.lead_sponsor,
      conditions = EXCLUDED.conditions,
      interventions = EXCLUDED.interventions,
      primary_outcomes = EXCLUDED.primary_outcomes,
      has_results = EXCLUDED.has_results,
      last_update_post_date = EXCLUDED.last_update_post_date,
      raw_json = EXCLUDED.raw_json,
      updated_at = NOW()
    """
)


class ClinicalTrialsLoader:
    def __init__(
        self,
        session_factory: Callable[..., Any] = get_async_session,
        neo4j_driver_getter: Callable[..., Any] = get_neo4j_driver,
    ) -> None:
        self._session_factory = session_factory
        self._neo4j_driver_getter = neo4j_driver_getter

    async def load(self, transformed_data: dict[str, Any]) -> None:
        try:
            await self._load_to_postgres(transformed_data)
            self._load_to_graph(transformed_data)
        except Exception as exc:  # noqa: BLE001
            logger.exception("clinicaltrials_load_failed: %s", exc)
            raise

    async def _load_to_postgres(self, data: dict[str, Any]) -> None:
        try:
            payload = {
                "nct_id": data.get("nctId"),
                "brief_title": data.get("briefTitle"),
                "overall_status": data.get("overallStatus"),
                "phase": data.get("phase"),
                "study_type": data.get("studyType"),
                "enrollment_count": data.get("enrollmentCount"),
                "lead_sponsor": data.get("leadSponsor"),
                "conditions": data.get("conditions") or [],
                "interventions": data.get("interventions") or [],
                "primary_outcomes": data.get("primaryOutcomes") or [],
                "has_results": bool(data.get("hasResults", False)),
                "last_update_post_date": data.get("lastUpdatePostDate"),
                "raw_json": data.get("rawJson") or {},
            }
            async with self._session_factory() as session:
                await session.execute(UPSERT_SQL, payload)
                await session.commit()
        except Exception as exc:  # noqa: BLE001
            logger.exception("clinicaltrials_postgres_upsert_failed: %s", exc)
            raise

    def _load_to_graph(self, data: dict[str, Any]) -> None:
        try:
            driver = self._neo4j_driver_getter()
            with driver.session() as session:
                if hasattr(session, "execute_write"):
                    session.execute_write(self._load_to_neo4j, data)
                else:
                    session.write_transaction(self._load_to_neo4j, data)
        except Exception as exc:  # noqa: BLE001
            logger.exception("clinicaltrials_neo4j_upsert_failed: %s", exc)
            raise

    @staticmethod
    def _normalize_text(value: Any) -> str | None:
        if value is None:
            return None
        normalized = str(value).strip()
        return normalized if normalized else None

    @classmethod
    def _sanitize_interventions(cls, interventions: Any) -> list[dict[str, Any]]:
        if not isinstance(interventions, list):
            return []
        sanitized: list[dict[str, Any]] = []
        for item in interventions:
            if not isinstance(item, dict):
                continue
            name = cls._normalize_text(item.get("name"))
            if not name:
                continue
            aliases_source = item.get("aliases") if isinstance(item.get("aliases"), list) else []
            aliases = list(
                dict.fromkeys(
                    alias
                    for alias in (cls._normalize_text(alias) for alias in aliases_source)
                    if alias
                )
            )
            sanitized.append(
                {
                    "name": name,
                    "type": cls._normalize_text(item.get("type")),
                    "aliases": aliases,
                }
            )
        return sanitized

    @classmethod
    def _sanitize_conditions(cls, conditions: Any) -> list[str]:
        if not isinstance(conditions, list):
            return []
        return list(
            dict.fromkeys(
                item
                for item in (cls._normalize_text(condition) for condition in conditions)
                if item
            )
        )

    @staticmethod
    def _load_to_neo4j(tx, data: dict[str, Any]) -> None:
        interventions = ClinicalTrialsLoader._sanitize_interventions(
            data.get("interventions") or []
        )
        conditions = ClinicalTrialsLoader._sanitize_conditions(data.get("conditions") or [])
        query = """
        MERGE (t:ClinicalTrial {nctId: $nctId})
        ON CREATE SET t.createdAt = datetime()
        ON MATCH SET t.updatedAt = datetime()
        SET t.briefTitle = $briefTitle,
            t.overallStatus = $overallStatus,
            t.phase = $phase,
            t.studyType = $studyType,
            t.enrollmentCount = $enrollmentCount,
            t.hasResults = $hasResults,
            t.lastUpdatePostDate = $lastUpdatePostDate,
            t.dataSource = 'clinicaltrials.gov',
            t.dataConfidence = 'Verified'

        MERGE (c:Company {name: $leadSponsor})
        ON CREATE SET c.needsReview = true, c.dataSource = 'clinicaltrials.gov'
        MERGE (c)-[:SPONSORS]->(t)

        WITH t
        UNWIND $conditions AS condition
        MERGE (d:Disease {name: condition})
        ON CREATE SET d.dataSource = 'clinicaltrials.gov'
        MERGE (t)-[:STUDIES_DISEASE]->(d)

        WITH t
        UNWIND $interventions AS inv
        MERGE (drug:Drug {name: inv.name})
        ON CREATE SET drug.dataSource = 'clinicaltrials.gov', drug.aliases = inv.aliases
        ON MATCH SET drug.aliases = apoc.coll.toSet(coalesce(drug.aliases, []) + inv.aliases)
        MERGE (t)-[:STUDIES_DRUG]->(drug)
        """
        tx.run(
            query,
            nctId=data.get("nctId"),
            briefTitle=data.get("briefTitle"),
            overallStatus=data.get("overallStatus"),
            phase=data.get("phase"),
            studyType=data.get("studyType"),
            enrollmentCount=data.get("enrollmentCount"),
            hasResults=bool(data.get("hasResults", False)),
            lastUpdatePostDate=data.get("lastUpdatePostDate"),
            leadSponsor=data.get("leadSponsor") or "Unknown Sponsor",
            conditions=conditions,
            interventions=interventions,
        )
