import { describe, expect, it } from "vitest";
import { runContentProductionWorkflow } from "./content-workflow";

describe("content production workflow", () => {
  it("runs end-to-end and returns review decision", () => {
    const result = runContentProductionWorkflow({
      topic: "NSCLC weekly update",
      format: "long_article",
      mode: "research",
      sourceMaterials: [
        {
          title: "Regulatory",
          excerpt: "FDA accepted endpoint",
          sourceRef: "fda.gov",
        },
        {
          title: "Company",
          excerpt: "Phase III enrollment completed",
          sourceRef: "ir",
        },
      ],
    });

    expect(result.success).toBe(true);
    expect(result.stages.length).toBeGreaterThanOrEqual(5);
    expect(result.claimReview.summary.total).toBeGreaterThan(0);
    expect(
      result.reviewDecision.action === "publish_ready" ||
        result.reviewDecision.action === "needs_revision",
    ).toBe(true);
  });
});
