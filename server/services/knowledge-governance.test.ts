import { describe, expect, it } from "vitest";
import { validateRelationByOntologyV1 } from "./knowledge-governance";

describe("knowledge governance ontology", () => {
  it("accepts whitelisted relation", () => {
    const result = validateRelationByOntologyV1({
      relationType: "treats",
      sourceType: "drug",
      targetType: "indication",
    });
    expect(result.pass).toBe(true);
  });

  it("rejects non-whitelisted relation", () => {
    const result = validateRelationByOntologyV1({
      relationType: "random_relation",
      sourceType: "company",
      targetType: "drug",
    });
    expect(result.pass).toBe(false);
    expect(result.code).toBe("RELATION_NOT_IN_WHITELIST");
  });
});
