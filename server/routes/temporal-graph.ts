import { Router, Request, Response } from "express";
import { temporalGraphService } from "../services/temporal-graph";
import {
  CreateVersionInput,
  UpdateVersionInput,
  VersionQueryOptions,
  CreateRelationInput,
  UpdateRelationInput,
  RelationQueryOptions,
} from "../services/temporal-graph/types";
import { validateRequest } from "../middleware/validation";
import { log } from "../observability/logger";
import { validateRelationByOntologyV1 } from "../services/knowledge-governance";

const router = Router();

// 版本管理路由
router.post(
  "/versions",
  validateRequest,
  async (req: Request, res: Response) => {
    try {
      const input: CreateVersionInput = req.body;
      const tenantId = req.tenantId || "default";

      const result = await temporalGraphService.createVersion(input, tenantId);

      if (result.success) {
        res.status(201).json(result);
      } else {
        res.status(400).json(result);
      }
    } catch (error) {
      log.error("Error creating version", { error });
      res.status(500).json({ success: false, error: "Internal server error" });
    }
  },
);

router.put(
  "/versions/:id",
  validateRequest,
  async (req: Request, res: Response) => {
    try {
      const input: UpdateVersionInput = { id: req.params.id, ...req.body };

      const result = await temporalGraphService.updateVersion(input);

      if (result.success) {
        res.json(result);
      } else {
        res.status(400).json(result);
      }
    } catch (error) {
      log.error("Error updating version", { error });
      res.status(500).json({ success: false, error: "Internal server error" });
    }
  },
);

router.get("/versions", async (req: Request, res: Response) => {
  try {
    const options: VersionQueryOptions = {
      entityType: req.query.entityType as string,
      entityId: req.query.entityId as string,
      isCurrent: req.query.isCurrent === "true",
      limit: req.query.limit ? parseInt(req.query.limit as string) : undefined,
      offset: req.query.offset
        ? parseInt(req.query.offset as string)
        : undefined,
    };

    if (req.query.validAt) {
      options.validAt = new Date(req.query.validAt as string);
    }

    const tenantId = req.tenantId || "default";
    const result = await temporalGraphService.getVersions(options, tenantId);

    if (result.success) {
      res.json(result);
    } else {
      res.status(400).json(result);
    }
  } catch (error) {
    log.error("Error getting versions", { error });
    res.status(500).json({ success: false, error: "Internal server error" });
  }
});

router.get(
  "/versions/history/:entityType/:entityId",
  async (req: Request, res: Response) => {
    try {
      const { entityType, entityId } = req.params;
      const tenantId = req.tenantId || "default";

      const result = await temporalGraphService.getVersionHistory(
        entityType,
        entityId,
        tenantId,
      );

      if (result.success) {
        res.json(result);
      } else {
        res.status(400).json(result);
      }
    } catch (error) {
      log.error("Error getting version history", { error });
      res.status(500).json({ success: false, error: "Internal server error" });
    }
  },
);

// 关系管理路由
router.post(
  "/relations",
  validateRequest,
  async (req: Request, res: Response) => {
    try {
      const input: CreateRelationInput = req.body;
      const strictOntology = req.query.strictOntology !== "false";
      if (strictOntology) {
        const check = validateRelationByOntologyV1({
          relationType: input.relationType,
          sourceType: input.sourceType,
          targetType: input.targetType,
        });
        if (!check.pass) {
          return res
            .status(422)
            .json({ success: false, error: check.message, code: check.code });
        }
      }
      const tenantId = req.tenantId || "default";

      const result = await temporalGraphService.createRelation(input, tenantId);

      if (result.success) {
        res.status(201).json(result);
      } else {
        res.status(400).json(result);
      }
    } catch (error) {
      log.error("Error creating relation", { error });
      res.status(500).json({ success: false, error: "Internal server error" });
    }
  },
);

router.put(
  "/relations/:id",
  validateRequest,
  async (req: Request, res: Response) => {
    try {
      const input: UpdateRelationInput = { id: req.params.id, ...req.body };

      const result = await temporalGraphService.updateRelation(input);

      if (result.success) {
        res.json(result);
      } else {
        res.status(400).json(result);
      }
    } catch (error) {
      log.error("Error updating relation", { error });
      res.status(500).json({ success: false, error: "Internal server error" });
    }
  },
);

