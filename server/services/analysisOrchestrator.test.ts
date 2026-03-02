import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CompanyAnalysisDraft } from "../providers/types";

const createDraft = (): CompanyAnalysisDraft => ({
  company_name: "Test Biotech",
  summary: "Synthetic analysis draft",
  financials: {
    cash_equivalents: 100,
    total_debt: 20,
    shares_outstanding: 10,
  },
  platform: {
    value: 120,
    description: "Platform summary",
  },
  pipelines: [
    {
      name: "Asset A",
      indications: [
        {
          name: "NSCLC",
          phase: "Phase 2",
          params: {
            target_patients: 1000,
            price_per_patient: 10000,
          },
          ai_analysis: {
            summary: "evidence",
            confidence: 0.8,
            source: "mock",
            reasoning: "mocked",
          },
        },
      ],
    },
  ],
});

vi.mock("../config", () => ({
  ANALYSIS_ENABLE_PENDING_PARAM_CANDIDATES: true,
  ANALYSIS_MODEL_PROVIDERS: ["mock-model"],
  ANALYSIS_SOURCE_LIMIT: 6,
}));

vi.mock("../providers/sourceProviders", () => ({
  getSourceProviders: () => [
    {
      name: "mock-source",
      collect: vi.fn().mockResolvedValue([
        {
          title: "source-1",
          sourceRef: "https://example.com/1",
          sourceType: "report",
          confidence: 0.8,
          content: "material content",
        },
      ]),
    },
  ],
}));

vi.mock("../providers/modelProviders", () => ({
  getModelProviders: () => [
    {
      name: "mock-model",
      extract: vi.fn().mockResolvedValue({
        provider: "mock-model",
        confidence: 0.82,
        draft: createDraft(),
        reasoning: "mock extraction",
      }),
      getPromptPreview: vi.fn().mockReturnValue({
        provider: "mock-model",
        model: "mock-model-v1",
        endpoint: "mock://model",
        system_prompt: "system",
        user_prompt: "{}",
        source_list: [],
      }),
    },
  ],
}));

vi.mock("./paramGapPlanner", () => ({
  buildGapPlanFromDraft: vi.fn().mockResolvedValue({
    prompt_library_version: "v1",
    gap_count: 0,
    gaps: [],
  }),
}));

vi.mock("./materialPersistence", () => ({
  persistSourceMaterials: vi.fn().mockResolvedValue([
    { id: "doc-1", title: "Persisted source", sourceRef: "internal://1", sourceType: "report" },
  ]),
}));

vi.mock("./retrievalQueryPlanner", () => ({
  buildRetrievalQueries: vi.fn().mockReturnValue([
    { id: "q1", query: "test biotech nsclc", intent: "pipeline_trial" },
  ]),
}));

vi.mock("../clients/ie-extractor-client", () => ({
  runIeExtractorShadow: vi.fn().mockResolvedValue({
    processed: 1,
    extracted: 1,
  }),
}));

vi.mock("./ie-shadow-metrics", () => ({
  persistIeShadowRun: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("../observability/logger", () => ({
  log: vi.fn(),
}));

vi.mock("../db/prisma", () => ({
  default: {
    referenceParam: {
      create: vi.fn().mockResolvedValue({ id: "param-1" }),
    },
  },
}));

describe("analysisOrchestrator", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("runs company analysis end-to-end with mocked providers", async () => {
    const { runCompanyAnalysis } = await import("./analysisOrchestrator");
    const progress: Array<{ value: number; step: string }> = [];

    const result = await runCompanyAnalysis({
      taskId: "task-1",
      tenantId: "tenant-1",
      companyName: "Test Biotech",
      region: "US",
      onProgress: async (value, step) => {
        progress.push({ value, step });
      },
    });

    expect(result.company_name).toBe("Test Biotech");
    expect(result.pipelines.length).toBeGreaterThan(0);
    expect(result.metadata?.source_count).toBeGreaterThan(0);
    expect(result.metadata?.gap_plan?.gap_count).toBe(0);
    expect(progress.some((item) => item.step === "finalizing")).toBe(true);
  });
});
