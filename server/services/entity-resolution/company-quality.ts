import { DataQualityAssessor } from "./data-quality";

type JsonRecord = Record<string, unknown>;

type CompanyQualityLevel = "high" | "medium" | "low";

type CompanyLike = {
  unifiedCode?: string | null;
  legalRepresentative?: string | null;
  establishmentDate?: Date | string | null;
  registeredCapital?: string | null;
  businessScope?: string | null;
  industry?: string | null;
  region?: string | null;
  companyStatus?: string | null;
  externalIds?: unknown;
  businessInfoRaw?: unknown;
  updatedAt?: Date | string | null;
};

const COMPANY_MISSING_FIELDS: Array<{ key: keyof CompanyLike; label: string }> = [
  { key: "unifiedCode", label: "unifiedCode" },
  { key: "legalRepresentative", label: "legalRepresentative" },
  { key: "establishmentDate", label: "establishmentDate" },
  { key: "registeredCapital", label: "registeredCapital" },
  { key: "businessScope", label: "businessScope" },
  { key: "industry", label: "industry" },
  { key: "region", label: "region" },
  { key: "companyStatus", label: "companyStatus" },
];

const asRecord = (value: unknown): JsonRecord | null => {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as JsonRecord;
};

const readString = (value: unknown): string | undefined => {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  return trimmed ? trimmed : undefined;
};

const isEmptyValue = (value: unknown) => {
  if (value == null) return true;
  if (typeof value === "string") return value.trim().length === 0;
  if (Array.isArray(value)) return value.length === 0;
  return false;
};

const resolveCompanySource = (company: CompanyLike): string | undefined => {
  const externalIds = asRecord(company.externalIds);
  const externalSource = externalIds ? readString(externalIds.source) : undefined;
  if (externalSource) return externalSource;

  const businessInfoRaw = asRecord(company.businessInfoRaw);
  if (businessInfoRaw) {
    const source = readString(businessInfoRaw.source);
    if (source) return source;
  }

  return undefined;
};

const resolveWarnings = (company: CompanyLike): string[] | undefined => {
  const businessInfoRaw = asRecord(company.businessInfoRaw);
  const parsed = businessInfoRaw ? asRecord(businessInfoRaw.parsed) : null;
  const validation = parsed ? asRecord(parsed.validation) : null;
  const warnings = validation?.warnings;
  return Array.isArray(warnings) ? warnings.map((w) => String(w)) : undefined;
};

const toIso = (value: Date | string | null | undefined) => {
  if (!value) return undefined;
  if (value instanceof Date) return value.toISOString();
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? undefined : parsed.toISOString();
};

const toQualityLevel = (score: number): CompanyQualityLevel => {
  if (score >= 0.85) return "high";
  if (score >= 0.7) return "medium";
  return "low";
};

export const buildCompanyDataQualityMeta = (company: CompanyLike) => {
  const missingFields = COMPANY_MISSING_FIELDS.filter((field) =>
    isEmptyValue(company[field.key]),
  ).map((field) => field.label);

  const qualityScore = DataQualityAssessor.assessCompany(company).overallScore;
  const qualityLevel = toQualityLevel(qualityScore);

  return {
    missingFields,
    source: resolveCompanySource(company),
    updatedAt: toIso(company.updatedAt),
    qualityScore,
    qualityLevel,
    warnings: resolveWarnings(company),
  };
};
