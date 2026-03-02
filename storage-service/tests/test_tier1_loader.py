from __future__ import annotations

from pathlib import Path
import sys

SERVICE_ROOT = Path(__file__).resolve().parents[1]
if str(SERVICE_ROOT) not in sys.path:
    sys.path.insert(0, str(SERVICE_ROOT))
for module_name in [name for name in list(sys.modules) if name == "app" or name.startswith("app.")]:
    sys.modules.pop(module_name, None)

from app.etl.tier1_loader import Tier1DataLoader


def test_prepare_faers_graph_rows_uses_generic_name_fallback():
    loader = Tier1DataLoader()
    rows = [
        {
            "report_id": "R-1",
            "drug_name": "",
            "generic_name": "Pembrolizumab",
        },
        {
            "report_id": "R-2",
            "drug_name": None,
            "generic_name": None,
        },
    ]

    prepared = loader._prepare_faers_graph_rows(rows)
    assert prepared == [
        {
            "report_id": "R-1",
            "drug_name": "Pembrolizumab",
            "generic_name": "Pembrolizumab",
        }
    ]


def test_prepare_chembl_graph_rows_requires_keys_and_normalizes_target():
    loader = Tier1DataLoader()
    rows = [
        {
            "activity_id": "ACT-1",
            "drug_name": " Drug X ",
            "target_symbol": "",
            "target_name": " EGFR ",
            "chembl_id": "CHEMBL123",
        },
        {
            "activity_id": "ACT-2",
            "drug_name": "",
            "target_symbol": "BRAF",
        },
    ]

    prepared = loader._prepare_chembl_graph_rows(rows)
    assert prepared == [
        {
            "activity_id": "ACT-1",
            "drug_name": "Drug X",
            "target_symbol": "EGFR",
            "target_name": "EGFR",
            "chembl_id": "CHEMBL123",
            "smiles": None,
            "molecule_type": None,
        }
    ]
