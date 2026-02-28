#!/usr/bin/env python3
"""
Normalize pipeline gold-standard xlsx into staging CSV files.

Usage:
  python scripts/pipeline_gold_normalize.py \
    --input "D:\\path\\管线金标准.xlsx" \
    --out-dir "server/data/pipeline-gold"
"""

from __future__ import annotations

import argparse
import csv
import json
from collections import Counter
from datetime import date, datetime, timezone
from pathlib import Path
from typing import Dict, List, Tuple

import openpyxl


HEADER_MAP = {
    "data_level": "数据层级",
    "drug_name": "药品名称",
    "drug_class_1": "药品类别一",
    "target": "靶点",
    "pharmacology_type": "药理类型",
    "mechanism": "作用机制",
    "org": "研发机构",
    "org_type": "研发机构(类型)",
    "org_parent": "研发机构(母公司)",
    "disease": "疾病",
    "org_country_region": "原研机构所在国家/地区",
    "updated_date": "更新日期",
    "drug_class_2": "药品类别二",
    "drug_class_3": "药品类别三",
    "drug_tag": "药品标签",
    "disease_area": "疾病领域",
    "us_phase": "美国最高研发阶段",
    "global_status": "全球研发状态",
    "cn_phase": "中国最高研发阶段",
    "global_phase": "全球最高研发阶段",
    "other_phase": "其他最高研发阶段",
    "eu_phase": "欧洲最高研发阶段",
    "jp_phase": "日本最高研发阶段",
    "cn_first_ind_date": "中国首个IND日期",
    "cn_first_nda_date": "中国首个NDA日期",
    "drug_aliases": "药品异名",
    "chemical_structure": "化学结构",
    "cn_dosage_form": "中国剂型",
    "update_type": "更新类型",
    "npuid": "NPUID",
    "dar_value": "DAR值",
    "global_phase_start_date": "全球最高研发阶段开始日期",
    "cn_phase_start_date": "中国最高研发阶段开始日期",
    "us_phase_start_date": "美国最高研发阶段开始日期",
    "eu_phase_start_date": "欧洲最高研发阶段开始日期",
    "jp_phase_start_date": "日本最高研发阶段开始日期",
    "other_phase_start_date": "其他最高研发阶段开始日期",
    "suspend_date": "停研日期",
    "first_global_trial_date": "全球首个临床登记日期",
    "trial_result_count": "临床结果数量",
    "trial_result_best": "临床结果最优评价",
    "cn_patent_expiry": "中国化合物/序列专利到期日期",
    "us_patent_expiry": "美国化合物/序列专利到期日期",
}

MASTER_FIELDS = [
    "source_row",
    "npuid",
    "drug_name",
    "drug_aliases",
    "drug_class_1",
    "drug_class_2",
    "drug_class_3",
    "pharmacology_type",
    "mechanism",
    "target_raw",
    "target_list_json",
    "org_raw",
    "org_parent_raw",
    "org_country_region",
    "disease_raw",
    "disease_list_json",
    "disease_area_raw",
    "disease_area_list_json",
    "global_status",
    "cn_phase_raw",
    "global_phase_raw",
    "cn_phase_norm",
    "global_phase_norm",
    "cn_first_ind_date",
    "cn_first_nda_date",
    "first_global_trial_date",
    "trial_result_count",
    "trial_result_best",
    "updated_date",
    "source_file",
]

COMPANY_LINK_FIELDS = [
    "source_row",
    "npuid",
    "drug_name",
    "company_name",
    "company_role",
    "company_raw",
    "company_parent_raw",
    "source_file",
]

INDICATION_LINK_FIELDS = [
    "source_row",
    "npuid",
    "drug_name",
    "indication_name",
    "phase_cn_raw",
    "phase_global_raw",
    "phase_cn_norm",
    "phase_global_norm",
    "global_status",
    "source_file",
]

PHASE_MAP = {
    "临床前": "PRECLINICAL",
    "申报临床": "PRECLINICAL",
    "i期临床": "PHASE_I",
    "i/ii期临床": "PHASE_II",
    "ii期临床": "PHASE_II",
    "ii/iii期临床": "PHASE_III",
    "iii期临床": "PHASE_III",
    "申请上市": "NDA_BLA",
    "批准上市": "APPROVED",
}


def normalize_text(value) -> str:
    if value is None:
        return ""
    if isinstance(value, datetime):
        return value.date().isoformat()
    if isinstance(value, date):
        return value.isoformat()
    return str(value).strip()


def split_multi(value: str) -> List[str]:
    if not value:
        return []
    normalized = (
        value.replace("\r\n", ";")
        .replace("\n", ";")
        .replace("；", ";")
        .replace("|", ";")
    )
    items = [x.strip() for x in normalized.split(";")]
    dedup: List[str] = []
    seen = set()
    for item in items:
        if not item or item in seen:
            continue
        seen.add(item)
        dedup.append(item)
    return dedup


def phase_norm(value: str) -> str:
    if not value:
        return ""
    key = value.strip().lower()
    return PHASE_MAP.get(key, "UNKNOWN")


def read_sheet_rows(xlsx_path: Path) -> Tuple[List[str], List[Dict[str, str]]]:
    wb = openpyxl.load_workbook(xlsx_path, data_only=True)
    ws = wb[wb.sheetnames[0]]
    headers = [normalize_text(ws.cell(1, c).value) for c in range(1, ws.max_column + 1)]
    header_idx = {h: i + 1 for i, h in enumerate(headers)}

    missing = [v for v in HEADER_MAP.values() if v not in header_idx]
    if missing:
        raise RuntimeError(f"Missing required headers in xlsx: {missing}")

    rows: List[Dict[str, str]] = []
    for r in range(2, ws.max_row + 1):
        record: Dict[str, str] = {"source_row": str(r)}
        for key, header in HEADER_MAP.items():
            c = header_idx[header]
            record[key] = normalize_text(ws.cell(r, c).value)
        rows.append(record)
    return headers, rows


