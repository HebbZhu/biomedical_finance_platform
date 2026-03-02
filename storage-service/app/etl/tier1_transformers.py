from __future__ import annotations

from typing import Any


def _to_list(payload: Any) -> list[dict[str, Any]]:
    if isinstance(payload, list):
        return [item for item in payload if isinstance(item, dict)]
    if isinstance(payload, dict):
        if isinstance(payload.get("results"), list):
            return [item for item in payload["results"] if isinstance(item, dict)]
        return [payload]
    return []


def transform_openfda_faers(payload: Any) -> list[dict[str, Any]]:
    items = _to_list(payload)
    transformed: list[dict[str, Any]] = []
    for event in items:
        patient = event.get("patient") or {}
        drugs = patient.get("drug") or []
        first_drug = drugs[0] if drugs and isinstance(drugs[0], dict) else {}
        openfda = first_drug.get("openfda") or {}
        medicinalproduct = first_drug.get("medicinalproduct")
        generic_names = openfda.get("generic_name") or []
        reactions = patient.get("reaction") or []
        transformed.append(
            {
                "report_id": str(event.get("safetyreportid") or ""),
                "drug_name": medicinalproduct or (openfda.get("brand_name") or [None])[0],
                "generic_name": generic_names[0] if generic_names else None,
                "seriousness": event.get("seriousness"),
                "receipt_date": event.get("receiptdate"),
                "reactions": [
                    item.get("reactionmeddrapt")
                    for item in reactions
                    if isinstance(item, dict) and item.get("reactionmeddrapt")
                ],
                "raw_json": event,
            }
        )
    return [item for item in transformed if item["report_id"]]


def transform_openfda_recall(payload: Any) -> list[dict[str, Any]]:
    items = _to_list(payload)
    transformed: list[dict[str, Any]] = []
    for item in items:
        recall_id = item.get("recall_number") or item.get("event_id") or item.get("id")
        transformed.append(
            {
                "recall_id": str(recall_id or ""),
                "drug_name": item.get("product_description") or item.get("product_type"),
                "classification": item.get("classification"),
                "reason": item.get("reason_for_recall"),
                "report_date": item.get("report_date"),
                "raw_json": item,
            }
        )
    return [item for item in transformed if item["recall_id"]]


def transform_pubmed(payload: Any) -> list[dict[str, Any]]:
    items = _to_list(payload)
    transformed: list[dict[str, Any]] = []
    for item in items:
        pmid = item.get("pmid")
        transformed.append(
            {
                "pmid": str(pmid or ""),
                "nct_id": item.get("nct_id"),
                "title": item.get("title"),
                "journal": item.get("journal"),
                "pub_date": item.get("pub_date"),
                "abstract": item.get("abstract"),
                "authors": item.get("authors") if isinstance(item.get("authors"), list) else [],
                "raw_json": item,
            }
        )
    return [item for item in transformed if item["pmid"]]


def transform_opentargets(payload: Any) -> list[dict[str, Any]]:
    items = _to_list(payload)
    transformed: list[dict[str, Any]] = []
    for item in items:
        transformed.append(
            {
                "target_symbol": item.get("target_symbol") or item.get("target"),
                "disease_id": item.get("disease_id") or (item.get("disease") or {}).get("id"),
                "disease_name": item.get("disease_name") or (item.get("disease") or {}).get("name"),
                "score": item.get("score"),
                "raw_json": item,
            }
        )
    return [
        item
        for item in transformed
        if item["target_symbol"] and item["disease_id"]
    ]


def transform_chembl(payload: Any) -> list[dict[str, Any]]:
    items = _to_list(payload)
    transformed: list[dict[str, Any]] = []
    for item in items:
        transformed.append(
            {
                "activity_id": item.get("activity_id") or item.get("document_chembl_id"),
                "drug_name": item.get("drug_name") or item.get("molecule_pref_name"),
                "chembl_id": item.get("molecule_chembl_id"),
                "target_symbol": item.get("target_symbol"),
                "target_name": item.get("target_name"),
                "smiles": item.get("smiles") or item.get("canonical_smiles"),
                "molecule_type": item.get("molecule_type"),
                "standard_type": item.get("standard_type"),
                "standard_value": str(item.get("standard_value")) if item.get("standard_value") is not None else None,
                "standard_units": item.get("standard_units"),
                "raw_json": item,
            }
        )
    return [item for item in transformed if item["activity_id"]]


def transform_who_gho(payload: Any) -> list[dict[str, Any]]:
    items = _to_list(payload)
    transformed: list[dict[str, Any]] = []
    for item in items:
        transformed.append(
            {
                "disease_name": item.get("disease_name") or item.get("topic"),
                "indicator_code": item.get("indicator_code") or item.get("indicator"),
                "indicator_name": item.get("indicator_name") or item.get("indicator_label"),
                "year": item.get("year"),
                "value": item.get("value"),
                "unit": item.get("unit"),
                "country": item.get("country") or item.get("spatial_dim"),
                "raw_json": item,
            }
        )
    return [
        item
        for item in transformed
        if item["disease_name"] and item["indicator_code"]
    ]
