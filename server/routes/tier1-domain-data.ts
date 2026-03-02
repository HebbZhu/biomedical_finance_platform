import express from "express";
import { getAuthContext } from "../auth";
import { STORAGE_SERVICE_BASE_URL, STORAGE_SERVICE_TIMEOUT_MS } from "../config";
import { sendError, sendSuccess } from "../utils/response";

const router = express.Router();

const fetchJsonWithTimeout = async (url: string, init: RequestInit = {}) => {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), STORAGE_SERVICE_TIMEOUT_MS);
  try {
    const response = await fetch(url, { ...init, signal: controller.signal });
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

router.get("/targets/:targetSymbol/associations", async (req, res) => {
  try {
    getAuthContext(req);
    const symbol = String(req.params.targetSymbol || "").trim();
    const limitRaw = Number(req.query.limit ?? 100);
    const limit = Number.isFinite(limitRaw) ? Math.max(1, Math.min(limitRaw, 500)) : 100;
    const upstream = await fetchJsonWithTimeout(
      `${STORAGE_SERVICE_BASE_URL}/targets/${encodeURIComponent(symbol)}/associations?limit=${limit}`,
      { method: "GET" },
    );
    if (!upstream.ok) {
      return sendError(res, 502, "Failed to fetch target associations", "UPSTREAM_ERROR", upstream.body);
    }
    return sendSuccess(res, {
      targetSymbol: symbol,
      items: upstream.body?.items ?? [],
    });
  } catch (error) {
    return sendError(res, 502, "Target association service unavailable", "UPSTREAM_UNAVAILABLE", error);
  }
});

router.get("/diseases/:diseaseName/epidemiology", async (req, res) => {
  try {
    getAuthContext(req);
    const diseaseName = String(req.params.diseaseName || "").trim();
    const limitRaw = Number(req.query.limit ?? 100);
    const limit = Number.isFinite(limitRaw) ? Math.max(1, Math.min(limitRaw, 500)) : 100;
    const upstream = await fetchJsonWithTimeout(
      `${STORAGE_SERVICE_BASE_URL}/diseases/${encodeURIComponent(diseaseName)}/epidemiology?limit=${limit}`,
      { method: "GET" },
    );
    if (!upstream.ok) {
      return sendError(res, 502, "Failed to fetch disease epidemiology", "UPSTREAM_ERROR", upstream.body);
    }
    return sendSuccess(res, {
      diseaseName,
      items: upstream.body?.items ?? [],
    });
  } catch (error) {
    return sendError(res, 502, "Epidemiology service unavailable", "UPSTREAM_UNAVAILABLE", error);
  }
});

export default router;

