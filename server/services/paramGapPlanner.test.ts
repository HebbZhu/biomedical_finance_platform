import { beforeEach, describe, expect, it, vi } from "vitest";

const { findFirstMock } = vi.hoisted(() => ({
  findFirstMock: vi.fn(),
}));

vi.mock("../db/prisma", () => ({
  default: {
    referenceParam: {
      findFirst: findFirstMock,
    },
  },
}));

import { buildGapPlanFromDraft } from "./paramGapPlanner";

describe("buildGapPlanFromDraft", () => {
  beforeEach(() => {
    findFirstMock.mockReset();
    // No approved parameter exists, so planner should generate all required gaps.
    findFirstMock.mockResolvedValue(null);
  });

  it("skips incomplete indication rows without crashing", async () => {
    const result = await buildGapPlanFromDraft({
      tenantId: "tenant-test",
      region: "GLOBAL",
      draft: {
        company_name: "Acme Bio",
        pipelines: [
          {
            name: "Pipeline A",
            indications: [
              {
                // Missing indication name from model output should be ignored safely.
                name: undefined as unknown as string,
                phase: "Phase 2",
                ai_analysis: {
                  summary: "incomplete",
                  confidence: 0.5,
                  source: "mock",
                  reasoning: "mock",
                },
              },
              {
                name: "non-small cell lung cancer",
                phase: "Phase 2",
                ai_analysis: {
                  summary: "ok",
                  confidence: 0.8,
                  source: "mock",
                  reasoning: "mock",
                },
              },
            ],
          },
        ],
      } as any,
    });

    expect(result.gap_count).toBeGreaterThan(0);
    expect(
      result.gaps.some(
        (item) =>
          item.scopeLevel !== "baseline" &&
          (!item.indicationName || item.indicationName.trim().length === 0),
      ),
    ).toBe(false);
    expect(
      result.gaps.some((item) =>
        item.suggestedQueries.some((query) => query.toLowerCase().includes("undefined")),
      ),
    ).toBe(false);
  });
});
