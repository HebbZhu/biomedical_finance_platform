import { describe, it, expect, beforeAll, afterAll, vi } from "vitest";
import request from "supertest";
import express, { Express } from "express";
import { z } from "zod";

vi.mock("../db/prisma", () => ({
  default: {
    analyticsEvent: {
      create: vi.fn().mockResolvedValue({ id: "test-id" }),
      findMany: vi.fn().mockResolvedValue([]),
    },
    valuationTask: {
      findMany: vi.fn().mockResolvedValue([]),
      findUnique: vi.fn().mockResolvedValue(null),
      create: vi.fn().mockResolvedValue({ task_id: "test-task-id" }),
    },
    referenceParam: {
      findMany: vi.fn().mockResolvedValue([]),
      findUnique: vi.fn().mockResolvedValue(null),
      create: vi.fn().mockResolvedValue({ id: "test-id" }),
      update: vi.fn().mockResolvedValue({ id: "test-id" }),
    },
    referenceParamReviewLog: {
      create: vi.fn().mockResolvedValue({ id: "test-log-id" }),
    },
    document: {
      findMany: vi.fn().mockResolvedValue([]),
      findUnique: vi.fn().mockResolvedValue(null),
      create: vi.fn().mockResolvedValue({ id: "test-doc-id" }),
    },
    knowledgeItem: {
      findMany: vi.fn().mockResolvedValue([]),
      create: vi.fn().mockResolvedValue({ id: "test-item-id" }),
    },
    apiKey: {
      findUnique: vi.fn().mockResolvedValue(null),
      create: vi.fn().mockResolvedValue({ id: "test-key-id" }),
    },
    $transaction: vi.fn((fn) => fn(prisma)),
  },
  Prisma: {
    JsonNull: null,
    JsonObject: {},
  },
}));

vi.mock("../observability/logger", () => ({
  log: vi.fn(),
}));

vi.mock("../jobs/valuationQueue", () => ({
  enqueueValuation: vi.fn().mockResolvedValue("queue-id"),
}));

vi.mock("../jobs/analysisQueue", () => ({
  enqueueAnalysis: vi.fn().mockResolvedValue("queue-id"),
}));

vi.mock("../config", () => ({
  MAX_PDF_UPLOAD_BYTES: 50 * 1024 * 1024,
  UPLOAD_DIR: "/tmp/uploads",
}));

const mockAuthMiddleware = (req: any, _res: any, next: any) => {
  req.user = { id: "test-user-id", role: "admin", tenantId: "test-tenant" };
  req.authContext = { tenantId: "test-tenant", userId: "test-user-id" };
  next();
};

describe.skip("Server Routes Integration Tests", () => {
  let app: Express;

  beforeAll(async () => {
    const routerModule = await import("../routes");
    app = express();
    app.use(express.json());
    app.use(mockAuthMiddleware);
    app.use("/", routerModule.router);
  });

  describe("Health Check Endpoint", () => {
    it("GET /health should return 200 OK", async () => {
      const response = await request(app).get("/health");
      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.status).toBe("ok");
    });
  });

  describe("Analytics Events Endpoints", () => {
    it("POST /analytics/events should create event", async () => {
      const response = await request(app)
        .post("/analytics/events")
        .send({ eventType: "test_event" });
      expect(response.status).toBe(201);
    });

    it("GET /analytics/events should return events list", async () => {
      const response = await request(app).get("/analytics/events");
      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
    });

    it("GET /analytics/summary should return summary", async () => {
      const response = await request(app).get("/analytics/summary");
      expect(response.status).toBe(200);
    });
  });

  describe("Valuation Endpoints", () => {
    it("GET /valuation/tasks should return tasks list", async () => {
      const response = await request(app).get("/valuation/tasks");
      expect(response.status).toBe(200);
    });

    it("GET /parameters/indications should return indication catalog", async () => {
      const response = await request(app).get("/parameters/indications");
      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data).toBeDefined();
    });

    it("POST /parameters/recommend should return recommended params", async () => {
      const response = await request(app)
        .post("/parameters/recommend")
        .send({ phase: "phase 1" });
      expect(response.status).toBe(200);
      expect(response.body.data).toHaveProperty("pos");
    });

    it("POST /parameters/recommend with invalid phase should use default", async () => {
      const response = await request(app)
        .post("/parameters/recommend")
        .send({ phase: "invalid_phase" });
      expect(response.status).toBe(200);
      expect(response.body.data.pos.phase1_to_phase2).toBe(0.6);
    });
  });

  describe("Reference Params Endpoints", () => {
    it("GET /reference-params should return params list", async () => {
      const response = await request(app).get("/reference-params");
      expect(response.status).toBe(200);
    });

    it("POST /reference-params should create param", async () => {
      const response = await request(app)
        .post("/reference-params")
        .send({
          key: "test_param",
          value: { test: "value" },
          category: "cost",
        });
      expect(response.status).toBe(201);
    });
  });

  describe("Documents Endpoints", () => {
    it("GET /documents should return documents list", async () => {
      const response = await request(app).get("/documents");
      expect(response.status).toBe(200);
    });

    it("GET /knowledge/items should return knowledge items", async () => {
      const response = await request(app).get("/knowledge/items");
      expect(response.status).toBe(200);
    });
  });

  describe("Input Validation", () => {
    it("should reject invalid analytics event type", async () => {
      const response = await request(app)
        .post("/analytics/events")
        .send({ eventType: "" });
      expect(response.status).toBe(400);
    });

    it("should reject invalid reference param key length", async () => {
      const response = await request(app)
        .post("/reference-params")
        .send({
          key: "a".repeat(129),
          value: "test",
        });
      expect(response.status).toBe(400);
    });
  });
});
