import { describe, it, expect } from "vitest";
import {
  AppError,
  NotFoundError,
  ValidationError,
  isAppError,
  isPrismaError,
  mapPrismaError,
} from "../errors";

describe("AppError", () => {
  it("should create an instance with default values", () => {
    const error = new AppError("Test error");
    expect(error.message).toBe("Test error");
    expect(error.statusCode).toBe(500);
    expect(error.code).toBe("INTERNAL_ERROR");
    expect(error.isOperational).toBe(true);
  });

  it("should create an instance with custom values", () => {
    const error = new AppError("Custom error", "NOT_FOUND", 404, [
      { field: "id", message: "Not found" },
    ]);
    expect(error.message).toBe("Custom error");
    expect(error.statusCode).toBe(404);
    expect(error.code).toBe("NOT_FOUND");
    expect(error.details).toEqual([{ field: "id", message: "Not found" }]);
  });
});

describe("Specialized Errors", () => {
  it("should create NotFoundError", () => {
    const error = new NotFoundError("Resource not found");
    expect(error.statusCode).toBe(404);
    expect(error.code).toBe("NOT_FOUND");
  });

  it("should create ValidationError", () => {
    const error = new ValidationError("Validation failed");
    expect(error.statusCode).toBe(400);
    expect(error.code).toBe("VALIDATION_ERROR");
  });
});

describe("Type Guards", () => {
  it("should recognize AppError", () => {
    const error = new AppError("Test");
    expect(isAppError(error)).toBe(true);
    expect(isAppError(new Error("Test"))).toBe(false);
  });

  it("should recognize PrismaError", () => {
    const prismaError = { code: "P2002", meta: { target: ["email"] } };
    expect(isPrismaError(prismaError)).toBe(true);
    expect(isPrismaError(new Error("Test"))).toBe(false);
  });
});

describe("Prisma Error Mapping", () => {
  it("should map P2002 to ConflictError", () => {
    const error = mapPrismaError({
      code: "P2002",
      meta: { target: ["email"] },
    });
    expect(error.code).toBe("CONFLICT");
    expect(error.statusCode).toBe(409);
  });

  it("should map P2025 to NotFoundError", () => {
    const error = mapPrismaError({ code: "P2025" });
    expect(error.code).toBe("NOT_FOUND");
    expect(error.statusCode).toBe(404);
  });

  it("should map unknown code to DatabaseError", () => {
    const error = mapPrismaError({ code: "UNKNOWN" });
    expect(error.code).toBe("DATABASE_ERROR");
    expect(error.statusCode).toBe(500);
  });
});
