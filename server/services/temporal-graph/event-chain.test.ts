import { describe, expect, it } from "vitest";
import { temporalGraphService } from "./temporal-graph-service";

describe("temporal graph event chain", () => {
  it("returns reachable nodes within depth", async () => {
    const tenantId = "test-tenant-event-chain";
    const now = new Date();

    await temporalGraphService.createRelation(
      {
        relationType: "license",
        sourceType: "company",
        sourceId: "A",
        targetType: "drug",
        targetId: "D1",
        validFrom: now,
        properties: {},
      },
      tenantId,
    );

    await temporalGraphService.createRelation(
      {
        relationType: "trial",
        sourceType: "drug",
        sourceId: "D1",
        targetType: "indication",
        targetId: "NSCLC",
        validFrom: now,
        properties: {},
      },
      tenantId,
    );

    const chain = await temporalGraphService.getEventChain(
      "company",
      "A",
      { depth: 2, direction: "outbound" },
      tenantId,
    );

    expect(chain.success).toBe(true);
    expect(
      chain.data?.nodes.some(
        (node) => node.entityType === "drug" && node.entityId === "D1",
      ),
    ).toBe(true);
    expect(
      chain.data?.nodes.some(
        (node) => node.entityType === "indication" && node.entityId === "NSCLC",
      ),
    ).toBe(true);
  });
});
