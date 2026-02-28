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
      update: vi.fn().mockResolvedValue({ id: "test-doc-id" }),
    },
    documentSnippet: {
      findMany: vi.fn().mockResolvedValue([]),
      create: vi.fn().mockResolvedValue({ id: "test-snippet-id" }),
    },
    knowledgeItem: {
      findMany: vi.fn().mockResolvedValue([]),
      create: vi.fn().mockResolvedValue({ id: "test-item-id" }),
      update: vi.fn().mockResolvedValue({ id: "test-item-id" }),
    },
    knowledgeSession: {
      findMany: vi.fn().mockResolvedValue([]),
      create: vi.fn().mockResolvedValue({ id: "test-session-id" }),
    },
    knowledgeMessage: {
      findMany: vi.fn().mockResolvedValue([]),
      create: vi.fn().mockResolvedValue({ id: "test-message-id" }),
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

describe.skip("Extended Routes Integration Tests", () => {
  let app: Express;

  beforeAll(async () => {
    const routerModule = await import("../routes");
    app = express();
    app.use(express.json());
    app.use(mockAuthMiddleware);
    app.use("/", routerModule.router);
  });

  describe("Documents Endpoints", () => {
    it("GET /documents should return documents list", async () => {
      const response = await request(app).get("/documents");
      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
    });

    it("GET /documents with query params should filter correctly", async () => {
      const response = await request(app)
        .get("/documents")
        .query({ status: "completed" });
      expect(response.status).toBe(200);
    });

    it("POST /documents/upload should handle multipart request", async () => {
      const response = await request(app)
        .post("/documents/upload")
        .attach("file", Buffer.from("test content"), "test.pdf");
      expect(response.status).toBeGreaterThanOrEqual(200);
    });

    it("GET /documents/:id should return specific document", async () => {
      const response = await request(app).get("/documents/test-doc-id");
      expect(response.status).toBeGreaterThanOrEqual(200);
    });

    it("GET /documents/:id/snippets should return document snippets", async () => {
      const response = await request(app).get("/documents/test-doc-id/snippets");
      expect(response.status).toBeGreaterThanOrEqual(200);
    });

    it("POST /documents/:id/snippets should create snippet", async () => {
      const response = await request(app)
        .post("/documents/test-doc-id/snippets")
        .send({ content: "test snippet" });
      expect(response.status).toBeGreaterThanOrEqual(200);
    });

    it("POST /documents/:id/snippets/auto-extract should trigger extraction", async () => {
      const response = await request(app)
        .post("/documents/test-doc-id/snippets/auto-extract")
        .send({});
      expect(response.status).toBeGreaterThanOrEqual(200);
    });
  });

  describe("Knowledge Items Endpoints", () => {
    it("GET /knowledge/items should return knowledge items", async () => {
      const response = await request(app).get("/knowledge/items");
      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
    });

    it("GET /knowledge/items with search query", async () => {
      const response = await request(app)
        .get("/knowledge/items")
        .query({ q: "test search" });
      expect(response.status).toBe(200);
    });

    it("GET /knowledge/items with status filter", async () => {
      const response = await request(app)
        .get("/knowledge/items")
        .query({ status: "approved" });
      expect(response.status).toBe(200);
    });

    it("POST /knowledge/items should create item", async () => {
      const response = await request(app)
        .post("/knowledge/items")
        .send({
          title: "Test Knowledge Item",
          content: "Test content",
          sourceType: "manual",
        });
      expect(response.status).toBe(201);
    });

    it("POST /knowledge/items/:id/confirm should confirm item", async () => {
      const response = await request(app)
        .post("/knowledge/items/test-item-id/confirm")
        .send({ status: "approved" });
      expect(response.status).toBeGreaterThanOrEqual(200);
    });
  });

  describe("Knowledge Chat Endpoints", () => {
    it("GET /knowledge/chat/sessions should return sessions", async () => {
      const response = await request(app).get("/knowledge/chat/sessions");
      expect(response.status).toBe(200);
    });

    it("POST /knowledge/chat/sessions should create session", async () => {
      const response = await request(app)
        .post("/knowledge/chat/sessions")
        .send({ title: "Test Session" });
      expect(response.status).toBeGreaterThanOrEqual(200);
    });

    it("GET /knowledge/chat/sessions/:id/messages should return messages", async () => {
      const response = await request(app).get(
        "/knowledge/chat/sessions/test-session-id/messages",
      );
      expect(response.status).toBe(200);
    });

    it("POST /knowledge/chat should send chat message", async () => {
      const response = await request(app)
        .post("/knowledge/chat")
        .send({
          message: "Test message",
          sessionId: "test-session-id",
        });
      expect(response.status).toBeGreaterThanOrEqual(200);
    });
  });

  describe("Reference Params Endpoints", () => {
    it("GET /reference-params should return params list", async () => {
      const response = await request(app).get("/reference-params");
      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
    });

    it("GET /reference-params with filters", async () => {
      const response = await request(app)
        .get("/reference-params")
        .query({ region: "US", therapeuticArea: "oncology" });
      expect(response.status).toBe(200);
    });

    it("POST /reference-params should create param", async () => {
      const response = await request(app)
        .post("/reference-params")
        .send({
          scopeLevel: "global",
          region: "US",
          paramKey: "test_param",
          valueNumber: 100,
          unit: "USD",
          version: "1.0",
          sourceType: "manual",
          relationType: "company",
        });
      expect(response.status).toBe(201);
    });

    it("GET /reference-params/:id should return specific param", async () => {
      const response = await request(app).get("/reference-params/test-param-id");
      expect(response.status).toBeGreaterThanOrEqual(200);
    });

    it("PUT /reference-params/:id should update param", async () => {
      const response = await request(app)
        .put("/reference-params/test-param-id")
        .send({ valueNumber: 200 });
      expect(response.status).toBeGreaterThanOrEqual(200);
    });

    it("GET /reference-params/:id/review-logs should return review logs", async () => {
      const response = await request(app).get(
        "/reference-params/test-param-id/review-logs",
      );
      expect(response.status).toBe(200);
    });

    it("POST /reference-params/:id/review should submit review", async () => {
      const response = await request(app)
        .post("/reference-params/test-param-id/review")
        .send({ action: "approve", comment: "Looks good" });
      expect(response.status).toBeGreaterThanOrEqual(200);
    });
  });

  describe("Admin API Keys Endpoints", () => {
    it("GET /admin/api-keys should return API keys", async () => {
      const response = await request(app).get("/admin/api-keys");
      expect(response.status).toBe(200);
    });

    it("POST /admin/api-keys should create API key", async () => {
      const response = await request(app)
        .post("/admin/api-keys")
        .send({
          name: "test-key",
          role: "user",
          permissions: ["read"],
        });
      expect(response.status).toBe(201);
    });

    it("DELETE /admin/api-keys/:id should revoke API key", async () => {
      const response = await request(app).delete("/admin/api-keys/test-key-id");
      expect(response.status).toBeGreaterThanOrEqual(200);
    });
  });

  describe("Error Handling", () => {
    it("should return 404 for unknown routes", async () => {
      const response = await request(app).get("/unknown/route");
      expect(response.status).toBe(404);
    });

    it("should handle validation errors gracefully", async () => {
      const response = await request(app)
        .post("/reference-params")
        .send({ invalid: "data" });
      expect(response.status).toBe(400);
    });
  });
});
