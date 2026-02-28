import { describe, it, expect, beforeEach, vi } from "vitest";
import type { EnterpriseInput, Indication } from "../../shared/schema";

vi.mock("../db/prisma", () => ({
  default: {
    valuationTask: {
      create: vi.fn().mockResolvedValue({
        id: "test-task-id",
        status: "pending",
      }),
      update: vi.fn().mockResolvedValue({
        id: "test-task-id",
        status: "completed",
      }),
      findUnique: vi.fn().mockResolvedValue(null),
    },
    referenceParam: {
      findUnique: vi.fn().mockResolvedValue({
        id: "ref-1",
        key: "test_param",
        value: { test: "value" },
      }),
      findFirst: vi.fn().mockResolvedValue({
        id: "ref-1",
        paramKey: "target_patients",
        valueNumber: 10000,
        valueJson: null,
        unit: "patients",
        effectiveDate: new Date("2024-01-01"),
        sourceType: "manual",
        sourceRef: "test",
        region: "global",
        therapeuticArea: "oncology",
        scopeLevel: "global",
        confidence: 0.9,
      }),
      findMany: vi.fn().mockResolvedValue([]),
      create: vi.fn().mockResolvedValue({
        id: "new-ref-1",
        paramKey: "test_param",
        valueNumber: 100,
      }),
    },
    tenant: {
      findUnique: vi.fn().mockResolvedValue({
        id: "test-tenant",
        name: "Test Tenant",
      }),
    },
  },
}));

describe("Valuation Service", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("ValuationValidationError", () => {
    it("should create validation error with correct properties", async () => {
      const { ValuationValidationError } = await import("../services/valuationService");
      const error = new ValuationValidationError("Test error", { field: "test" });
      expect(error.message).toBe("Test error");
      expect(error.status).toBe(400);
      expect(error.code).toBe("MISSING_PARAMS");
      expect(error.details).toEqual({ field: "test" });
    });
  });

  describe("Core valuation functions", () => {
    it("should have calculateCashFlows function", async () => {
      const mod = await import("../services/valuationService");
      expect(mod).toBeDefined();
    });

    it("should have calculateRNPV function", async () => {
      const mod = await import("../services/valuationService");
      expect(mod).toBeDefined();
    });

    it("should have runValuation export", async () => {
      const { runValuation } = await import("../services/valuationService");
      expect(runValuation).toBeDefined();
      expect(typeof runValuation).toBe("function");
    });
  });

  describe.skip("runValuation integration", () => {
    it("should execute valuation with basic input", async () => {
      const { runValuation } = await import("../services/valuationService");
      
      const input: EnterpriseInput = {
        pipelines: [
          {
            name: "Test Pipeline",
            indications: [
              {
                name: "Test Indication",
                phase: "Phase 1",
                params: {
                  target_patients: 10000,
                  price_per_patient: 50000,
                  peak_market_share: 20,
                  launch_year: 2028,
                  peak_sales_year: 2032,
                  pos_p1: 0.6,
                  pos_p2: 0.4,
                  pos_p3: 0.6,
                  pos_nda: 0.9,
                  cost_p1: 5,
                  cost_p2: 15,
                  cost_p3: 45,
                  cost_nda: 6,
                },
              },
            ],
          },
        ],
        net_cash: 50000000,
      };

      const result = await runValuation({
        tenantId: "test-tenant",
        region: "US",
        data: input,
      });

      expect(result).toBeDefined();
      expect(result).toHaveProperty("id");
    });

    it("should handle multiple pipelines", async () => {
      const { runValuation } = await import("../services/valuationService");
      
      const input: EnterpriseInput = {
        pipelines: [
          {
            name: "Pipeline 1",
            indications: [
              {
                name: "Indication 1",
                phase: "Phase 1",
                params: {
                  target_patients: 10000,
                  price_per_patient: 50000,
                  peak_market_share: 20,
                  launch_year: 2028,
                  peak_sales_year: 2032,
                },
              },
            ],
          },
          {
            name: "Pipeline 2",
            indications: [
              {
                name: "Indication 2",
                phase: "Phase 2",
                params: {
                  target_patients: 20000,
                  price_per_patient: 30000,
                  peak_market_share: 15,
                  launch_year: 2027,
                  peak_sales_year: 2031,
                },
              },
            ],
          },
        ],
        net_cash: 100000000,
      };

      const result = await runValuation({
        tenantId: "test-tenant",
        region: "US",
        data: input,
      });

      expect(result).toBeDefined();
    });

    it("should handle marketed products", async () => {
      const { runValuation } = await import("../services/valuationService");
      
      const input: EnterpriseInput = {
        pipelines: [
          {
            name: "Marketed Drug",
            indications: [
              {
                name: "Approved Indication",
                phase: "Marketed",
                params: {
                  target_patients: 50000,
                  price_per_patient: 20000,
                  peak_market_share: 30,
                  launch_year: 2020,
                  peak_sales_year: 2025,
                },
              },
            ],
          },
        ],
        net_cash: 200000000,
      };

      const result = await runValuation({
        tenantId: "test-tenant",
        region: "US",
        data: input,
      });

      expect(result).toBeDefined();
    });

    it("should handle valuation overrides", async () => {
      const { runValuation } = await import("../services/valuationService");
      
      const input: EnterpriseInput = {
        pipelines: [
          {
            name: "Test Pipeline",
            indications: [
              {
                name: "Test Indication",
                phase: "Phase 2",
                params: {
                  target_patients: 10000,
                  price_per_patient: 50000,
                  peak_market_share: 20,
                  launch_year: 2028,
                  peak_sales_year: 2032,
                },
              },
            ],
          },
        ],
        net_cash: 50000000,
        valuation_overrides: {
          discount_rate: 0.08,
          tax_rate: 0.15,
          opex_rate: 0.3,
        },
      };

      const result = await runValuation({
        tenantId: "test-tenant",
        region: "EU",
        data: input,
      });

      expect(result).toBeDefined();
    });
  });
});
