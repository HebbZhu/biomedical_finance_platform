import request from "supertest";
import express from "express";
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import dotenv from "dotenv";

// Import the app
import app from "../index";

dotenv.config();

const prisma = new PrismaClient();

// Mock environment variables
process.env.JWT_SECRET = "test-secret-key";
process.env.REFRESH_TOKEN_SECRET = "test-refresh-secret-key";

describe("UAC Service API", () => {
  // Clean up database before each test
  beforeEach(async () => {
    await prisma.user.deleteMany({});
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
      expect(response.body.message).toBe("UAC service is healthy");
    });
  });

  describe("Authentication Routes", () => {
    describe("POST /api/v1/auth/register", () => {
      it("should register a new user successfully", async () => {
        const response = await request(app).post("/api/v1/auth/register").send({
          email: "test@example.com",
          password: "password123",
          name: "Test User",
        });

        expect(response.status).toBe(201);
        expect(response.body.code).toBe(0);
        expect(response.body.message).toBe("User registered successfully");
        expect(response.body.data).toHaveProperty("id");
        expect(response.body.data.email).toBe("test@example.com");
        expect(response.body.data.name).toBe("Test User");
        expect(response.body.data).toHaveProperty("access_token");
      });

      it("should return error for missing required fields", async () => {
        const response = await request(app).post("/api/v1/auth/register").send({
          email: "test@example.com",
          // Missing password and name
        });

        expect(response.status).toBe(400);
        expect(response.body.code).toBe(40001);
        expect(response.body.message).toBe(
          "Email, password and name are required",
        );
      });

      it("should return error for existing user", async () => {
        // Create user first
        await prisma.user.create({
          data: {
            email: "test@example.com",
            password: await bcrypt.hash("password123", 10),
            name: "Test User",
          },
        });

        // Try to register again
        const response = await request(app).post("/api/v1/auth/register").send({
          email: "test@example.com",
          password: "password123",
          name: "Test User",
        });

        expect(response.status).toBe(400);
        expect(response.body.code).toBe(40002);
        expect(response.body.message).toBe(
          "User with this email already exists",
        );
      });
    });

    describe("POST /api/v1/auth/login", () => {
      it("should login successfully with valid credentials", async () => {
        // Create user first
        await prisma.user.create({
          data: {
            email: "test@example.com",
            password: await bcrypt.hash("password123", 10),
            name: "Test User",
          },
        });

        // Login
        const response = await request(app).post("/api/v1/auth/login").send({
          email: "test@example.com",
          password: "password123",
        });

        expect(response.status).toBe(200);
        expect(response.body.code).toBe(0);
        expect(response.body.message).toBe("Login successful");
        expect(response.body.data).toHaveProperty("access_token");
        expect(response.body.data).toHaveProperty("refresh_token");
        expect(response.body.data.user.email).toBe("test@example.com");
      });

      it("should return error for invalid credentials", async () => {
        const response = await request(app).post("/api/v1/auth/login").send({
          email: "nonexistent@example.com",
          password: "password123",
        });

        expect(response.status).toBe(401);
        expect(response.body.code).toBe(40102);
        expect(response.body.message).toBe("Invalid email or password");
      });

      it("should return error for missing required fields", async () => {
        const response = await request(app).post("/api/v1/auth/login").send({
          email: "test@example.com",
          // Missing password
        });

        expect(response.status).toBe(400);
        expect(response.body.code).toBe(40001);
        expect(response.body.message).toBe("Email and password are required");
      });
    });

    describe("POST /api/v1/auth/refresh-token", () => {
      it("should refresh token successfully", async () => {
        // Create user
        const user = await prisma.user.create({
          data: {
            email: "test@example.com",
            password: await bcrypt.hash("password123", 10),
            name: "Test User",
          },
        });

        // Generate refresh token
        const refreshToken = jwt.sign(
          { userId: user.id },
          process.env.REFRESH_TOKEN_SECRET!,
          { expiresIn: "30d" },
        );

        // Refresh token
        const response = await request(app)
          .post("/api/v1/auth/refresh-token")
          .send({ refresh_token: refreshToken });

        expect(response.status).toBe(200);
        expect(response.body.code).toBe(0);
        expect(response.body.message).toBe("Token refreshed successfully");
        expect(response.body.data).toHaveProperty("access_token");
      });

      it("should return error for missing refresh token", async () => {
        const response = await request(app)
          .post("/api/v1/auth/refresh-token")
          .send({});

        expect(response.status).toBe(400);
        expect(response.body.code).toBe(40003);
        expect(response.body.message).toBe("Refresh token is required");
      });
    });

    describe("GET /api/v1/auth/me", () => {
      it("should return user information with valid token", async () => {
        // Create user
        const user = await prisma.user.create({
          data: {
            email: "test@example.com",
            password: await bcrypt.hash("password123", 10),
            name: "Test User",
          },
        });

        // Generate access token
        const accessToken = jwt.sign(
          { userId: user.id, email: user.email, name: user.name },
          process.env.JWT_SECRET!,
          { expiresIn: "7d" },
        );

        // Get user information
        const response = await request(app)
          .get("/api/v1/auth/me")
          .set("Authorization", `Bearer ${accessToken}`);

        expect(response.status).toBe(200);
        expect(response.body.code).toBe(0);
        expect(response.body.message).toBe(
          "User information retrieved successfully",
        );
        expect(response.body.data.id).toBe(user.id);
        expect(response.body.data.email).toBe(user.email);
        expect(response.body.data.name).toBe(user.name);
      });

      it("should return error without authorization header", async () => {
        const response = await request(app).get("/api/v1/auth/me");
        expect(response.status).toBe(401);
        expect(response.body.code).toBe(40101);
        expect(response.body.message).toBe("Authorization header required");
      });
    });
  });
});
