import { Router } from "express";
import { getCompanyScore, getHotspots, getOverview } from "./service";

const router = Router();

router.get("/overview", getOverview);
router.get("/hotspots", getHotspots);
router.get("/scoring/:companyId", getCompanyScore);

export default router;
