import { describe, expect, it } from "vitest";
import { runQualityGate } from "./quality-gate";

describe("quality gate", () => {
  it("fails when provenance is missing", () => {
    const result = runQualityGate({
      domain: "valuation",
      mode: "research",
      payload: { company_name: "Test Biotech" },
    });
    expect(result.pass).toBe(false);
    expect(
      result.issues.some(
        (issue) => issue.code === "PROVENANCE_SOURCE_TYPE_MISSING",
      ),
    ).toBe(true);
  });

  it("passes for minimally valid research payload", () => {
    const result = runQualityGate({
      domain: "valuation",
      mode: "research",
      payload: { company_name: "Test Biotech", pipelines: [{ name: "P1" }] },
      provenance: {
        sourceType: "manual",
        sourceRef: "unit-test",
        capturedAt: new Date().toISOString(),
      },
    });
    expect(result.pass).toBe(true);
    expect(result.score).toBeGreaterThanOrEqual(result.threshold);
  });

  it("requires stronger disclosure provenance", () => {
    const result = runQualityGate({
      domain: "content_production",
      mode: "disclosure",
      payload: { topic: "NSCLC investment landscape", format: "long_article" },
      provenance: {
        sourceType: "manual",
        sourceRef: "editorial",
      },
    });
    expect(result.pass).toBe(false);
    expect(result.shouldRequireManualReview).toBe(true);
  });
});
