import { AliyunBizCompanyProfileResult } from "./company-biz-evidence";

export type StandardBizRow = Record<string, unknown>;

export type StandardBizProfileBuild = {
  ok: boolean;
  profile?: AliyunBizCompanyProfileResult;
  warnings: string[];
  skipReason?: string;
};

const toText = (value: unknown): string => {
  if (value == null) return "";
  return String(value).trim();
};

const read = (row: StandardBizRow, ...keys: string[]): string => {
  for (const key of keys) {
    const text = toText(row[key]);
    if (text) return text;
  }
  return "";
};

const buildRawData = (row: StandardBizRow) => {
  const base = {
    CompanyName: read(row, "company_name", "企业名称"),
    CreditNo: read(row, "unified_credit_code", "统一社会信用代码"),
    CompanyStatus: read(row, "company_status", "企业状态"),
    CompanyType: read(row, "company_type", "企业类型"),
    EstablishDate: read(row, "established_at", "成立日期"),
    Province: read(row, "province", "所在省份"),
    CompanyCode: read(row, "company_code", "公司代码"),
    LegalPerson: read(row, "legal_representative", "法定代表人"),
    IsOnStock: read(row, "is_listed", "是否上市"),
    RegisterAuthority: read(row, "register_authority", "登记机关"),
    Address: read(row, "address", "企业地址"),
    BusinessScope: read(row, "business_scope", "经营范围"),
    Capital: read(row, "registered_capital", "注册资本"),
    RegCapital: read(row, "paid_in_capital", "实缴资本"),
    KeyNo: read(row, "key_no", "KeyNo"),
  };

  const industry = {
    Industry: read(row, "industry", "行业"),
    SubIndustry: read(row, "sub_industry", "子行业"),
  };

  return {
    Base: base,
    Industry: industry,
    股东信息详情: read(row, "shareholder_detail", "股东信息详情"),
    人员信息详情: read(row, "personnel_detail", "人员信息详情"),
    分支机构详情: read(row, "branch_detail", "分支机构详情"),
    变更记录详情: read(row, "change_record_detail", "变更记录详情"),
    经营异常详情: read(row, "abnormal_detail", "经营异常详情"),
    行政处罚详情: read(row, "penalty_detail", "行政处罚详情"),
    失信信息详情: read(row, "dishonesty_detail", "失信信息详情"),
    执行信息详情: read(row, "execution_detail", "执行信息详情"),
    曾用名详情: read(row, "former_name_detail", "曾用名详情"),
    行政许可详情: read(row, "license_detail", "行政许可详情"),
    动产抵押详情: read(row, "mortgage_detail", "动产抵押详情"),
    其他动产抵押详情: read(row, "other_mortgage_detail", "其他动产抵押详情"),
    纳税信息详情: read(row, "tax_detail", "纳税信息详情"),
    抽查检查详情: read(row, "inspection_detail", "抽查检查详情"),
    股权出质详情: read(row, "equity_pledge_detail", "股权出质详情"),
    API调用状态: read(row, "api_status", "API调用状态"),
    错误信息: read(row, "error_message", "错误信息"),
    source_row: read(row, "source_row"),
    source_file: read(row, "source_file"),
  };
};

export const buildStandardBizProfile = (
  row: StandardBizRow,
): StandardBizProfileBuild => {
  const warnings: string[] = [];
  const companyName = read(row, "company_name", "企业名称");
  const creditNo = read(row, "unified_credit_code", "统一社会信用代码");
  const apiStatus = read(row, "api_status", "API调用状态");
  const errorInfo = read(row, "error_message", "错误信息");

  if (!companyName) {
    return {
      ok: false,
      warnings: ["missing_company_name"],
      skipReason: "missing_company_name",
    };
  }

  if (apiStatus && apiStatus !== "成功") {
    warnings.push(`api_status_not_success:${apiStatus}`);
    if (errorInfo) warnings.push(`api_error:${errorInfo}`);
    return { ok: false, warnings, skipReason: "api_status_not_success" };
  }

  if (!creditNo) {
    warnings.push("missing_credit_no");
  }

  const rawData = buildRawData(row);

  const profile: AliyunBizCompanyProfileResult = {
    ok: true,
    request: {
      keyword: companyName,
      endpoint: "standard_biz_xlsx",
      retryCount: 0,
    },
    api: {
      status: 200,
      success: true,
      code: 200,
      msg: apiStatus || "成功",
    },
    base: {
      companyName,
      creditNo: creditNo || undefined,
      companyCode: read(row, "company_code", "公司代码") || undefined,
      legalPerson: read(row, "legal_representative", "法定代表人") || undefined,
      establishDate: read(row, "established_at", "成立日期") || undefined,
      companyStatus: read(row, "company_status", "企业状态") || undefined,
      companyType: read(row, "company_type", "企业类型") || undefined,
      province: read(row, "province", "所在省份") || undefined,
      isOnStock: read(row, "is_listed", "是否上市") || undefined,
    },
    contact: {
      email: read(row, "email", "邮箱") || undefined,
      phoneNumber: read(row, "phone", "电话号码") || undefined,
      website: undefined,
    },
    rawData,
  };

  return { ok: true, profile, warnings };
};