def write_csv(path: Path, fieldnames: List[str], rows: List[Dict[str, str]]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("w", encoding="utf-8-sig", newline="") as f:
        writer = csv.DictWriter(f, fieldnames=fieldnames)
        writer.writeheader()
        writer.writerows(rows)


def build_outputs(rows: List[Dict[str, str]], source_file: str):
    master_rows: List[Dict[str, str]] = []
    company_links: List[Dict[str, str]] = []
    indication_links: List[Dict[str, str]] = []

    phase_cn_counter = Counter()
    phase_global_counter = Counter()
    missing_counter = Counter()

    for row in rows:
        npuid = row["npuid"]
        drug_name = row["drug_name"]
        target_list = split_multi(row["target"])
        org_list = split_multi(row["org"])
        disease_list = split_multi(row["disease"])
        disease_area_list = split_multi(row["disease_area"])
        phase_cn = row["cn_phase"]
        phase_global = row["global_phase"]
        phase_cn_n = phase_norm(phase_cn)
        phase_global_n = phase_norm(phase_global)

        phase_cn_counter[phase_cn] += 1
        phase_global_counter[phase_global] += 1

        for key in [
            "drug_name",
            "target",
            "org",
            "disease",
            "cn_phase",
            "global_phase",
            "npuid",
            "updated_date",
            "drug_aliases",
        ]:
            if not row.get(key):
                missing_counter[key] += 1

        master_rows.append(
            {
                "source_row": row["source_row"],
                "npuid": npuid,
                "drug_name": drug_name,
                "drug_aliases": row["drug_aliases"],
                "drug_class_1": row["drug_class_1"],
                "drug_class_2": row["drug_class_2"],
                "drug_class_3": row["drug_class_3"],
                "pharmacology_type": row["pharmacology_type"],
                "mechanism": row["mechanism"],
                "target_raw": row["target"],
                "target_list_json": json.dumps(target_list, ensure_ascii=False),
                "org_raw": row["org"],
                "org_parent_raw": row["org_parent"],
                "org_country_region": row["org_country_region"],
                "disease_raw": row["disease"],
                "disease_list_json": json.dumps(disease_list, ensure_ascii=False),
                "disease_area_raw": row["disease_area"],
                "disease_area_list_json": json.dumps(disease_area_list, ensure_ascii=False),
                "global_status": row["global_status"],
                "cn_phase_raw": phase_cn,
                "global_phase_raw": phase_global,
                "cn_phase_norm": phase_cn_n,
                "global_phase_norm": phase_global_n,
                "cn_first_ind_date": row["cn_first_ind_date"],
                "cn_first_nda_date": row["cn_first_nda_date"],
                "first_global_trial_date": row["first_global_trial_date"],
                "trial_result_count": row["trial_result_count"],
                "trial_result_best": row["trial_result_best"],
                "updated_date": row["updated_date"],
                "source_file": source_file,
            }
        )

        for org in org_list:
            company_links.append(
                {
                    "source_row": row["source_row"],
                    "npuid": npuid,
                    "drug_name": drug_name,
                    "company_name": org,
                    "company_role": "developer",
                    "company_raw": row["org"],
                    "company_parent_raw": row["org_parent"],
                    "source_file": source_file,
                }
            )

        for indication in disease_list:
            indication_links.append(
                {
                    "source_row": row["source_row"],
                    "npuid": npuid,
                    "drug_name": drug_name,
                    "indication_name": indication,
                    "phase_cn_raw": phase_cn,
                    "phase_global_raw": phase_global,
                    "phase_cn_norm": phase_cn_n,
                    "phase_global_norm": phase_global_n,
                    "global_status": row["global_status"],
                    "source_file": source_file,
                }
            )

    profile = {
        "rows": len(rows),
        "master_rows": len(master_rows),
        "company_link_rows": len(company_links),
        "indication_link_rows": len(indication_links),
        "missing": missing_counter,
        "phase_cn_top": phase_cn_counter.most_common(12),
        "phase_global_top": phase_global_counter.most_common(12),
        "generated_at": datetime.now(timezone.utc).isoformat(),
    }

    return master_rows, company_links, indication_links, profile


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--input", required=True, help="Input xlsx path")
    parser.add_argument(
        "--out-dir",
        default="server/data/pipeline-gold",
        help="Output directory for normalized files",
    )
    args = parser.parse_args()

    xlsx_path = Path(args.input).expanduser().resolve()
    out_dir = Path(args.out_dir).expanduser().resolve()

    if not xlsx_path.exists():
        raise FileNotFoundError(f"Input file not found: {xlsx_path}")

    _, rows = read_sheet_rows(xlsx_path)
    master_rows, company_links, indication_links, profile = build_outputs(
        rows, source_file=str(xlsx_path)
    )

    write_csv(out_dir / "pipeline_gold_master.csv", MASTER_FIELDS, master_rows)
    write_csv(
        out_dir / "pipeline_gold_company_links.csv",
        COMPANY_LINK_FIELDS,
        company_links,
    )
    write_csv(
        out_dir / "pipeline_gold_indication_links.csv",
        INDICATION_LINK_FIELDS,
        indication_links,
    )
    (out_dir / "pipeline_gold_profile.json").write_text(
        json.dumps(profile, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )

    print(json.dumps(profile, ensure_ascii=False))


if __name__ == "__main__":
    main()
