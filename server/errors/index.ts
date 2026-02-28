export type ErrorCode =
  | "INTERNAL_ERROR"
  | "NOT_FOUND"
  | "UNAUTHORIZED"
  | "FORBIDDEN"
  | "VALIDATION_ERROR"
  | "BAD_REQUEST"
  | "CONFLICT"
  | "RATE_LIMIT_EXCEEDED"
  | "PAYLOAD_TOO_LARGE"
  | "MALFORMED_JSON"
  | "DATABASE_ERROR"
  | "EXTERNAL_SERVICE_ERROR"
  | "FILE_UPLOAD_ERROR";

export interface ErrorDetail {
  field?: string;
  message: string;
  code?: string;
}

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: ErrorCode;
  public readonly details?: ErrorDetail[];
  public readonly isOperational: boolean;

  constructor(
    message: string,
    code: ErrorCode = "INTERNAL_ERROR",
    statusCode: number = 500,
    details?: ErrorDetail[],
    isOperational: boolean = true,
  ) {
    super(message);
    this.name = "AppError";
    this.code = code;
    this.statusCode = statusCode;
    this.details = details;
    this.isOperational = isOperational;
    Error.captureStackTrace(this, this.constructor);
  }
}

export class NotFoundError extends AppError {
  constructor(message: string = "Resource not found", details?: ErrorDetail[]) {
    super(message, "NOT_FOUND", 404, details);
  }
}

export class ValidationError extends AppError {
  constructor(message: string = "Validation failed", details?: ErrorDetail[]) {
    super(message, "VALIDATION_ERROR", 400, details);
  }
}

export class BadRequestError extends AppError {
  constructor(message: string = "Bad request", details?: ErrorDetail[]) {
    super(message, "BAD_REQUEST", 400, details);
  }
}

export class UnauthorizedError extends AppError {
  constructor(message: string = "Unauthorized", details?: ErrorDetail[]) {
    super(message, "UNAUTHORIZED", 401, details);
  }
}

export class ForbiddenError extends AppError {
  constructor(message: string = "Forbidden", details?: ErrorDetail[]) {
    super(message, "FORBIDDEN", 403, details);
  }
}

export class ConflictError extends AppError {
  constructor(message: string = "Conflict", details?: ErrorDetail[]) {
    super(message, "CONFLICT", 409, details);
  }
}

export class RateLimitError extends AppError {
  constructor(
    message: string = "Rate limit exceeded",
    details?: ErrorDetail[],
  ) {
    super(message, "RATE_LIMIT_EXCEEDED", 429, details);
  }
}

export class DatabaseError extends AppError {
  constructor(message: string = "Database error", details?: ErrorDetail[]) {
    super(message, "DATABASE_ERROR", 500, details);
  }
}

export class ExternalServiceError extends AppError {
  constructor(
    message: string = "External service error",
    details?: ErrorDetail[],
  ) {
    super(message, "EXTERNAL_SERVICE_ERROR", 502, details);
  }
}

export function isAppError(error: unknown): error is AppError {
  return error instanceof AppError;
}

export function isPrismaError(
  error: unknown,
): error is { code: string; meta?: any } {
  return typeof error === "object" && error !== null && "code" in error;
}

export function mapPrismaError(error: { code: string; meta?: any }): AppError {
  switch (error.code) {
    case "P2002":
      return new ConflictError("Unique constraint violation", [
        { field: error.meta?.target?.[0], message: "Value already exists" },
      ]);
    case "P2003":
      return new BadRequestError("Foreign key constraint violation");
    case "P2025":
      return new NotFoundError("Record not found");
    case "P2014":
      return new ConflictError("Related records exist, cannot delete");
    default:
      return new DatabaseError("Database operation failed");
  }
}
