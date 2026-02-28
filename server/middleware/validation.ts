import type { Request, Response, NextFunction, RequestHandler } from "express";
import { z } from "zod";
import { ValidationError } from "../errors";

type ValidateTarget = "body" | "query" | "params" | "all";

const isZodSchema = (value: unknown): value is z.ZodTypeAny => {
  return typeof value === "object" && value !== null && "safeParse" in value;
};

export function validateRequest(
  req: Request,
  res: Response,
  next: NextFunction,
): void;
export function validateRequest<T extends z.ZodTypeAny>(
  schema: T,
  target?: ValidateTarget,
): RequestHandler;
export function validateRequest(
  arg1: z.ZodTypeAny | Request,
  arg2?: ValidateTarget | Response,
  arg3?: NextFunction,
): RequestHandler | void {
  // Backward compatibility for legacy routes that registered `validateRequest` directly.
  if (!isZodSchema(arg1)) {
    const next = arg3 as NextFunction;
    next();
    return;
  }

  const schema = arg1;
  const target = (typeof arg2 === "string" ? arg2 : "all") as ValidateTarget;
  return (req: Request, res: Response, next: NextFunction) => {
    try {
      const payload =
        target === "body"
          ? req.body
          : target === "query"
            ? req.query
            : target === "params"
              ? req.params
              : {
                  body: req.body,
                  query: req.query,
                  params: req.params,
                };
      const result = schema.safeParse(payload);

      if (!result.success) {
        const details = result.error.issues.map((issue) => ({
          field: issue.path.join("."),
          message: issue.message,
          code: issue.code,
        }));
        throw new ValidationError("Request validation failed", details);
      }

      (req as any).validated = result.data;
      next();
    } catch (error) {
      next(error);
    }
  };
}

export function validateBody<T extends z.ZodTypeAny>(schema: T) {
  return (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = schema.safeParse(req.body);

      if (!result.success) {
        const details = result.error.issues.map((issue) => ({
          field: issue.path.join("."),
          message: issue.message,
          code: issue.code,
        }));
        throw new ValidationError("Body validation failed", details);
      }

      (req as any).validatedBody = result.data;
      next();
    } catch (error) {
      next(error);
    }
  };
}

export function validateQuery<T extends z.ZodTypeAny>(schema: T) {
  return (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = schema.safeParse(req.query);

      if (!result.success) {
        const details = result.error.issues.map((issue) => ({
          field: issue.path.join("."),
          message: issue.message,
          code: issue.code,
        }));
        throw new ValidationError("Query validation failed", details);
      }

      (req as any).validatedQuery = result.data;
      next();
    } catch (error) {
      next(error);
    }
  };
}

export function validateParams<T extends z.ZodTypeAny>(schema: T) {
  return (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = schema.safeParse(req.params);

      if (!result.success) {
        const details = result.error.issues.map((issue) => ({
          field: issue.path.join("."),
          message: issue.message,
          code: issue.code,
        }));
        throw new ValidationError("Params validation failed", details);
      }

      (req as any).validatedParams = result.data;
      next();
    } catch (error) {
      next(error);
    }
  };
}
