import { describe, expect, it } from "vitest";
import { buildTransactionAssetQualityMeta } from "./transaction-asset-quality";

describe("transaction-asset-quality", () => {
  it("returns high quality for resolved drug asset", () => {
    const quality = buildTransactionAssetQualityMeta({
      assetName: "APP13007",
      normalizedAssetName: "app13007",
      assetKind: "DRUG",
      resolutionStatus: "RESOLVED",
      matchedBy: "dictionary",
      confidence: 0.99,
      source: "pharma_magic_transactions",
      updatedAt: new Date("2026-03-01T00:00:00.000Z"),
    });

    expect(quality.missingFields).toEqual([]);
    expect(quality.qualityLevel).toBe("high");
  });

  it("returns missing fields for incomplete record", () => {
    const quality = buildTransactionAssetQualityMeta({
      assetName: "",
      normalizedAssetName: "",
      assetKind: null,
      resolutionStatus: "PENDING",
      source: "",
    });

    expect(quality.missingFields).toContain("assetName");
    expect(quality.missingFields).toContain("source");
    expect(quality.qualityLevel).toBe("low");
  });
});
