import express from "express";
import { z } from "zod";
import { requireCapability } from "../auth";
import {
  CHEMBL_INGESTION_BASE_URL,
  EPIDB_INGESTION_BASE_URL,
  OPENFDA_INGESTION_BASE_URL,
  OPENTARGETS_INGESTION_BASE_URL,
  PUBMED_INGESTION_BASE_URL,
  TIER1_INGESTION_TIMEOUT_MS,
} from "../config";
import { sendError, sendSuccess } from "../utils/response";

const router = express.Router();

const FaersPayload = z.object({
  limit: z.coerce.number().int().min(1).max(1000).default(200),
});

const RecallPayload = z.object({
  limit: z.coerce.number().int().min(1).max(1000).default(200),
});

const PubmedPayload = z.object({
  nctIds: z.array(z.string().trim().min(1)).min(1).max(200),
});

const OpenTargetsPayload = z.object({
  targetSymbols: z.array(z.string().trim().min(1)).min(1).max(200),
  limit: z.coerce.number().int().min(1).max(100).default(25),
});

const ChemblPayload = z.object({
  drugNames: z.array(z.string().trim().min(1)).min(1).max(200),
  limit: z.coerce.number().int().min(1).max(1000).default(50),
});

const EpiPayload = z.object({
  indicatorCodes: z.array(z.string().trim().min(1)).min(1).max(100),
  limit: z.coerce.number().int().min(1).max(500).default(200),
});

const requestJson = async (url: string, init: RequestInit = {}) => {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), TIER1_INGESTION_TIMEOUT_MS);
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
  "/platform/tier1/health",
  requireCapability("platform.access"),
  async (_req, res) => {
    const services = [
      { key: "openfda", url: `${OPENFDA_INGESTION_BASE_URL}/health` },
      { key: "pubmed", url: `${PUBMED_INGESTION_BASE_URL}/health` },
      { key: "opentargets", url: `${OPENTARGETS_INGESTION_BASE_URL}/health` },
      { key: "chembl", url: `${CHEMBL_INGESTION_BASE_URL}/health` },
      { key: "epidb", url: `${EPIDB_INGESTION_BASE_URL}/health` },
    ];

    const results = await Promise.all(
      services.map(async (service) => {
        try {
          const result = await requestJson(service.url, { method: "GET" });
          return {
            key: service.key,
            connected: result.ok,
            statusCode: result.status,
            body: result.body,
          };
        } catch (error) {
          return {
            key: service.key,
            connected: false,
            statusCode: 0,
            body: { error: String(error) },
          };
        }
      }),
    );

    return sendSuccess(res, {
      services: results,
      allConnected: results.every((item) => item.connected),
    });
  },
);

router.post(
  "/platform/tier1/openfda/backfill/faers",
  requireCapability("scheduler.manage"),
  async (req, res) => {
    const parsed = FaersPayload.safeParse(req.body ?? {});
    if (!parsed.success) {
      return sendError(res, 400, "Invalid payload", "VALIDATION_ERROR", parsed.error.flatten());
    }
    try {
      const result = await requestJson(`${OPENFDA_INGESTION_BASE_URL}/backfill/faers`, {
        method: "POST",
        body: JSON.stringify({ limit: parsed.data.limit }),
      });
      if (!result.ok) {
        return sendError(res, 502, "openFDA FAERS backfill rejected", "UPSTREAM_ERROR", result.body);
      }
      return sendSuccess(res, result.body);
    } catch (error) {
      return sendError(res, 502, "openFDA service unavailable", "UPSTREAM_UNAVAILABLE", error);
    }
  },
);

router.post(
  "/platform/tier1/openfda/backfill/recalls",
  requireCapability("scheduler.manage"),
  async (req, res) => {
    const parsed = RecallPayload.safeParse(req.body ?? {});
    if (!parsed.success) {
      return sendError(res, 400, "Invalid payload", "VALIDATION_ERROR", parsed.error.flatten());
    }
    try {
      const result = await requestJson(`${OPENFDA_INGESTION_BASE_URL}/backfill/recalls`, {
        method: "POST",
        body: JSON.stringify({ limit: parsed.data.limit }),
      });
      if (!result.ok) {
        return sendError(res, 502, "openFDA recall backfill rejected", "UPSTREAM_ERROR", result.body);
      }
      return sendSuccess(res, result.body);
    } catch (error) {
      return sendError(res, 502, "openFDA service unavailable", "UPSTREAM_UNAVAILABLE", error);
    }
  },
);

