import { DataQualityAssessor } from "./data-quality";

type QualityLevel = "high" | "medium" | "low";

type DrugLike = {
  standardName?: string | null;
  companyId?: string | null;
  drugType?: string | null;
  targets?: string[] | null;
  indications?: string[] | null;
  externalIds?: unknown;
  updatedAt?: Date | string | null;
};

type JsonRecord = Record<string, unknown>;

const DRUG_MISSING_FIELDS: Array<{ key: keyof DrugLike; label: string }> = [
  { key: "standardName", label: "standardName" },
  { key: "companyId", label: "companyId" },
  { key: "drugType", label: "drugType" },
  { key: "targets", label: "targets" },
  { key: "indications", label: "indications" },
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

const toIso = (value: Date | string | null | undefined) => {
  if (!value) return undefined;
  if (value instanceof Date) return value.toISOString();
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? undefined : parsed.toISOString();
};

const toQualityLevel = (score: number): QualityLevel => {
  if (score >= 0.85) return "high";
  if (score >= 0.7) return "medium";
  return "low";
};

const resolveDrugSource = (drug: DrugLike) => {
  const externalIds = asRecord(drug.externalIds);
  if (!externalIds) return undefined;
  return readString(externalIds.source) ?? readString(externalIds.importSource);
};

export const buildDrugDataQualityMeta = (drug: DrugLike) => {
  const missingFields = DRUG_MISSING_FIELDS.filter((field) =>
    isEmptyValue(drug[field.key]),
  ).map((field) => field.label);

  const qualityScore = DataQualityAssessor.assessDrug(drug).overallScore;
  const qualityLevel = toQualityLevel(qualityScore);

  return {
    missingFields,
    source: resolveDrugSource(drug),
    updatedAt: toIso(drug.updatedAt),
    qualityScore,
    qualityLevel,
  };
};
