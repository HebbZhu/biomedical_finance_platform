import request from "supertest";
import express from "express";
import { PrismaClient } from "@prisma/client";
import jwt from "jsonwebtoken";
import dotenv from "dotenv";

// Import the app
import app from "../index";

dotenv.config();

const prisma = new PrismaClient();

// Mock environment variables
process.env.JWT_SECRET = "test-secret-key";

// Mock Elasticsearch, Neo4j, and Milvus clients
jest.mock("@elastic/elasticsearch", () => {
  return {
    Client: jest.fn().mockImplementation(() => {
      return {
        search: jest.fn().mockResolvedValue({
          hits: {
            hits: [
              {
                _id: "1",
                _source: {
                  document_type: "article",
                  title: "Test Article",
                  content: "This is a test article content",
                  source_url: "https://example.com/test",
                },
                _score: 1.0,
              },
            ],
            total: { value: 1 },
          },
        }),
        close: jest.fn(),
      };
    }),
  };
});

jest.mock("neo4j-driver", () => {
  return {
    driver: jest.fn().mockImplementation(() => {
      return {
        session: jest.fn().mockReturnValue({
          run: jest.fn().mockResolvedValue({
            records: [],
          }),
          close: jest.fn(),
        }),
        close: jest.fn(),
      };
    }),
  };
});

jest.mock("@zilliz/milvus2-sdk-node", () => {
  return {
    MilvusClient: jest.fn().mockImplementation(() => {
      return {};
    }),
  };
});

describe("Knowledge API Service", () => {
  // Close database connection after all tests
  afterAll(async () => {
    await prisma.$disconnect();
  });

  describe("Health Check", () => {
    it("should return healthy status", async () => {
      const response = await request(app).get("/health");
      expect(response.status).toBe(200);
      expect(response.body.code).toBe(0);
      expect(response.body.message).toBe("Knowledge API service is healthy");
    });
  });

  describe("Knowledge Routes", () => {
    // Generate test token
    const generateTestToken = () => {
      return jwt.sign(
        {
          userId: "test-user-id",
          email: "test@example.com",
          name: "Test User",
        },
        process.env.JWT_SECRET!,
        { expiresIn: "7d" },
      );
    };

    describe("GET /api/v1/knowledge/search", () => {
      it("should return search results with valid token", async () => {
        const token = generateTestToken();

        const response = await request(app)
          .get("/api/v1/knowledge/search")
          .set("Authorization", `Bearer ${token}`)
          .query({ q: "test" });

        expect(response.status).toBe(200);
        expect(response.body.code).toBe(0);
        expect(response.body.message).toBe("Search completed successfully");
        expect(response.body.data).toHaveProperty("total");
        expect(response.body.data).toHaveProperty("results");
        expect(response.body.data.results).toBeInstanceOf(Array);
      });

      it("should return error for missing search query", async () => {
        const token = generateTestToken();

        const response = await request(app)
          .get("/api/v1/knowledge/search")
          .set("Authorization", `Bearer ${token}`);

        expect(response.status).toBe(400);
        expect(response.body.code).toBe(40001);
        expect(response.body.message).toBe("Search query is required");
      });
    });

    describe("GET /api/v1/knowledge/graph", () => {
      it("should return graph data with valid token", async () => {
        const token = generateTestToken();

        const response = await request(app)
          .get("/api/v1/knowledge/graph")
          .set("Authorization", `Bearer ${token}`)
          .query({ entity_ids: "1" });

        expect(response.status).toBe(200);
        expect(response.body.code).toBe(0);
        expect(response.body.message).toBe(
          "Graph query completed successfully",
        );
        expect(response.body.data).toHaveProperty("nodes");
        expect(response.body.data).toHaveProperty("edges");
      });

      it("should return error for missing entity IDs", async () => {
        const token = generateTestToken();

        const response = await request(app)
          .get("/api/v1/knowledge/graph")
          .set("Authorization", `Bearer ${token}`);

        expect(response.status).toBe(400);
        expect(response.body.code).toBe(40002);
        expect(response.body.message).toBe("Entity IDs are required");
      });
    });

    describe("GET /api/v1/knowledge/drugs/:id", () => {
      it("should return drug details with valid token", async () => {
        const token = generateTestToken();

        // Create a test drug
        const drug = await prisma.drug.create({
          data: {
            tenantId: "test-tenant",
            standardName: "Test Drug",
            aliases: ["Drug A"],
            drugType: "small_molecule",
            companyId: "test-company",
            targets: ["Target 1"],
            indications: ["Indication 1"],
          },
        });

        const response = await request(app)
          .get(`/api/v1/knowledge/drugs/${drug.id}`)
          .set("Authorization", `Bearer ${token}`);

        expect(response.status).toBe(200);
        expect(response.body.code).toBe(0);
        expect(response.body.message).toBe("Drug retrieved successfully");
        expect(response.body.data.id).toBe(drug.id);

        // Clean up
        await prisma.drug.delete({ where: { id: drug.id } });
      });

      it("should return error for non-existent drug", async () => {
        const token = generateTestToken();

        const response = await request(app)
          .get("/api/v1/knowledge/drugs/non-existent-id")
          .set("Authorization", `Bearer ${token}`);

        expect(response.status).toBe(404);
        expect(response.body.code).toBe(40401);
        expect(response.body.message).toBe("Drug not found");
      });
    });
  });
});
