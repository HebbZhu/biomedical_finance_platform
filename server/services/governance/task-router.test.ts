import { describe, expect, it } from "vitest";
import { routeTask } from "./task-router";

describe("task router", () => {
  it("keeps simple research task in lower tier", () => {
    const decision = routeTask({
      domain: "wechat_ingestion",
      mode: "research",
      complexity: 1,
      risk: "low",
      expectedToolCalls: 0,
    });
    expect(["single_llm", "flow"]).toContain(decision.tier);
    expect(decision.accuracyFirst).toBe(true);
  });

  it("forces strict flow for disclosure tasks", () => {
    const decision = routeTask({
      domain: "valuation",
      mode: "disclosure",
      complexity: 2,
      risk: "medium",
    });
    expect(["flow", "agent"]).toContain(decision.tier);
    expect(decision.modelProfile).toBe("strict");
    expect(decision.patterns).toContain("voting");
  });

  it("escalates to agent for dynamic planning", () => {
    const decision = routeTask({
      domain: "knowledge_graph",
      mode: "research",
      complexity: 5,
      expectedToolCalls: 10,
      requiresDynamicPlanning: true,
    });
    expect(decision.tier).toBe("agent");
    expect(decision.patterns).toContain("orchestrator_workers");
  });
});
