import express from "express";
import { z } from "zod";
import { getAuthContext, requireCapability } from "../auth";
import { sendError, sendSuccess } from "../utils/response";
import {
  configureDailySchedule,
  listDailySchedules,
  listScheduleRuns,
  runScheduleNow,
} from "../services/wechat-scheduler";

const router = express.Router();
router.use(requireCapability("scheduler.manage"));

const ConfigureDailyScheduleSchema = z.object({
  name: z.string().min(1),
  sourceId: z.string().optional(),
  ghid: z.string().min(1),
  apiUrl: z.string().url(),
  apiKey: z.string().min(8),
  hourUTC: z.number().int().min(0).max(23).default(2),
  minuteUTC: z.number().int().min(0).max(59).default(0),
  enabled: z.boolean().default(true),
  groupIds: z.array(z.string()).optional(),
});

router.get(
  ["/wechat-source/schedules", "/platform/wechat-source/schedules"],
  async (req, res) => {
  try {
    const auth = getAuthContext(req);
    const items = await listDailySchedules(auth.tenantId);
    return sendSuccess(res, items);
  } catch (error) {
    return sendError(
      res,
      500,
      "Failed to list schedules",
      "INTERNAL_ERROR",
      error,
    );
  }
  },
);

router.post(
  ["/wechat-source/schedules", "/platform/wechat-source/schedules"],
  async (req, res) => {
  try {
    const auth = getAuthContext(req);
    const parsed = ConfigureDailyScheduleSchema.safeParse(req.body);
    if (!parsed.success) {
      return sendError(
        res,
        400,
        "Invalid schedule payload",
        "VALIDATION_ERROR",
        parsed.error.flatten(),
      );
    }

    const data = await configureDailySchedule({
      tenantId: auth.tenantId,
      name: parsed.data.name,
      ghid: parsed.data.ghid,
      apiUrl: parsed.data.apiUrl,
      apiKey: parsed.data.apiKey,
      hourUTC: parsed.data.hourUTC,
      minuteUTC: parsed.data.minuteUTC,
      enabled: parsed.data.enabled,
      groupIds: parsed.data.groupIds,
      actor: auth.keyName ?? "system",
      existingDataSourceId: parsed.data.sourceId,
    });
    return sendSuccess(res, data, 201);
  } catch (error) {
    return sendError(
      res,
      500,
      "Failed to configure schedule",
      "INTERNAL_ERROR",
      error,
    );
  }
  },
);

router.post(
  [
    "/wechat-source/schedules/:scheduleTaskId/run-now",
    "/platform/wechat-source/schedules/:scheduleTaskId/run-now",
  ],
  async (req, res) => {
    try {
      const auth = getAuthContext(req);
      const result = await runScheduleNow({
        tenantId: auth.tenantId,
        scheduleTaskId: req.params.scheduleTaskId,
        actor: auth.keyName ?? "manual",
      });
      return sendSuccess(res, result, 202);
    } catch (error) {
      return sendError(
        res,
        500,
        "Failed to run schedule",
        "INTERNAL_ERROR",
        error,
      );
    }
  },
);

router.get(
  ["/wechat-source/schedules/runs", "/platform/wechat-source/schedules/runs"],
  async (req, res) => {
  try {
    const auth = getAuthContext(req);
    const limit = req.query.limit ? Number(req.query.limit) : 50;
    const runs = await listScheduleRuns(
      auth.tenantId,
      Number.isFinite(limit) ? limit : 50,
    );
    return sendSuccess(res, runs);
  } catch (error) {
    return sendError(
      res,
      500,
      "Failed to list schedule runs",
      "INTERNAL_ERROR",
      error,
    );
  }
  },
);

export default router;
