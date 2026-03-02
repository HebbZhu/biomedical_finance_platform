from __future__ import annotations

import json
from pathlib import Path
import sys

SERVICE_ROOT = Path(__file__).resolve().parents[1]
if str(SERVICE_ROOT) not in sys.path:
    sys.path.insert(0, str(SERVICE_ROOT))
for module_name in [name for name in list(sys.modules) if name == "app" or name.startswith("app.")]:
    sys.modules.pop(module_name, None)

from app.etl.clinicaltrials_transformer import ClinicalTrialsTransformer


def _load_fixture() -> dict:
    fixture_path = Path(__file__).parent / "fixtures" / "clinical_trial_sample.json"
    return json.loads(fixture_path.read_text(encoding="utf-8"))


def test_transform_extracts_required_fields():
    transformer = ClinicalTrialsTransformer()
    raw = _load_fixture()

    transformed = transformer.transform(raw)
    assert transformed["nctId"] == "NCT01234567"
    assert transformed["briefTitle"] == "Pembrolizumab in Advanced Solid Tumors"
    assert transformed["overallStatus"] == "RECRUITING"
    assert transformed["lastUpdatePostDate"] == "2026-02-28"
    assert transformed["phase"] == "PHASE2"
    assert transformed["studyType"] == "INTERVENTIONAL"
    assert transformed["enrollmentCount"] == 150
    assert transformed["conditions"] == [
        "Non-Small Cell Lung Cancer",
        "Melanoma",
    ]
    assert transformed["leadSponsor"] == "Merck Sharp & Dohme LLC"
    assert transformed["primaryOutcomes"] == [
        "Objective Response Rate",
        "Progression-Free Survival",
    ]
    assert transformed["hasResults"] is True
    assert isinstance(transformed["rawJson"], dict)


def test_parse_interventions_extracts_other_names_aliases():
    transformer = ClinicalTrialsTransformer()
    interventions = [
        {
            "name": "Pembrolizumab",
            "type": "DRUG",
            "otherNames": ["MK-3475", "KEYTRUDA"],
        },
        {
            "name": "Engineered T Cell",
            "type": "BIOLOGICAL",
            "otherNames": ["CAR-T"],
        },
    ]

    parsed = transformer._parse_interventions(interventions)
    assert parsed == [
        {
            "name": "Pembrolizumab",
            "type": "DRUG",
            "aliases": ["MK-3475", "KEYTRUDA"],
        },
        {
            "name": "Engineered T Cell",
            "type": "BIOLOGICAL",
            "aliases": ["CAR-T"],
        },
    ]


def test_parse_interventions_skips_blank_name_and_deduplicates_aliases():
    transformer = ClinicalTrialsTransformer()
    interventions = [
        {
            "name": "   ",
            "type": "DRUG",
            "otherNames": ["A", "A", " "],
        },
        {
            "name": "Drug X",
            "type": "DRUG",
            "otherNames": ["X-01", "X-01", "X Prime"],
        },
    ]

    parsed = transformer._parse_interventions(interventions)
    assert parsed == [
        {
            "name": "Drug X",
            "type": "DRUG",
            "aliases": ["X-01", "X Prime"],
        }
    ]