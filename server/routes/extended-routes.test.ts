import { beforeEach, describe, expect, it, vi } from "vitest";
import express from "express";
import request from "supertest";

vi.mock("../auth", () => ({
  requireCapability:
    () => (_req: express.Request, _res: express.Response, next: express.NextFunction) =>
      next(),
}));

vi.mock("../config", () => ({
  OPENFDA_INGESTION_BASE_URL: "http://openfda-ingestion:8000",
  PUBMED_INGESTION_BASE_URL: "http://pubmed-ingestion:8000",
  OPENTARGETS_INGESTION_BASE_URL: "http://opentargets-ingestion:8000",
  CHEMBL_INGESTION_BASE_URL: "http://chembl-ingestion:8000",
  EPIDB_INGESTION_BASE_URL: "http://epidb-ingestion:8000",
  TIER1_INGESTION_TIMEOUT_MS: 500,
}));

describe("platform-tier1-sources routes", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("aggregates health states from all tier1 ingestion services", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async () => {
      return new Response(JSON.stringify({ status: "ok" }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    });

    const route = (await import("./platform-tier1-sources")).default;
    const app = express();
    app.use(express.json());
    app.use(route);

    const response = await request(app).get("/platform/tier1/health");
    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.data.services).toHaveLength(5);
    expect(response.body.data.allConnected).toBe(true);
  });

  it("returns validation error for invalid openfda backfill payload", async () => {
    const route = (await import("./platform-tier1-sources")).default;
    const app = express();
    app.use(express.json());
    app.use(route);

    const response = await request(app)
      .post("/platform/tier1/openfda/backfill/faers")
      .send({ limit: -1 });
    expect(response.status).toBe(400);
    expect(response.body.success).toBe(false);
  });
});
