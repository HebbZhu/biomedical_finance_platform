import { describe, it, expect, beforeAll, afterAll } from "vitest";
import request from "supertest";
import express from "express";

const app = express();
app.use(express.json());

describe("API Integration Tests", () => {
  beforeAll(() => {
    app.get("/api/health", (req, res) => {
      res.json({ status: "ok", timestamp: Date.now() });
    });

    app.post("/api/test", (req, res) => {
      const { message } = req.body;
      res.json({ received: message, timestamp: Date.now() });
    });
  });

  describe("Health Check", () => {
    it("should return 200 OK for health check", async () => {
      const response = await request(app).get("/api/health");
      expect(response.status).toBe(200);
      expect(response.body.status).toBe("ok");
      expect(response.body.timestamp).toBeDefined();
    });
  });

  describe("Test Endpoint", () => {
    it("should echo message back", async () => {
      const testMessage = "Hello, Test!";
      const response = await request(app)
        .post("/api/test")
        .send({ message: testMessage });

      expect(response.status).toBe(200);
      expect(response.body.received).toBe(testMessage);
      expect(response.body.timestamp).toBeDefined();
    });
  });
});
