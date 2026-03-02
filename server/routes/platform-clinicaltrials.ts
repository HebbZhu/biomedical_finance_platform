import express from "express";
import { z } from "zod";
import { requireCapability } from "../auth";
import {
  CLINICALTRIALS_INGESTION_BASE_URL,
  CLINICALTRIALS_INGESTION_TIMEOUT_MS,
} from "../config";
import { sendError, sendSuccess } from "../utils/response";

const router = express.Router();

const BackfillDrugSchema = z.object({
  drugNames: z.array(z.string().trim().min(1)).min(1).max(200),
});

const fetchJsonWithTimeout = async (url: string, init: RequestInit = {}) => {
  const controller = new AbortController();
  const timeout = setTimeout(
    () => controller.abort(),
    CLINICALTRIALS_INGESTION_TIMEOUT_MS,
  );
  try {
    const response = await fetch(url, {
      ...init,
      signal: controller.signal,
      headers: {
        "Content-Type": "application/json",
        ...(init.headers ?? {}),
      },
    });
    const text = await response.text();
    let body: any = null;
    if (text) {
      try {
        body = JSON.parse(text);
      } catch {
        body = { raw: text };
      }
    }
    return { ok: response.ok, status: response.status, body };
  } finally {
    clearTimeout(timeout);
  }
};

router.get(
  "/platform/clinicaltrials/ingestion/health",
  requireCapability("platform.access"),
  async (_req, res) => {
    try {
      const result = await fetchJsonWithTimeout(
        `${CLINICALTRIALS_INGESTION_BASE_URL}/health`,
        { method: "GET" },
      );
      if (!result.ok) {
        return sendError(
          res,
          502,
          "ClinicalTrials ingestion health check failed",
          "UPSTREAM_HEALTH_CHECK_FAILED",
          result.body,
        );
      }
      return sendSuccess(res, {
        connected: true,
        baseUrl: CLINICALTRIALS_INGESTION_BASE_URL,
        upstream: result.body,
      });
    } catch (error) {
      return sendError(
        res,
        502,
        "ClinicalTrials ingestion service unavailable",
        "UPSTREAM_UNAVAILABLE",
        error,
      );
    }
  },
);

router.post(
  "/platform/clinicaltrials/backfill/drug",
  requireCapability("scheduler.manage"),
  async (req, res) => {
    const parsed = BackfillDrugSchema.safeParse(req.body);
    if (!parsed.success) {
      return sendError(
        res,
        400,
        "Invalid backfill payload",
        "VALIDATION_ERROR",
        parsed.error.flatten(),
      );
    }
    try {
      const result = await fetchJsonWithTimeout(
        `${CLINICALTRIALS_INGESTION_BASE_URL}/backfill/drug`,
        {
          method: "POST",
          body: JSON.stringify({ drug_names: parsed.data.drugNames }),
        },
      );
      if (!result.ok) {
        return sendError(
          res,
          502,
          "ClinicalTrials backfill rejected by ingestion service",
          "UPSTREAM_BACKFILL_REJECTED",
          result.body,
        );
      }
      return sendSuccess(res, {
        ...result.body,
        requestedDrugNames: parsed.data.drugNames,
      });
    } catch (error) {
      return sendError(
        res,
        502,
        "Failed to submit ClinicalTrials backfill request",
        "UPSTREAM_UNAVAILABLE",
        error,
      );
    }
  },
);

export default router;

