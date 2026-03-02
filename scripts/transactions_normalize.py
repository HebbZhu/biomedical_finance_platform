#!/usr/bin/env python3
"""
Normalize pharma transactions xlsx into JSONL.

Usage:
  python scripts/transactions_normalize.py \
    --input "D:\\path\\医药交易.xlsx" \
    --out-dir "server/data/transactions"
"""

from __future__ import annotations

import argparse
import json
from datetime import date, datetime, timezone
from pathlib import Path
from typing import Dict, List

import openpyxl


def normalize_text(value) -> str:
    if value is None:
        return ""
    if isinstance(value, datetime):
        return value.strftime("%Y-%m-%d %H:%M:%S")
    if isinstance(value, date):
        return value.isoformat()
    return str(value).strip()


def read_rows(xlsx_path: Path) -> List[Dict[str, str]]:
    wb = openpyxl.load_workbook(xlsx_path, data_only=True)
    ws = wb[wb.sheetnames[0]]
    headers = [normalize_text(ws.cell(1, c).value) for c in range(1, ws.max_column + 1)]

    rows: List[Dict[str, str]] = []
    for r in range(2, ws.max_row + 1):
        record: Dict[str, str] = {
            "source_row": str(r),
            "source_file": str(xlsx_path),
        }
        for idx, header in enumerate(headers, start=1):
            record[header] = normalize_text(ws.cell(r, idx).value)

        # Canonical aliases for stable downstream parsing.
        record["deal_name"] = record.get("交易名称", "")
        record["hot_tags"] = record.get("热门标签", "")
        record["deal_date"] = record.get("交易时间", "")
        record["seller"] = record.get("转让方", "")
        record["buyer"] = record.get("受让方", "")
        record["deal_type_l1"] = record.get("交易类型一", "")
        record["deal_type_l2"] = record.get("交易类型二", "")
        record["total_amount_musd_raw"] = record.get("总金额(百万)/美元", "")
        record["upfront_amount_musd_raw"] = record.get("首付款(百万)/美元", "")
        record["milestone_amount_musd_raw"] = record.get("里程碑(百万)/美元", "")
        record["deal_status"] = record.get("当前状态", "")
        record["asset_name"] = record.get("项目名称", "")
        record["asset_type"] = record.get("项目类型", "")
        record["targets"] = record.get("靶点", "")
        record["pharmacology_type"] = record.get("药理类型", "")
        record["mechanism"] = record.get("作用机制", "")
        record["disease"] = record.get("疾病", "")
        record["disease_area"] = record.get("疾病领域", "")
        record["phase_at_deal"] = record.get("研发阶段(交易时)", "")
        record["rights_info"] = record.get("权益信息", "")
        record["project_status"] = record.get("项目当前状态", "")
        record["global_status"] = record.get("全球研发状态", "")
        record["global_phase"] = record.get("全球最高研发阶段", "")
        record["global_phase_start_date"] = record.get("全球最高研发阶段开始时间", "")
        record["cn_phase"] = record.get("中国最高研发阶段", "")
        rows.append(record)
    return rows


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--input", required=True, help="Input xlsx path")
    parser.add_argument(
        "--out-dir",
        default="server/data/transactions",
        help="Output directory for normalized files",
    )
    args = parser.parse_args()

    xlsx_path = Path(args.input).expanduser().resolve()
    out_dir = Path(args.out_dir).expanduser().resolve()
    out_dir.mkdir(parents=True, exist_ok=True)

    if not xlsx_path.exists():
        raise FileNotFoundError(f"Input file not found: {xlsx_path}")

    rows = read_rows(xlsx_path)
    jsonl_path = out_dir / "transactions_master.jsonl"
    with jsonl_path.open("w", encoding="utf-8") as f:
        for row in rows:
            f.write(json.dumps(row, ensure_ascii=False) + "\n")

    required = ["deal_name", "deal_date", "seller", "buyer"]
    missing_counter = {key: 0 for key in required}
    for row in rows:
        for key in required:
            if not row.get(key):
                missing_counter[key] += 1

    profile = {
        "rows": len(rows),
        "missing": missing_counter,
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "source_file": str(xlsx_path),
        "output": str(jsonl_path),
    }
    (out_dir / "transactions_profile.json").write_text(
        json.dumps(profile, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )

    print(json.dumps(profile, ensure_ascii=False))


if __name__ == "__main__":
    main()
