#!/usr/bin/env python3
"""
Normalize standard company business xlsx into JSONL.

Usage:
  python scripts/company_biz_normalize.py \
    --input "D:\\path\\企业工商信息.xlsx" \
    --out-dir "server/data/company-biz"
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
        record["company_name"] = record.get("企业名称", "")
        record["unified_credit_code"] = record.get("统一社会信用代码", "")
        record["company_status"] = record.get("企业状态", "")
        record["company_type"] = record.get("企业类型", "")
        record["established_at"] = record.get("成立日期", "")
        record["business_term_start"] = record.get("营业期限开始", "")
        record["business_term_end"] = record.get("营业期限结束", "")
        record["province"] = record.get("所在省份", "")
        record["company_code"] = record.get("公司代码", "")
        record["key_no"] = record.get("KeyNo", "")
        record["is_listed"] = record.get("是否上市", "")
        record["registered_capital"] = record.get("注册资本", "")
        record["paid_in_capital"] = record.get("实缴资本", "")
        record["legal_representative"] = record.get("法定代表人", "")
        record["register_authority"] = record.get("登记机关", "")
        record["address"] = record.get("企业地址", "")
        record["business_scope"] = record.get("经营范围", "")
        record["email"] = record.get("邮箱", "")
        record["phone"] = record.get("电话号码", "")
        record["industry"] = record.get("行业", "")
        record["sub_industry"] = record.get("子行业", "")
        record["shareholder_detail"] = record.get("股东信息详情", "")
        record["personnel_detail"] = record.get("人员信息详情", "")
        record["branch_detail"] = record.get("分支机构详情", "")
        record["change_record_detail"] = record.get("变更记录详情", "")
        record["abnormal_detail"] = record.get("经营异常详情", "")
        record["penalty_detail"] = record.get("行政处罚详情", "")
        record["dishonesty_detail"] = record.get("失信信息详情", "")
        record["execution_detail"] = record.get("执行信息详情", "")
        record["former_name_detail"] = record.get("曾用名详情", "")
        record["license_detail"] = record.get("行政许可详情", "")
        record["mortgage_detail"] = record.get("动产抵押详情", "")
        record["other_mortgage_detail"] = record.get("其他动产抵押详情", "")
        record["tax_detail"] = record.get("纳税信息详情", "")
        record["inspection_detail"] = record.get("抽查检查详情", "")
        record["equity_pledge_detail"] = record.get("股权出质详情", "")
        record["api_status"] = record.get("API调用状态", "")
        record["error_message"] = record.get("错误信息", "")
        rows.append(record)
    return rows


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--input", required=True, help="Input xlsx path")
    parser.add_argument(
        "--out-dir",
        default="server/data/company-biz",
        help="Output directory for normalized files",
    )
    args = parser.parse_args()

    xlsx_path = Path(args.input).expanduser().resolve()
    out_dir = Path(args.out_dir).expanduser().resolve()
    out_dir.mkdir(parents=True, exist_ok=True)

    if not xlsx_path.exists():
        raise FileNotFoundError(f"Input file not found: {xlsx_path}")

    rows = read_rows(xlsx_path)
    jsonl_path = out_dir / "company_biz_master.jsonl"
    with jsonl_path.open("w", encoding="utf-8") as f:
        for row in rows:
            f.write(json.dumps(row, ensure_ascii=False) + "\n")

    required = [
        "company_name",
        "unified_credit_code",
        "company_status",
        "province",
        "api_status",
    ]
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
    (out_dir / "company_biz_profile.json").write_text(
        json.dumps(profile, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )

    print(json.dumps(profile, ensure_ascii=False))


if __name__ == "__main__":
    main()
