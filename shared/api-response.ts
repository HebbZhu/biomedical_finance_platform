export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: {
    message: string;
    code: string;
    details?: unknown;
  };
  meta?: {
    timestamp: number;
    requestId?: string;
    language?: string;
    message?: string;
    pagination?: {
      page: number;
      pageSize: number;
      total: number;
    };
  };
}

export function successResponse<T>(
  data: T,
  meta?: ApiResponse["meta"],
): ApiResponse<T> {
  return {
    success: true,
    data,
    meta: {
      timestamp: Date.now(),
      ...meta,
    },
  };
}

export function errorResponse(
  message: string,
  code: string,
  details?: unknown,
): ApiResponse {
  return {
    success: false,
    error: {
      message,
      code,
      details,
    },
    meta: {
      timestamp: Date.now(),
    },
  };
}

export enum ErrorCode {
  BAD_REQUEST = "BAD_REQUEST",
  UNAUTHORIZED = "UNAUTHORIZED",
  FORBIDDEN = "FORBIDDEN",
  NOT_FOUND = "NOT_FOUND",
  INTERNAL_ERROR = "INTERNAL_ERROR",
  VALIDATION_ERROR = "VALIDATION_ERROR",
  MICROSERVICE_ERROR = "MICROSERVICE_ERROR",
}
