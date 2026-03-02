import { Router } from "express";
import {
  createAlertRule,
  createMonitoredCompany,
  deleteAlertRule,
  generateReport,
  listAlertRules,
  listMonitoredCompanies,
  listRiskEvents,
  removeMonitoredCompany,
  updateAlertRule,
} from "./service";

const router = Router();

router.get("/companies", listMonitoredCompanies);
router.post("/companies", createMonitoredCompany);
router.delete("/companies/:id", removeMonitoredCompany);

router.get("/alerts", listAlertRules);
router.post("/alerts", createAlertRule);
router.patch("/alerts/:id", updateAlertRule);
router.delete("/alerts/:id", deleteAlertRule);

router.get("/events", listRiskEvents);
router.post("/reports", generateReport);

export default router;
