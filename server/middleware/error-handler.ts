import type { Request, Response, NextFunction } from "express";
import { log } from "../observability/logger";
import { AppError, isAppError, isPrismaError, mapPrismaError } from "../errors";
import { getLanguageFromRequest, t } from "../i18n";

export function errorHandler(
  err: unknown,
  req: Request,
  res: Response,
  _next: NextFunction,
): void {
  const requestId = (req as { id?: string }).id;

  let error: AppError;

  if (isAppError(err)) {
    error = err;
  } else if (isPrismaError(err)) {
    error = mapPrismaError(err);
    log("warn", "prisma_error", {
      requestId,
      method: req.method,
      route: req.originalUrl,
      prismaCode: err.code,
      prismaMeta: err.meta,
    });
  } else {
    const typed = err as any;
    if (typed?.type === "entity.too.large") {
      error = new AppError("Request body too large", "PAYLOAD_TOO_LARGE", 413, [
        { message: `Limit: ${process.env.JSON_BODY_LIMIT ?? "2mb"}` },
      ]);
    } else if (typed?.type === "entity.parse.failed") {
      error = new AppError(
        "Malformed JSON request body",
        "MALFORMED_JSON",
        400,
      );
    } else {
      error = new AppError(
        err instanceof Error ? err.message : "Internal server error",
        "INTERNAL_ERROR",
        500,
      );
    }
  }

  if (error.statusCode >= 500) {
    log("error", "server_error", {
      requestId,
      method: req.method,
      route: req.originalUrl,
      errorCode: error.code,
      message: error.message,
      stack: err instanceof Error ? err.stack : undefined,
    });
  } else {
    log("warn", "client_error", {
      requestId,
      method: req.method,
      route: req.originalUrl,
      errorCode: error.code,
      message: error.message,
    });
  }

  // Get language from request
  const language = getLanguageFromRequest(req);

  // Translate error message
  let translatedMessage = error.message;
  switch (error.code) {
    case "INTERNAL_ERROR":
      translatedMessage = t('errors.internalError', language);
      break;
    case "NOT_FOUND":
      translatedMessage = t('errors.notFound', language);
      break;
    case "UNAUTHORIZED":
      translatedMessage = t('errors.unauthorized', language);
      break;
    case "FORBIDDEN":
      translatedMessage = t('errors.forbidden', language);
      break;
    case "VALIDATION_ERROR":
      translatedMessage = t('errors.validationError', language);
      break;
    case "BAD_REQUEST":
      translatedMessage = t('errors.badRequest', language);
      break;
    case "CONFLICT":
      translatedMessage = t('errors.conflict', language);
      break;
    case "RATE_LIMIT_EXCEEDED":
      translatedMessage = t('errors.rateLimitExceeded', language);
      break;
    case "PAYLOAD_TOO_LARGE":
      translatedMessage = t('errors.payloadTooLarge', language);
      break;
    case "MALFORMED_JSON":
      translatedMessage = t('errors.malformedJson', language);
      break;
    case "DATABASE_ERROR":
      translatedMessage = t('errors.databaseError', language);
      break;
    case "EXTERNAL_SERVICE_ERROR":
      translatedMessage = t('errors.externalServiceError', language);
      break;
  }

  const response: any = {
    success: false,
    error: {
      message: translatedMessage,
      code: error.code,
    },
    meta: {
      requestId,
      timestamp: Date.now(),
      language,
    },
  };

  if (error.details && error.details.length > 0) {
    // Translate details if needed
    response.error.details = error.details.map((detail: any) => ({
      ...detail,
      message: detail.message,
    }));
  }

  if (process.env.NODE_ENV === "development" && err instanceof Error) {
    response.error.stack = err.stack;
  }

  res.status(error.statusCode).json(response);
}
