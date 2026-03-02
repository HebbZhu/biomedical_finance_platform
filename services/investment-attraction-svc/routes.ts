import { Router } from "express";
import {
  appendProjectNote,
  createProfile,
  createProject,
  getCompanyPanorama,
  getOverview,
  listProfiles,
  listProjects,
  screeningTargets,
  updateProjectStatus,
} from "./service";

const router = Router();

router.get("/overview", getOverview);

router.get("/profiles", listProfiles);
router.post("/profiles", createProfile);

router.post("/screening", screeningTargets);
router.get("/companies/:id/panorama", getCompanyPanorama);

router.get("/projects", listProjects);
router.post("/projects", createProject);
router.patch("/projects/:id/status", updateProjectStatus);
router.patch("/projects/:id/notes", appendProjectNote);

export default router;