router.get("/relations", async (req: Request, res: Response) => {
  try {
    const options: RelationQueryOptions = {
      relationType: req.query.relationType as string,
      sourceType: req.query.sourceType as string,
      sourceId: req.query.sourceId as string,
      targetType: req.query.targetType as string,
      targetId: req.query.targetId as string,
      isCurrent: req.query.isCurrent === "true",
      limit: req.query.limit ? parseInt(req.query.limit as string) : undefined,
      offset: req.query.offset
        ? parseInt(req.query.offset as string)
        : undefined,
    };

    if (req.query.validAt) {
      options.validAt = new Date(req.query.validAt as string);
    }

    const tenantId = req.tenantId || "default";
    const result = await temporalGraphService.getRelations(options, tenantId);

    if (result.success) {
      res.json(result);
    } else {
      res.status(400).json(result);
    }
  } catch (error) {
    log.error("Error getting relations", { error });
    res.status(500).json({ success: false, error: "Internal server error" });
  }
});

router.get(
  "/relations/history/:relationType/:sourceType/:sourceId/:targetType/:targetId",
  async (req: Request, res: Response) => {
    try {
      const { relationType, sourceType, sourceId, targetType, targetId } =
        req.params;
      const tenantId = req.tenantId || "default";

      const result = await temporalGraphService.getRelationHistory(
        relationType,
        sourceType,
        sourceId,
        targetType,
        targetId,
        tenantId,
      );

      if (result.success) {
        res.json(result);
      } else {
        res.status(400).json(result);
      }
    } catch (error) {
      log.error("Error getting relation history", { error });
      res.status(500).json({ success: false, error: "Internal server error" });
    }
  },
);

// 时间点查询
router.get("/relations/at-time/:time", async (req: Request, res: Response) => {
  try {
    const time = new Date(req.params.time);
    const options: Omit<RelationQueryOptions, "validAt"> = {
      relationType: req.query.relationType as string,
      sourceType: req.query.sourceType as string,
      sourceId: req.query.sourceId as string,
      targetType: req.query.targetType as string,
      targetId: req.query.targetId as string,
      isCurrent: req.query.isCurrent === "true",
      limit: req.query.limit ? parseInt(req.query.limit as string) : undefined,
      offset: req.query.offset
        ? parseInt(req.query.offset as string)
        : undefined,
    };

    const tenantId = req.tenantId || "default";
    const result = await temporalGraphService.getRelationsAtTime(
      time,
      options,
      tenantId,
    );

    if (result.success) {
      res.json(result);
    } else {
      res.status(400).json(result);
    }
  } catch (error) {
    log.error("Error getting relations at time", { error });
    res.status(500).json({ success: false, error: "Internal server error" });
  }
});

// 版本比较
router.get(
  "/versions/compare/:entityType/:entityId/:version1/:version2",
  async (req: Request, res: Response) => {
    try {
      const { entityType, entityId, version1, version2 } = req.params;
      const tenantId = req.tenantId || "default";

      const result = await temporalGraphService.compareVersions(
        entityType,
        entityId,
        parseInt(version1),
        parseInt(version2),
        tenantId,
      );

      if (result.success) {
        res.json(result);
      } else {
        res.status(400).json(result);
      }
    } catch (error) {
      log.error("Error comparing versions", { error });
      res.status(500).json({ success: false, error: "Internal server error" });
    }
  },
);

router.get(
  "/events/chain/:entityType/:entityId",
  async (req: Request, res: Response) => {
    try {
      const { entityType, entityId } = req.params;
      const tenantId = req.tenantId || "default";
      const depth = req.query.depth ? parseInt(String(req.query.depth), 10) : 2;
      const directionRaw = String(req.query.direction ?? "both");
      const direction =
        directionRaw === "outbound" ||
        directionRaw === "inbound" ||
        directionRaw === "both"
          ? directionRaw
          : "both";
      const relationTypes = req.query.relationTypes
        ? String(req.query.relationTypes)
            .split(",")
            .map((item) => item.trim())
            .filter(Boolean)
        : undefined;
      const validAt = req.query.validAt
        ? new Date(String(req.query.validAt))
        : undefined;

      const result = await temporalGraphService.getEventChain(
        entityType,
        entityId,
        {
          depth: Number.isFinite(depth) ? depth : 2,
          direction,
          relationTypes,
          validAt,
          isCurrent:
            req.query.isCurrent === undefined
              ? undefined
              : req.query.isCurrent === "true",
        },
        tenantId,
      );

      if (result.success) {
        res.json(result);
      } else {
        res.status(400).json(result);
      }
    } catch (error) {
      log.error("Error getting event chain", { error });
      res.status(500).json({ success: false, error: "Internal server error" });
    }
  },
);

export default router;