router.post(
  "/platform/tier1/pubmed/backfill",
  requireCapability("scheduler.manage"),
  async (req, res) => {
    const parsed = PubmedPayload.safeParse(req.body ?? {});
    if (!parsed.success) {
      return sendError(res, 400, "Invalid payload", "VALIDATION_ERROR", parsed.error.flatten());
    }
    try {
      const result = await requestJson(`${PUBMED_INGESTION_BASE_URL}/backfill/publications`, {
        method: "POST",
        body: JSON.stringify({ nct_ids: parsed.data.nctIds }),
      });
      if (!result.ok) {
        return sendError(res, 502, "PubMed backfill rejected", "UPSTREAM_ERROR", result.body);
      }
      return sendSuccess(res, result.body);
    } catch (error) {
      return sendError(res, 502, "PubMed service unavailable", "UPSTREAM_UNAVAILABLE", error);
    }
  },
);

router.post(
  "/platform/tier1/opentargets/backfill",
  requireCapability("scheduler.manage"),
  async (req, res) => {
    const parsed = OpenTargetsPayload.safeParse(req.body ?? {});
    if (!parsed.success) {
      return sendError(res, 400, "Invalid payload", "VALIDATION_ERROR", parsed.error.flatten());
    }
    try {
      const result = await requestJson(`${OPENTARGETS_INGESTION_BASE_URL}/backfill/associations`, {
        method: "POST",
        body: JSON.stringify({
          target_symbols: parsed.data.targetSymbols,
          limit: parsed.data.limit,
        }),
      });
      if (!result.ok) {
        return sendError(res, 502, "OpenTargets backfill rejected", "UPSTREAM_ERROR", result.body);
      }
      return sendSuccess(res, result.body);
    } catch (error) {
      return sendError(res, 502, "OpenTargets service unavailable", "UPSTREAM_UNAVAILABLE", error);
    }
  },
);

router.post(
  "/platform/tier1/chembl/backfill",
  requireCapability("scheduler.manage"),
  async (req, res) => {
    const parsed = ChemblPayload.safeParse(req.body ?? {});
    if (!parsed.success) {
      return sendError(res, 400, "Invalid payload", "VALIDATION_ERROR", parsed.error.flatten());
    }
    try {
      const result = await requestJson(`${CHEMBL_INGESTION_BASE_URL}/backfill/activities`, {
        method: "POST",
        body: JSON.stringify({
          drug_names: parsed.data.drugNames,
          limit: parsed.data.limit,
        }),
      });
      if (!result.ok) {
        return sendError(res, 502, "ChEMBL backfill rejected", "UPSTREAM_ERROR", result.body);
      }
      return sendSuccess(res, result.body);
    } catch (error) {
      return sendError(res, 502, "ChEMBL service unavailable", "UPSTREAM_UNAVAILABLE", error);
    }
  },
);

router.post(
  "/platform/tier1/epidb/backfill",
  requireCapability("scheduler.manage"),
  async (req, res) => {
    const parsed = EpiPayload.safeParse(req.body ?? {});
    if (!parsed.success) {
      return sendError(res, 400, "Invalid payload", "VALIDATION_ERROR", parsed.error.flatten());
    }
    try {
      const result = await requestJson(`${EPIDB_INGESTION_BASE_URL}/backfill/epidemiology`, {
        method: "POST",
        body: JSON.stringify({
          indicator_codes: parsed.data.indicatorCodes,
          limit: parsed.data.limit,
        }),
      });
      if (!result.ok) {
        return sendError(res, 502, "Epidemiology backfill rejected", "UPSTREAM_ERROR", result.body);
      }
      return sendSuccess(res, result.body);
    } catch (error) {
      return sendError(res, 502, "Epidemiology service unavailable", "UPSTREAM_UNAVAILABLE", error);
    }
  },
);

export default router;

