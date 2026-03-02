from __future__ import annotations

from pathlib import Path
import sys

SERVICE_ROOT = Path(__file__).resolve().parents[1]
if str(SERVICE_ROOT) not in sys.path:
    sys.path.insert(0, str(SERVICE_ROOT))
for module_name in [name for name in list(sys.modules) if name == "app" or name.startswith("app.")]:
    sys.modules.pop(module_name, None)

from app.etl.tier1_transformers import (
    transform_chembl,
    transform_openfda_faers,
    transform_opentargets,
    transform_pubmed,
    transform_who_gho,
)


def test_transform_openfda_faers_extracts_core_fields():
    payload = {
        "results": [
            {
                "safetyreportid": "1001",
                "seriousness": "1",
                "receiptdate": "20260301",
                "patient": {
                    "drug": [
                        {
                            "medicinalproduct": "KEYTRUDA",
                            "openfda": {"generic_name": ["pembrolizumab"]},
                        }
                    ],
                    "reaction": [{"reactionmeddrapt": "Rash"}],
                },
            }
        ]
    }
    rows = transform_openfda_faers(payload)
    assert rows[0]["report_id"] == "1001"
    assert rows[0]["drug_name"] == "KEYTRUDA"
    assert rows[0]["generic_name"] == "pembrolizumab"
    assert rows[0]["reactions"] == ["Rash"]


def test_transform_pubmed_extracts_publication_fields():
    rows = transform_pubmed(
        {"results": [{"pmid": "12345", "nct_id": "NCT0001", "title": "Trial paper"}]}
    )
    assert rows[0]["pmid"] == "12345"
    assert rows[0]["nct_id"] == "NCT0001"
    assert rows[0]["title"] == "Trial paper"


def test_transform_opentargets_maps_nested_fields():
    rows = transform_opentargets(
        {
            "results": [
                {"target_symbol": "EGFR", "disease": {"id": "EFO_001", "name": "Lung cancer"}, "score": 0.87}
            ]
        }
    )
    assert rows[0]["target_symbol"] == "EGFR"
    assert rows[0]["disease_id"] == "EFO_001"
    assert rows[0]["disease_name"] == "Lung cancer"
    assert rows[0]["score"] == 0.87


def test_transform_chembl_and_who_gho_basic_mapping():
    chembl_rows = transform_chembl(
        {"results": [{"activity_id": "A1", "drug_name": "DrugA", "molecule_chembl_id": "CHEMBL1"}]}
    )
    assert chembl_rows[0]["activity_id"] == "A1"
    assert chembl_rows[0]["chembl_id"] == "CHEMBL1"

    epi_rows = transform_who_gho(
        {
            "results": [
                {
                    "disease_name": "Lung cancer",
                    "indicator_code": "WHOSIS_000001",
                    "year": 2024,
                    "value": 12.3,
                }
            ]
        }
    )
    assert epi_rows[0]["disease_name"] == "Lung cancer"
    assert epi_rows[0]["indicator_code"] == "WHOSIS_000001"

