import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockPrisma } = vi.hoisted(() => ({
  mockPrisma: {
    company: {
      findFirst: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
    temporalRelation: {
      findFirst: vi.fn(),
      updateMany: vi.fn(),
      create: vi.fn(),
    },
    knowledgeItem: {
      create: vi.fn(),
    },
  },
}));

vi.mock("../../db/prisma", () => ({
  default: mockPrisma,
}));

import { ingestAliyunProfileToKnowledge } from "./company-knowledge-ingestion";

describe("company-knowledge-ingestion", () => {
  beforeEach(() => {
    vi.clearAllMocks();

    let relationCounter = 0;
    mockPrisma.company.findFirst.mockResolvedValue(null);
    mockPrisma.company.create.mockResolvedValue({
      id: "company-1",
      name: "Acme Biotech Co., Ltd.",
      aliases: ["Acme Biotech Co., Ltd."],
      stockCode: "688001",
      unifiedCode: "91310000123456789A",
      region: "SHANGHAI",
      createdAt: new Date("2026-01-01T00:00:00.000Z"),
    });
    mockPrisma.temporalRelation.findFirst.mockResolvedValue(null);
    mockPrisma.temporalRelation.updateMany.mockResolvedValue({ count: 0 });
    mockPrisma.temporalRelation.create.mockImplementation(
      async (input: { data: { version?: number } }) => {
        relationCounter += 1;
        return {
          id: `relation-${relationCounter}`,
          version: input.data.version ?? 1,
        };
      },
    );
    mockPrisma.knowledgeItem.create.mockResolvedValue({ id: "knowledge-1" });
  });

  it("ingests parsed business details and persists aliyun_market-sourced relations", async () => {
    const result = await ingestAliyunProfileToKnowledge({
      tenantId: "tenant-1",
      queryName: "Acme",
      createdBy: "unit-test",
      profile: {
        ok: true,
        request: {
          keyword: "Acme",
          endpoint: "https://example.com/company_full/query",
          retryCount: 0,
        },
        api: { status: 200, success: true, code: 200 },
        base: {
          companyName: "Acme Biotech Co., Ltd.",
          creditNo: "91310000123456789A",
          companyCode: "12345678",
          legalPerson: "张三",
          establishDate: "2020-01-01",
          companyStatus: "active",
          province: "SHANGHAI",
          stockCode: "688001",
        },
        rawData: {
          ShareholderInfoDetail:
            "Alpha Capital 0.500000% 50万元(自然人股东) | Beta Holdings 0.500000% 50万元(法人股东)",
          MainPersonnelDetail: "王总(董事,经理)",
          ChangeRecordsDetail:
            "{'changeField':'法定代表人','before':'李四','after':'王五'}",
          AdministrativePenaltyDetail: "{'caseCode':'X-1','court':'测试法院'}",
          AdministrativeLicenseDetail: "{'licenseName':'药品经营许可'}",
          BranchInfoDetail: "{'name':'上海分公司'}",
          UsedNamesDetail: "旧名科技有限公司",
        },
      },
    });

    expect(result.persisted).toBe(true);
    expect(result.companyId).toBe("company-1");
    expect(result.relationCreatedCount).toBeGreaterThan(0);

    const relationCreateCalls = mockPrisma.temporalRelation.create.mock.calls;
    expect(relationCreateCalls.length).toBeGreaterThanOrEqual(9);

    const relationTypes = new Set(
      relationCreateCalls.map(
        (call: [{ data: { relationType: string } }]) => call[0].data.relationType,
      ),
    );
    expect(relationTypes.has("located_in")).toBe(true);
    expect(relationTypes.has("has_legal_representative")).toBe(true);
    expect(relationTypes.has("works_for")).toBe(true);
    expect(relationTypes.has("holds_shares_in")).toBe(true);
    expect(relationTypes.has("has_change_event")).toBe(true);
    expect(relationTypes.has("has_legal_case")).toBe(true);
    expect(relationTypes.has("has_license")).toBe(true);
    expect(relationTypes.has("has_branch")).toBe(true);
    expect(relationTypes.has("used_name")).toBe(true);

    for (const call of relationCreateCalls) {
      expect(call[0].data.source).toBe("aliyun_market");
    }

    expect(mockPrisma.knowledgeItem.create).toHaveBeenCalledTimes(1);
    expect(mockPrisma.knowledgeItem.create.mock.calls[0][0].data.sourceType).toBe(
      "aliyun_market",
    );
    expect(
      mockPrisma.knowledgeItem.create.mock.calls[0][0].data.tags.validation
        .shareholderPercentageValid,
    ).toBe(true);
  });
});
