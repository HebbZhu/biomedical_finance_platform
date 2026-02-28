import { describe, it, expect } from "vitest";
import {
  ArticleCreateSchema,
  CompanyCreateSchema,
  AgentCreateSchema,
  AgentTaskCreateSchema,
} from "./schemas";

describe("Validation Module", () => {
  describe("Article Validation", () => {
    it("should validate create article with valid data", () => {
      const result = ArticleCreateSchema.safeParse({
        title: "Test Article",
        content: "This is a test article content",
      });
      expect(result.success).toBe(true);
    });

    it("should reject create article with missing title", () => {
      const result = ArticleCreateSchema.safeParse({
        content: "This is a test article content",
      });
      expect(result.success).toBe(false);
    });
  });

  describe("Company Validation", () => {
    it("should validate create company with valid data", () => {
      const result = CompanyCreateSchema.safeParse({
        name: "Test Company",
      });
      expect(result.success).toBe(true);
    });

    it("should reject create company with missing name", () => {
      const result = CompanyCreateSchema.safeParse({});
      expect(result.success).toBe(false);
    });
  });

  describe("Agent Validation", () => {
    it("should validate create agent with valid data", () => {
      const result = AgentCreateSchema.safeParse({
        name: "Test Agent",
      });
      expect(result.success).toBe(true);
    });

    it("should reject create agent with missing name", () => {
      const result = AgentCreateSchema.safeParse({});
      expect(result.success).toBe(false);
    });
  });

  describe("Agent Task Validation", () => {
    it("should validate create agent task with valid data", () => {
      const result = AgentTaskCreateSchema.safeParse({
        agentId: "550e8400-e29b-41d4-a716-446655440000",
        name: "Test Task",
        type: "analysis",
      });
      expect(result.success).toBe(true);
    });

    it("should reject create agent task with missing name", () => {
      const result = AgentTaskCreateSchema.safeParse({
        agentId: "550e8400-e29b-41d4-a716-446655440000",
        type: "analysis",
      });
      expect(result.success).toBe(false);
    });
  });

  describe("Validation Schemas", () => {
    it("should export all validation schemas", () => {
      expect(ArticleCreateSchema).toBeDefined();
      expect(CompanyCreateSchema).toBeDefined();
      expect(AgentCreateSchema).toBeDefined();
      expect(AgentTaskCreateSchema).toBeDefined();
    });
  });
});
