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

// Mock axios for knowledge API calls
jest.mock("axios", () => {
  return {
    create: jest.fn().mockReturnValue({
      get: jest.fn(),
      post: jest.fn(),
    }),
  };
});

describe("Valuation Service", () => {
  // Clean up database before each test
  beforeEach(async () => {
    await prisma.valuationProject.deleteMany({});
    await prisma.valuationParameter.deleteMany({});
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
      expect(response.body.message).toBe("Valuation service is healthy");
    });
  });

  describe("Valuation Routes", () => {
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

    describe("POST /api/v1/valuation/projects", () => {
      it("should create a valuation project successfully", async () => {
        const token = generateTestToken();

        const response = await request(app)
          .post("/api/v1/valuation/projects")
          .set("Authorization", `Bearer ${token}`)
          .send({
            project_name: "Test Project",
            drug_id: "test-drug-id",
            company_id: "test-company-id",
          });

        expect(response.status).toBe(201);
        expect(response.body.code).toBe(0);
        expect(response.body.message).toBe(
          "Valuation project created successfully",
        );
        expect(response.body.data).toHaveProperty("id");
        expect(response.body.data.projectName).toBe("Test Project");
        expect(response.body.data.status).toBe("draft");
      });

      it("should return error for missing project name", async () => {
        const token = generateTestToken();

        const response = await request(app)
          .post("/api/v1/valuation/projects")
          .set("Authorization", `Bearer ${token}`)
          .send({
            drug_id: "test-drug-id",
            company_id: "test-company-id",
            // Missing project_name
          });

        expect(response.status).toBe(400);
        expect(response.body.code).toBe(40001);
        expect(response.body.message).toBe("Project name is required");
      });
    });

    describe("GET /api/v1/valuation/projects", () => {
      it("should return users valuation projects", async () => {
        const token = generateTestToken();

        // Create a test project
        await prisma.valuationProject.create({
          data: {
            projectName: "Test Project",
            userId: "test-user-id",
            drugId: "test-drug-id",
            companyId: "test-company-id",
            status: "draft",
          },
        });

        const response = await request(app)
          .get("/api/v1/valuation/projects")
          .set("Authorization", `Bearer ${token}`);

        expect(response.status).toBe(200);
        expect(response.body.code).toBe(0);
        expect(response.body.message).toBe("Projects retrieved successfully");
        expect(response.body.data).toBeInstanceOf(Array);
        expect(response.body.data.length).toBe(1);
        expect(response.body.data[0].projectName).toBe("Test Project");
      });
    });

    describe("GET /api/v1/valuation/projects/:id", () => {
      it("should return project details with parameters", async () => {
        const token = generateTestToken();

        // Create a test project
        const project = await prisma.valuationProject.create({
          data: {
            projectName: "Test Project",
            userId: "test-user-id",
            drugId: "test-drug-id",
            companyId: "test-company-id",
            status: "draft",
          },
        });

        // Create test parameter
        await prisma.valuationParameter.create({
          data: {
            projectId: project.id,
            parameterKey: "market_size",
            parameterValue: 1000000000,
          },
        });

        const response = await request(app)
          .get(`/api/v1/valuation/projects/${project.id}`)
          .set("Authorization", `Bearer ${token}`);

        expect(response.status).toBe(200);
        expect(response.body.code).toBe(0);
        expect(response.body.message).toBe("Project retrieved successfully");
        expect(response.body.data.id).toBe(project.id);
        expect(response.body.data).toHaveProperty("parameters");
        expect(response.body.data.parameters).toBeInstanceOf(Array);
      });
    });

    describe("PUT /api/v1/valuation/projects/:id/parameters", () => {
      it("should update project parameters", async () => {
        const token = generateTestToken();

        // Create a test project
        const project = await prisma.valuationProject.create({
          data: {
            projectName: "Test Project",
            userId: "test-user-id",
            drugId: "test-drug-id",
            companyId: "test-company-id",
            status: "draft",
          },
        });

        const response = await request(app)
          .put(`/api/v1/valuation/projects/${project.id}/parameters`)
          .set("Authorization", `Bearer ${token}`)
          .send({
            market_size: 1500000000,
            discount_rate: 0.1,
          });

        expect(response.status).toBe(200);
        expect(response.body.code).toBe(0);
        expect(response.body.message).toBe("Parameters updated successfully");
        expect(response.body.data).toHaveProperty("parameters");
      });
    });

    describe("GET /api/v1/valuation/projects/:id/suggestions", () => {
      it("should return parameter suggestions", async () => {
        const token = generateTestToken();

        // Create a test project
        const project = await prisma.valuationProject.create({
          data: {
            projectName: "Test Project",
            userId: "test-user-id",
            drugId: "test-drug-id",
            companyId: "test-company-id",
            status: "draft",
          },
        });

        const response = await request(app)
          .get(`/api/v1/valuation/projects/${project.id}/suggestions`)
          .set("Authorization", `Bearer ${token}`)
          .query({ param_key: "clinical_phase2_success_rate" });

        expect(response.status).toBe(200);
        expect(response.body.code).toBe(0);
        expect(response.body.message).toBe(
          "Suggestions retrieved successfully",
        );
        expect(response.body.data).toHaveProperty("suggestions");
        expect(response.body.data.suggestions).toBeInstanceOf(Array);
      });
    });

    describe("POST /api/v1/valuation/calculate", () => {
      it("should calculate rNPV successfully", async () => {
        const token = generateTestToken();

        const response = await request(app)
          .post("/api/v1/valuation/calculate")
          .set("Authorization", `Bearer ${token}`)
          .send({
            parameters: {
              market_size: 1000000000,
              discount_rate: 0.1,
              clinical_phase1_success_rate: 0.7,
              clinical_phase2_success_rate: 0.6,
              clinical_phase3_success_rate: 0.5,
              launch_year: 2026,
              patent_expiry_year: 2036,
            },
          });

        expect(response.status).toBe(200);
        expect(response.body.code).toBe(0);
        expect(response.body.message).toBe(
          "rNPV calculation completed successfully",
        );
        expect(response.body.data).toHaveProperty("rnpv");
        expect(response.body.data).toHaveProperty("npv");
        expect(response.body.data).toHaveProperty("successProbability");
      });

      it("should return error for missing parameters", async () => {
        const token = generateTestToken();

        const response = await request(app)
          .post("/api/v1/valuation/calculate")
          .set("Authorization", `Bearer ${token}`)
          .send({});

        expect(response.status).toBe(400);
        expect(response.body.code).toBe(40003);
        expect(response.body.message).toBe(
          "Calculation parameters are required",
        );
      });
    });
  });
});
