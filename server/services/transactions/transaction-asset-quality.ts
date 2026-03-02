import { TransactionAssetKindValue } from "./transaction-normalizer";

type QualityLevel = "high" | "medium" | "low";

type TransactionAssetQualityInput = {
  assetName?: string | null;
  normalizedAssetName?: string | null;
  assetKind?: TransactionAssetKindValue | null;
  resolutionStatus?: "PENDING" | "RESOLVED" | "BLOCKED" | "IGNORED" | null;
  matchedBy?: string | null;
  confidence?: number | null;
  source?: string | null;
  updatedAt?: Date | string | null;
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

const isBlank = (value: string | null | undefined) => !value || value.trim().length === 0;

export const buildTransactionAssetQualityMeta = (
  input: TransactionAssetQualityInput,
) => {
  const missingFields: string[] = [];
  if (isBlank(input.assetName)) missingFields.push("assetName");
  if (isBlank(input.normalizedAssetName)) missingFields.push("normalizedAssetName");
  if (!input.assetKind) missingFields.push("assetKind");
  if (isBlank(input.source)) missingFields.push("source");

  let score = 0;
  if (!isBlank(input.assetName)) score += 0.25;
  if (!isBlank(input.normalizedAssetName)) score += 0.15;
  if (input.assetKind) score += 0.2;
  if (input.resolutionStatus === "RESOLVED") score += 0.2;
  if (input.matchedBy) score += 0.1;
  if (typeof input.confidence === "number") {
    score += Math.max(0, Math.min(0.1, input.confidence * 0.1));
  }

  const qualityScore = Number(Math.min(1, score).toFixed(4));

  return {
    missingFields,
    source: input.source ?? undefined,
    updatedAt: toIso(input.updatedAt),
    qualityScore,
    qualityLevel: toQualityLevel(qualityScore),
    resolutionStatus: input.resolutionStatus ?? "PENDING",
  };
};
