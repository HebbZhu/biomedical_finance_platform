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

// Mock BullMQ
jest.mock("bullmq", () => {
  return {
    Queue: jest.fn().mockImplementation(() => {
      return {
        add: jest.fn().mockResolvedValue({}),
        close: jest.fn(),
      };
    }),
    Worker: jest.fn().mockImplementation(() => {
      return {
        close: jest.fn(),
      };
    }),
  };
});

// Mock other dependencies
jest.mock("pdf-parse", () => {
  return jest.fn().mockResolvedValue({ text: "Mock PDF content" });
});

jest.mock("html-to-text", () => {
  return {
    htmlToText: jest.fn().mockReturnValue("Mock HTML to text"),
  };
});

jest.mock("axios", () => {
  return {
    get: jest.fn().mockResolvedValue({ data: Buffer.from("Mock data") }),
  };
});

jest.mock("@elastic/elasticsearch", () => {
  return {
    Client: jest.fn().mockImplementation(() => {
      return {
        index: jest.fn().mockResolvedValue({}),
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
          run: jest.fn().mockResolvedValue({}),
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

describe("Knowledge Engine Service", () => {
  // Clean up database before each test
  beforeEach(async () => {
    await prisma.document.deleteMany({});
    await prisma.entityPendingAudit.deleteMany({});
  });

  // Close database connection after all tests
  afterAll(async () => {
    await prisma.$disconnect();
  });

  describe("Health Check", () => {
    it("should return healthy status", async () => {
      const response = await request(app).get("/health");
      expect(response.status).toBe(200);
      expect(response.body.code).toBe(0);
      expect(response.body.message).toBe("Knowledge Engine service is healthy");
    });
  });

  describe("Knowledge Engine Routes", () => {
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

    describe("POST /api/v1/knowledge-engine/ingest", () => {
      it("should initiate document ingestion successfully", async () => {
        const token = generateTestToken();

        const response = await request(app)
          .post("/api/v1/knowledge-engine/ingest")
          .set("Authorization", `Bearer ${token}`)
          .send({
            source_url: "https://example.com/test.pdf",
            source_type: "pdf",
            title: "Test Document",
          });

        expect(response.status).toBe(201);
        expect(response.body.code).toBe(0);
        expect(response.body.message).toBe(
          "Document ingestion initiated successfully",
        );
        expect(response.body.data).toHaveProperty("documentId");
        expect(response.body.data.status).toBe("pending");
      });

      it("should return error for missing source URL", async () => {
        const token = generateTestToken();

        const response = await request(app)
          .post("/api/v1/knowledge-engine/ingest")
          .set("Authorization", `Bearer ${token}`)
          .send({
            source_type: "pdf",
            title: "Test Document",
            // Missing source_url
          });

        expect(response.status).toBe(400);
        expect(response.body.code).toBe(40001);
        expect(response.body.message).toBe("Source URL is required");
      });

      it("should return error for missing source type", async () => {
        const token = generateTestToken();

        const response = await request(app)
          .post("/api/v1/knowledge-engine/ingest")
          .set("Authorization", `Bearer ${token}`)
          .send({
            source_url: "https://example.com/test.pdf",
            title: "Test Document",
            // Missing source_type
          });

        expect(response.status).toBe(400);
        expect(response.body.code).toBe(40002);
        expect(response.body.message).toBe("Source type is required");
      });
    });

    describe("GET /api/v1/knowledge-engine/documents/:id", () => {
      it("should return document status", async () => {
        const token = generateTestToken();

        // Create a test document
        const document = await prisma.document.create({
          data: {
            sourceUrl: "https://example.com/test.pdf",
            sourceType: "pdf",
            title: "Test Document",
            contentPath: "",
            status: "pending",
          },
        });

        const response = await request(app)
          .get(`/api/v1/knowledge-engine/documents/${document.id}`)
          .set("Authorization", `Bearer ${token}`);

        expect(response.status).toBe(200);
        expect(response.body.code).toBe(0);
        expect(response.body.message).toBe(
          "Document status retrieved successfully",
        );
        expect(response.body.data.id).toBe(document.id);
        expect(response.body.data.status).toBe("pending");
      });

      it("should return error for non-existent document", async () => {
        const token = generateTestToken();

        const response = await request(app)
          .get("/api/v1/knowledge-engine/documents/non-existent-id")
          .set("Authorization", `Bearer ${token}`);

        expect(response.status).toBe(404);
        expect(response.body.code).toBe(40401);
        expect(response.body.message).toBe("Document not found");
      });
    });
  });
});
