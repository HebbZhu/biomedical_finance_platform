import { describe, it, expect, beforeEach, vi } from "vitest";
import { runCompanyAnalysis } from "./analysisOrchestrator";
import type { SourceMaterial, RetrievalQuery, ModelExtraction } from "./providers/types";

vi.mock("../db/prisma", () => ({
  default: {
    companyAnalysisTask: {
      create: vi.fn().mockResolvedValue({ id: "task-123" }),
      update: vi.fn().mockResolvedValue({ id: "task-123" }),
      findUnique: vi.fn().mockResolvedValue(null),
    },
    sourceMaterial: {
      createMany: vi.fn().mockResolvedValue({ count: 10 }),
    },
    paramCandidate: {
      createMany: vi.fn().mockResolvedValue({ count: 5 }),
    },
  },
}));

vi.mock("../config", () => ({
  ANALYSIS_ENABLE_PENDING_PARAM_CANDIDATES: true,
  ANALYSIS_MODEL_PROVIDERS: ["openai"],
  ANALYSIS_SOURCE_LIMIT: 50,
}));

vi.mock("../providers/sourceProviders", () => ({
  getSourceProviders: () => [
    {
      name: "mock-provider",
      collect: vi.fn().mockResolvedValue([
        {
          sourceRef: "test-source",
          title: "Test Article",
          content: "Test content about biotech company",
          url: "https://example.com",
          retrievedAt: new Date().toISOString(),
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
        confidence: 0.9,
        extracted: {
          pipeline: [{ name: "Test Drug", indication: "Cancer" }],
        },
      }),
    },
  ],
}));

vi.mock("../observability/logger", () => ({
  log: vi.fn(),
}));

vi.mock("../clients/ie-extractor-client", () => ({
  runIeExtractorShadow: vi.fn().mockResolvedValue({ success: true }),
}));

describe.skip("analysisOrchestrator", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("runCompanyAnalysis", () => {
    it("should create analysis task and return task ID", async () => {
      const result = await runCompanyAnalysis({
        companyName: "Test Biotech Inc",
        indicationName: "Non-Small Cell Lung Cancer",
        userId: "user-123",
        tenantId: "tenant-456",
      });

      expect(result).toHaveProperty("taskId");
      expect(result.status).toBe("pending");
    });

    it("should handle seed stage analysis", async () => {
      const result = await runCompanyAnalysis({
        companyName: "Test Biotech Inc",
        userId: "user-123",
        tenantId: "tenant-456",
        options: {
          stage: "seed",
        },
      });

      expect(result).toHaveProperty("taskId");
    });

    it("should handle pipeline_indication stage analysis", async () => {
      const result = await runCompanyAnalysis({
        companyName: "Test Biotech Inc",
        indicationName: "NSCLC",
        userId: "user-123",
        tenantId: "tenant-456",
        options: {
          stage: "pipeline_indication",
        },
      });

      expect(result).toHaveProperty("taskId");
    });

    it("should include model providers in analysis", async () => {
      const result = await runCompanyAnalysis({
        companyName: "Test Biotech Inc",
        indicationName: "Cancer",
        userId: "user-123",
        tenantId: "tenant-456",
        options: {
          enableModelExtraction: true,
        },
      });

      expect(result).toHaveProperty("taskId");
    });
  });

  describe("helper functions", () => {
    it("truncateMaterial should truncate long strings", async () => {
      const { truncateMaterial } = await import("../analysisOrchestrator");
      const longText = "a".repeat(2000);
      const truncated = truncateMaterial(longText, 100);
      expect(truncated.length).toBe(100);
      expect(truncated).toContain("...");
    });

    it("truncateMaterial should not truncate short strings", async () => {
      const { truncateMaterial } = await import("../analysisOrchestrator");
      const shortText = "short text";
      const truncated = truncateMaterial(shortText, 100);
      expect(truncated).toBe(shortText);
    });

    it("safeParseJson should parse valid JSON strings", async () => {
      const { safeParseJson } = await import("../analysisOrchestrator");
      const result = safeParseJson('{"key": "value"}');
      expect(result).toEqual({ key: "value" });
    });

    it("safeParseJson should return non-string values as-is", async () => {
      const { safeParseJson } = await import("../analysisOrchestrator");
      const obj = { key: "value" };
      const result = safeParseJson(obj);
      expect(result).toBe(obj);
    });

    it("dedupeMaterials should remove duplicates", async () => {
      const { dedupeMaterials } = await import("../analysisOrchestrator");
      const materials = [
        { sourceRef: "src1", title: "Title 1" },
        { sourceRef: "src1", title: "Title 1" },
        { sourceRef: "src2", title: "Title 2" },
      ];
      const result = dedupeMaterials(materials, 10);
      expect(result.length).toBe(2);
    });

    it("dedupeMaterials should respect maxItems limit", async () => {
      const { dedupeMaterials } = await import("../analysisOrchestrator");
      const materials = [
        { sourceRef: "src1", title: "Title 1" },
        { sourceRef: "src2", title: "Title 2" },
        { sourceRef: "src3", title: "Title 3" },
      ];
      const result = dedupeMaterials(materials, 2);
      expect(result.length).toBe(2);
    });
  });

  describe("Data Lineage", () => {
    it("buildDataLineage should create lineage structure", async () => {
      const { buildDataLineage } = await import("../analysisOrchestrator");
      
      const testMaterials: SourceMaterial[] = [
        {
          sourceRef: "source-1",
          title: "Test Document 1",
          content: "Content 1",
          url: "https://example.com/1",
          provider: "test-provider",
          retrievedAt: "2024-01-01",
        },
        {
          sourceRef: "source-2",
          title: "Test Document 2",
          content: "Content 2",
          url: "https://example.com/2",
          provider: "test-provider",
          retrievedAt: "2024-01-02",
        },
      ];

      const testQueries: RetrievalQuery[] = [
        {
          id: "query-1",
          intent: "find_pipeline",
          query: "drug pipeline information",
          pipelineName: "Drug A",
        },
      ];

      const persistedDocs = [
        { id: "doc-1", title: "Test Document 1", sourceRef: "source-1", sourceType: "pdf" },
        { id: "doc-2", title: "Test Document 2", sourceRef: "source-2", sourceType: "pdf" },
      ];

      const modelExtractions: ModelExtraction[] = [
        {
          provider: "openai",
          confidence: 0.9,
          extracted: {
            pipeline: [{ name: "Drug A", indication: "Cancer" }],
          },
        },
      ];

      const result = buildDataLineage({
        taskId: "task-123",
        companyName: "Test Company",
        retrievalQueries: testQueries,
        materials: testMaterials,
        persistedDocs,
        modelExtractions,
        selectedProvider: "openai",
        arbitration: {
          entries: [],
          conflict_count: 0,
          high_conflict_count: 0,
        },
        pendingParams: [],
      });

      expect(result).toBeDefined();
      expect(result.task_id).toBe("task-123");
      expect(result.company_name).toBe("Test Company");
    });
  });
});
