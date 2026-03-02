from __future__ import annotations

from typing import Any

from app.utils.logger import get_logger

logger = get_logger(__name__)


class ClinicalTrialsTransformer:
    def transform(self, raw_study: dict[str, Any]) -> dict[str, Any]:
        try:
            protocol = raw_study.get("protocolSection", {})
            identification = protocol.get("identificationModule", {})
            status = protocol.get("statusModule", {})
            design = protocol.get("designModule", {})
            conditions_module = protocol.get("conditionsModule", {})
            sponsor_module = protocol.get("sponsorCollaboratorsModule", {})
            outcomes_module = protocol.get("outcomesModule", {})
            arms_module = protocol.get("armsInterventionsModule", {})

            phases = design.get("phases") or []
            enrollment_count = (design.get("enrollmentInfo") or {}).get("count")
            primary_outcomes = outcomes_module.get("primaryOutcomes") or []

            return {
                "nctId": identification.get("nctId"),
                "briefTitle": identification.get("briefTitle"),
                "overallStatus": status.get("overallStatus"),
                "lastUpdatePostDate": (status.get("lastUpdatePostDateStruct") or {}).get("date"),
                "phase": phases[0] if phases else "NA",
                "studyType": design.get("studyType"),
                "enrollmentCount": self._to_int(enrollment_count),
                "conditions": conditions_module.get("conditions") or [],
                "leadSponsor": (sponsor_module.get("leadSponsor") or {}).get("name"),
                "interventions": self._parse_interventions(arms_module.get("interventions") or []),
                "primaryOutcomes": [
                    item.get("measure")
                    for item in primary_outcomes
                    if isinstance(item, dict) and item.get("measure")
                ],
                "hasResults": bool(raw_study.get("hasResults", False)),
                "rawJson": raw_study,
            }
        except Exception as exc:  # noqa: BLE001
            logger.exception("clinicaltrials_transform_failed: %s", exc)
            raise

    @staticmethod
    def _to_int(value: Any) -> int | None:
        if value is None:
            return None
        try:
            return int(value)
        except (TypeError, ValueError):
            return None

    def _parse_interventions(self, interventions: list[Any]) -> list[dict[str, Any]]:
        parsed: list[dict[str, Any]] = []
        for intervention in interventions:
            if not isinstance(intervention, dict):
                continue
            name = str(intervention.get("name") or "").strip()
            if not name:
                continue
            aliases = intervention.get("otherNames") or []
            unique_aliases = list(
                dict.fromkeys(
                    str(alias).strip()
                    for alias in aliases
                    if str(alias).strip()
                )
            )
            parsed.append(
                {
                    "name": name,
                    "type": intervention.get("type"),
                    "aliases": unique_aliases,
                }
            )
        return parsed
