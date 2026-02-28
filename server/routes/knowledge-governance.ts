import express from "express";
import { z } from "zod";
import { sendError, sendSuccess } from "../utils/response";
import {
  ENTITY_TAXONOMY_V1,
  RELATION_DENYLIST_V1,
  RELATION_WHITELIST_V1,
  validateRelationByOntologyV1,
} from "../services/knowledge-governance";

const router = express.Router();

const RelationValidationSchema = z.object({
  relationType: z.string().min(1),
  sourceType: z.string().min(1),
  targetType: z.string().min(1),
});

router.get("/knowledge-governance/ontology/v1", (_req, res) => {
  return sendSuccess(res, {
    version: "v1",
    frozenAt: "2026-02-24",
    entities: ENTITY_TAXONOMY_V1,
    relationWhitelist: RELATION_WHITELIST_V1,
    relationDenylist: RELATION_DENYLIST_V1,
  });
});

router.post("/knowledge-governance/relations/validate", (req, res) => {
  const parsed = RelationValidationSchema.safeParse(req.body);
  if (!parsed.success) {
    return sendError(
      res,
      400,
      "Invalid relation validation payload",
      "VALIDATION_ERROR",
      parsed.error.flatten(),
    );
  }
  return sendSuccess(res, validateRelationByOntologyV1(parsed.data));
});

export default router;
