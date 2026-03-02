from __future__ import annotations

from typing import Any

from sqlalchemy import text

from app.core.database import get_async_session, get_neo4j_driver
from app.utils.logger import get_logger

logger = get_logger(__name__)


class Tier1DataLoader:
    async def load_openfda_faers(self, rows: list[dict[str, Any]]) -> None:
        if not rows:
            return
        upsert = text(
            """
            INSERT INTO openfda_adverse_events
              (report_id, drug_name, generic_name, seriousness, receipt_date, reactions, raw_json, updated_at)
            VALUES
              (:report_id, :drug_name, :generic_name, :seriousness, :receipt_date, :reactions, :raw_json, NOW())
            ON CONFLICT (report_id) DO UPDATE SET
              drug_name = EXCLUDED.drug_name,
              generic_name = EXCLUDED.generic_name,
              seriousness = EXCLUDED.seriousness,
              receipt_date = EXCLUDED.receipt_date,
              reactions = EXCLUDED.reactions,
              raw_json = EXCLUDED.raw_json,
              updated_at = NOW()
            """
        )
        await self._batch_upsert(upsert, rows)
        graph_rows = self._prepare_faers_graph_rows(rows)
        if graph_rows:
            self._load_faers_to_neo4j(graph_rows)

    async def load_openfda_recall(self, rows: list[dict[str, Any]]) -> None:
        if not rows:
            return
        upsert = text(
            """
            INSERT INTO openfda_recalls
              (recall_id, drug_name, classification, reason, report_date, raw_json, updated_at)
            VALUES
              (:recall_id, :drug_name, :classification, :reason, :report_date, :raw_json, NOW())
            ON CONFLICT (recall_id) DO UPDATE SET
              drug_name = EXCLUDED.drug_name,
              classification = EXCLUDED.classification,
              reason = EXCLUDED.reason,
              report_date = EXCLUDED.report_date,
              raw_json = EXCLUDED.raw_json,
              updated_at = NOW()
            """
        )
        await self._batch_upsert(upsert, rows)
        graph_rows = self._prepare_recall_graph_rows(rows)
        if graph_rows:
            self._load_recall_to_neo4j(graph_rows)

    async def load_pubmed_publications(self, rows: list[dict[str, Any]]) -> None:
        if not rows:
            return
        upsert = text(
            """
            INSERT INTO pubmed_publications
              (pmid, nct_id, title, journal, pub_date, abstract, authors, raw_json, updated_at)
            VALUES
              (:pmid, :nct_id, :title, :journal, :pub_date, :abstract, :authors, :raw_json, NOW())
            ON CONFLICT (pmid) DO UPDATE SET
              nct_id = EXCLUDED.nct_id,
              title = EXCLUDED.title,
              journal = EXCLUDED.journal,
              pub_date = EXCLUDED.pub_date,
              abstract = EXCLUDED.abstract,
              authors = EXCLUDED.authors,
              raw_json = EXCLUDED.raw_json,
              updated_at = NOW()
            """
        )
        await self._batch_upsert(upsert, rows)
        self._load_publications_to_neo4j(rows)

    async def load_opentargets_associations(self, rows: list[dict[str, Any]]) -> None:
        if not rows:
            return
        upsert = text(
            """
            INSERT INTO opentargets_associations
              (target_symbol, disease_id, disease_name, score, raw_json, updated_at)
            VALUES
              (:target_symbol, :disease_id, :disease_name, :score, :raw_json, NOW())
            ON CONFLICT (target_symbol, disease_id) DO UPDATE SET
              disease_name = EXCLUDED.disease_name,
              score = EXCLUDED.score,
              raw_json = EXCLUDED.raw_json,
              updated_at = NOW()
            """
        )
        await self._batch_upsert(upsert, rows)
        self._load_opentargets_to_neo4j(rows)

    async def load_chembl_activities(self, rows: list[dict[str, Any]]) -> None:
        if not rows:
            return
        upsert = text(
            """
            INSERT INTO chembl_activities
              (activity_id, drug_name, chembl_id, target_symbol, target_name, standard_type, standard_value, standard_units, raw_json, updated_at)
            VALUES
              (:activity_id, :drug_name, :chembl_id, :target_symbol, :target_name, :standard_type, :standard_value, :standard_units, :raw_json, NOW())
            ON CONFLICT (activity_id) DO UPDATE SET
              drug_name = EXCLUDED.drug_name,
              chembl_id = EXCLUDED.chembl_id,
              target_symbol = EXCLUDED.target_symbol,
              target_name = EXCLUDED.target_name,
              standard_type = EXCLUDED.standard_type,
              standard_value = EXCLUDED.standard_value,
              standard_units = EXCLUDED.standard_units,
              raw_json = EXCLUDED.raw_json,
              updated_at = NOW()
            """
        )
        await self._batch_upsert(upsert, rows)
        graph_rows = self._prepare_chembl_graph_rows(rows)
        if graph_rows:
            self._load_chembl_to_neo4j(graph_rows)

    async def load_who_gho_epi(self, rows: list[dict[str, Any]]) -> None:
        if not rows:
            return
        upsert = text(
            """
            INSERT INTO who_gho_epi_data
              (disease_name, indicator_code, indicator_name, year, value, unit, country, raw_json, updated_at)
            VALUES
              (:disease_name, :indicator_code, :indicator_name, :year, :value, :unit, :country, :raw_json, NOW())
            ON CONFLICT (disease_name, indicator_code, year, country) DO UPDATE SET
              indicator_name = EXCLUDED.indicator_name,
              value = EXCLUDED.value,
              unit = EXCLUDED.unit,
              raw_json = EXCLUDED.raw_json,
              updated_at = NOW()
            """
        )
        await self._batch_upsert(upsert, rows)
        self._load_epi_to_neo4j(rows)

    async def _batch_upsert(self, query, rows: list[dict[str, Any]]) -> None:
        try:
            async with get_async_session() as session:
                for row in rows:
                    await session.execute(query, row)
                await session.commit()
        except Exception as exc:  # noqa: BLE001
            logger.exception("tier1_batch_upsert_failed: %s", exc)
            raise

    def _load_faers_to_neo4j(self, rows: list[dict[str, Any]]) -> None:
        query = """
        UNWIND $rows AS row
        MERGE (d:Drug {name: row.drug_name})
        ON CREATE SET d.dataSource = 'openfda'
        MERGE (ae:AdverseEvent {reportId: row.report_id})
        ON CREATE SET ae.createdAt = datetime(), ae.dataSource = 'openfda'
        SET ae.seriousness = row.seriousness,
            ae.receiptDate = row.receipt_date,
            ae.reactions = row.reactions
        MERGE (d)-[:HAS_ADVERSE_EVENT]->(ae)
        """
        self._run_neo4j_query(query, rows)

    def _load_recall_to_neo4j(self, rows: list[dict[str, Any]]) -> None:
        query = """
        UNWIND $rows AS row
        MERGE (d:Drug {name: row.drug_name})
        ON CREATE SET d.dataSource = 'openfda'
        MERGE (r:DrugRecall {recallId: row.recall_id})
        ON CREATE SET r.createdAt = datetime(), r.dataSource = 'openfda'
        SET r.classification = row.classification,
            r.reason = row.reason,
            r.reportDate = row.report_date
        MERGE (d)-[:HAS_RECALL]->(r)
        """
        self._run_neo4j_query(query, rows)

    def _load_publications_to_neo4j(self, rows: list[dict[str, Any]]) -> None:
        query = """
        UNWIND $rows AS row
        MERGE (p:Publication {pmid: row.pmid})
        ON CREATE SET p.createdAt = datetime(), p.dataSource = 'pubmed'
        SET p.title = row.title,
            p.journal = row.journal,
            p.pubDate = row.pub_date
        WITH p, row
        WHERE row.nct_id IS NOT NULL
        MERGE (ct:ClinicalTrial {nctId: row.nct_id})
        ON CREATE SET ct.dataSource = 'clinicaltrials.gov'
        MERGE (ct)-[:IS_PUBLISHED_IN]->(p)
        """
        self._run_neo4j_query(query, rows)

    def _load_opentargets_to_neo4j(self, rows: list[dict[str, Any]]) -> None:
        query = """
        UNWIND $rows AS row
        MERGE (t:Target {symbol: row.target_symbol})
        ON CREATE SET t.dataSource = 'opentargets'
        MERGE (d:Disease {efoId: row.disease_id})
        ON CREATE SET d.name = row.disease_name, d.dataSource = 'opentargets'
        ON MATCH SET d.name = coalesce(d.name, row.disease_name)
        MERGE (t)-[r:ASSOCIATED_WITH]->(d)
        SET r.association_score = row.score
        """
        self._run_neo4j_query(query, rows)

    def _load_chembl_to_neo4j(self, rows: list[dict[str, Any]]) -> None:
        query = """
        UNWIND $rows AS row
        MERGE (d:Drug {name: row.drug_name})
        ON CREATE SET d.dataSource = 'chembl'
        SET d.chemblId = coalesce(d.chemblId, row.chembl_id),
            d.smiles = coalesce(d.smiles, row.smiles),
            d.molecule_type = coalesce(d.molecule_type, row.molecule_type, 'Unknown')
        MERGE (t:Target {symbol: row.target_symbol})
        ON CREATE SET t.name = row.target_name, t.dataSource = 'chembl'
        MERGE (a:Activity {activityId: row.activity_id})
        ON CREATE SET a.createdAt = datetime(), a.dataSource = 'chembl'
        SET a.standardType = row.standard_type,
            a.standardValue = row.standard_value,
            a.standardUnits = row.standard_units
        MERGE (d)-[:HAS_ACTIVITY_ON]->(t)
        MERGE (d)-[:HAS_ACTIVITY_RECORD]->(a)
        """
        self._run_neo4j_query(query, rows)

    @staticmethod
    def _normalize_text(value: Any) -> str | None:
        if value is None:
            return None
        normalized = str(value).strip()
        return normalized if normalized else None

    def _prepare_faers_graph_rows(self, rows: list[dict[str, Any]]) -> list[dict[str, Any]]:
        prepared: list[dict[str, Any]] = []
        for row in rows:
            drug_name = self._normalize_text(row.get("drug_name")) or self._normalize_text(
                row.get("generic_name")
            )
            report_id = self._normalize_text(row.get("report_id"))
            if not drug_name or not report_id:
                continue
            prepared.append({**row, "drug_name": drug_name, "report_id": report_id})
        return prepared

    def _prepare_recall_graph_rows(self, rows: list[dict[str, Any]]) -> list[dict[str, Any]]:
        prepared: list[dict[str, Any]] = []
        for row in rows:
            drug_name = self._normalize_text(row.get("drug_name"))
            recall_id = self._normalize_text(row.get("recall_id"))
            if not drug_name or not recall_id:
                continue
            prepared.append({**row, "drug_name": drug_name, "recall_id": recall_id})
        return prepared

    def _prepare_chembl_graph_rows(self, rows: list[dict[str, Any]]) -> list[dict[str, Any]]:
        prepared: list[dict[str, Any]] = []
        for row in rows:
            drug_name = self._normalize_text(row.get("drug_name"))
            activity_id = self._normalize_text(row.get("activity_id"))
            target_symbol = self._normalize_text(row.get("target_symbol")) or self._normalize_text(
                row.get("target_name")
            )
            if not drug_name or not activity_id or not target_symbol:
                continue
            prepared.append(
                {
                    **row,
                    "drug_name": drug_name,
                    "activity_id": activity_id,
                    "target_symbol": target_symbol,
                    "target_name": self._normalize_text(row.get("target_name")) or target_symbol,
                    "chembl_id": self._normalize_text(row.get("chembl_id")),
                    "smiles": self._normalize_text(row.get("smiles")),
                    "molecule_type": self._normalize_text(row.get("molecule_type")),
                }
            )
        return prepared

    def _load_epi_to_neo4j(self, rows: list[dict[str, Any]]) -> None:
        query = """
        UNWIND $rows AS row
        MERGE (d:Disease {name: row.disease_name})
        ON CREATE SET d.dataSource = 'who-gho'
        MERGE (e:EpiData {key: row.disease_name + '|' + row.indicator_code + '|' + toString(row.year) + '|' + coalesce(row.country, 'GLOBAL')})
        ON CREATE SET e.createdAt = datetime(), e.dataSource = 'who-gho'
        SET e.indicatorCode = row.indicator_code,
            e.indicatorName = row.indicator_name,
            e.year = row.year,
            e.value = row.value,
            e.unit = row.unit,
            e.country = row.country
        MERGE (d)-[:HAS_EPI_DATA]->(e)
        """
        self._run_neo4j_query(query, rows)

    def _run_neo4j_query(self, query: str, rows: list[dict[str, Any]]) -> None:
        try:
            driver = get_neo4j_driver()
            with driver.session() as session:
                if hasattr(session, "execute_write"):
                    session.execute_write(lambda tx: tx.run(query, rows=rows))
                else:
                    session.write_transaction(lambda tx: tx.run(query, rows=rows))
        except Exception as exc:  # noqa: BLE001
            logger.exception("tier1_neo4j_load_failed: %s", exc)
            raise
