import { beforeEach, describe, expect, it, vi } from "vitest";
import express from "express";
import request from "supertest";

vi.mock("../auth", () => ({
  requireCapability:
    () => (_req: express.Request, _res: express.Response, next: express.NextFunction) =>
      next(),
}));

vi.mock("../config", () => ({
  CLINICALTRIALS_INGESTION_BASE_URL: "http://clinicaltrials-ingestion:8000",
  CLINICALTRIALS_INGESTION_TIMEOUT_MS: 500,
}));

describe("platform-clinicaltrials routes", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("returns health success when upstream is available", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(
        new Response(JSON.stringify({ status: "ok" }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      );

    const route = (await import("./platform-clinicaltrials")).default;
    const app = express();
    app.use(express.json());
    app.use(route);

    const response = await request(app).get(
      "/platform/clinicaltrials/ingestion/health",
    );

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.data.connected).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("validates backfill payload", async () => {
    const route = (await import("./platform-clinicaltrials")).default;
    const app = express();
    app.use(express.json());
    app.use(route);

    const response = await request(app)
      .post("/platform/clinicaltrials/backfill/drug")
      .send({ drugNames: [] });

    expect(response.status).toBe(400);
    expect(response.body.success).toBe(false);
  });
});
