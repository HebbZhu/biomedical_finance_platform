import { describe, expect, it } from "vitest";
import { getModelProviders } from "./modelProviders";

describe("RuleBasedModelProvider", () => {
  it("handles non-string content payloads without crashing", async () => {
    const provider = getModelProviders(["rule_based"])[0];
    const extraction = await provider.extract({
      companyName: "Acme Bio",
      materials: [
        {
          title: "Broken material",
          sourceRef: "internal://test",
          sourceType: "other",
          confidence: 0.2,
          content: undefined as unknown as string,
        },
      ],
    });

    expect(extraction.provider).toBe("rule_based");
    expect(extraction.draft.company_name).toBe("Acme Bio");
  });
});
