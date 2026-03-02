import { describe, expect, it } from "vitest";
import { buildRecommendedParams } from "./recommended-params";

describe("buildRecommendedParams", () => {
  it("returns defaults for undefined phase without throwing", () => {
    const result = buildRecommendedParams(undefined);
    expect(result.pos.phase1_to_phase2).toBe(0.6);
    expect(result.pos.phase2_to_phase3).toBe(0.35);
  });

  it("accepts mixed-case phase values", () => {
    const result = buildRecommendedParams("Phase 3");
    expect(result.pos.phase3_to_nda).toBe(0.65);
    expect(result.pos.nda_to_approval).toBe(0.9);
  });

  it("falls back to safe defaults for non-string phase payload", () => {
    const result = buildRecommendedParams({ phase: "Phase 2" });
    expect(result.pos.phase1_to_phase2).toBe(0.6);
    expect(result.pos.phase2_to_phase3).toBe(0.35);
  });
});
