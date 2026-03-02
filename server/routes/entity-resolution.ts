import express from "express";
import prisma from "../db/prisma";
import { getAuthContext } from "../auth";
import { sendSuccess, sendError } from "../utils/response";
import {
  EntityResolver,
  DataQualityAssessor,
} from "../services/entity-resolution";
import {
  buildAnchorsFromAliyunProfile,
  isAliyunBizConfigured,
  mergeCompanyAnchors,
  queryAliyunCompanyProfile,
} from "../services/entity-resolution/company-biz-evidence";
import { resolveCanonicalCompanyQuery } from "../services/entity-resolution/company-canonical-query";
import { ingestAliyunProfileToKnowledge } from "../services/entity-resolution/company-knowledge-ingestion";
import { enqueueEntityResolutionManualReview } from "../services/entity-resolution/company-review-queue";
import { runDomainGovernanceAgent } from "../services/governance";
import { AccuracyMode } from "../services/governance/types";
import {
  DISCLOSURE_DATA_QUALITY_THRESHOLD,
  ENTITY_REVIEW_CONFIDENCE_THRESHOLD,
} from "../config";
import { buildCompanyDataQualityMeta } from "../services/entity-resolution/company-quality";

const router = express.Router();

router.post("/entity-resolution/company/canonicalize", async (req, res) => {
  try {
    const auth = getAuthContext(req);
    const { name, anchors } = req.body;
    if (!name) {
      return sendError(res, 400, "Company name is required", "BAD_REQUEST");
    }
    const decision = await resolveCanonicalCompanyQuery({
      tenantId: auth.tenantId,
      inputName: String(name),
      anchors,
    });
    return sendSuccess(res, decision);
  } catch (error) {
    console.error("Error canonicalizing company name:", error);
    return sendError(
      res,
      500,
      "Failed to canonicalize company name",
      "INTERNAL_ERROR",
      error,
    );
  }
});

router.get("/entity-resolution/review-queue", async (req, res) => {
  try {
    const auth = getAuthContext(req);
    const status = String(req.query.status ?? "pending");
    const limit = Math.min(200, Math.max(1, Number(req.query.limit ?? 50)));

    const tasks = await prisma.agentTask.findMany({
      where: {
        tenantId: auth.tenantId,
        type: "entity_resolution_manual_review",
        ...(status === "all" ? {} : { status }),
      },
      include: {
        agent: {
          select: { id: true, name: true, type: true },
        },
      },
      orderBy: { createdAt: "desc" },
      take: limit,
    });

    return sendSuccess(res, {
      items: tasks,
      total: tasks.length,
      status: status,
    });
  } catch (error) {
    console.error("Error listing entity review queue:", error);
    return sendError(
      res,
      500,
      "Failed to list entity review queue",
      "INTERNAL_ERROR",
      error,
    );
  }
});

router.post("/entity-resolution/company", async (req, res) => {
  try {
    const auth = getAuthContext(req);
    const { name, aliases, anchors } = req.body;
    const mode: AccuracyMode =
      req.query.mode === "disclosure" ? "disclosure" : "research";

    if (!name) {
      return sendError(res, 400, "Company name is required", "BAD_REQUEST");
    }

    const governance = runDomainGovernanceAgent({
      domain: "knowledge_graph",
      mode,
      payload: { name, aliases },
      provenance: {
        sourceType: "entity_resolution",
        sourceRef: "entity_resolution/company",
        capturedAt: new Date().toISOString(),
        extractorVersion: "entity_resolver_v1",
      },
    });
    if (mode === "disclosure" && governance.decision !== "auto_pass") {
      return sendError(
        res,
        412,
        "Quality gate failed for disclosure mode",
        "QUALITY_GATE_BLOCKED",
        {
          governance,
        },
      );
    }

    const resolver = new EntityResolver();
    const result = await resolver.resolveCompany(
      name,
      auth.tenantId,
      aliases,
      anchors,
    );

    sendSuccess(res, { ...result, governance });
  } catch (error) {
    console.error("Error resolving company:", error);
    sendError(res, 500, "Failed to resolve company", "INTERNAL_ERROR", error);
  }
});

router.post("/entity-resolution/drug", async (req, res) => {
  try {
    const auth = getAuthContext(req);
    const { name, aliases } = req.body;
    const mode: AccuracyMode =
      req.query.mode === "disclosure" ? "disclosure" : "research";

    if (!name) {
      return sendError(res, 400, "Drug name is required", "BAD_REQUEST");
    }

    const governance = runDomainGovernanceAgent({
      domain: "knowledge_graph",
      mode,
      payload: { name, aliases },
      provenance: {
        sourceType: "entity_resolution",
        sourceRef: "entity_resolution/drug",
        capturedAt: new Date().toISOString(),
        extractorVersion: "entity_resolver_v1",
      },
    });
    if (mode === "disclosure" && governance.decision !== "auto_pass") {
      return sendError(
        res,
        412,
        "Quality gate failed for disclosure mode",
        "QUALITY_GATE_BLOCKED",
        {
          governance,
        },
      );
    }

    const resolver = new EntityResolver();
    const result = await resolver.resolveDrug(name, auth.tenantId, aliases);

    sendSuccess(res, { ...result, governance });
  } catch (error) {
    console.error("Error resolving drug:", error);
    sendError(res, 500, "Failed to resolve drug", "INTERNAL_ERROR", error);
  }
});

router.post("/entity-resolution/batch-companies", async (req, res) => {
  try {
    const auth = getAuthContext(req);
    const { companies } = req.body;
    const mode: AccuracyMode =
      req.query.mode === "disclosure" ? "disclosure" : "research";

    if (!companies || !Array.isArray(companies)) {
      return sendError(res, 400, "Companies array is required", "BAD_REQUEST");
    }

    const governance = runDomainGovernanceAgent({
      domain: "knowledge_graph",
      mode,
      payload: { companies },
      provenance: {
        sourceType: "entity_resolution",
        sourceRef: "entity_resolution/batch_companies",
        capturedAt: new Date().toISOString(),
        extractorVersion: "entity_resolver_v1",
      },
    });
    if (mode === "disclosure" && governance.decision !== "auto_pass") {
      return sendError(
        res,
        412,
        "Quality gate failed for disclosure mode",
        "QUALITY_GATE_BLOCKED",
        {
          governance,
        },
      );
    }

    const resolver = new EntityResolver();
    const normalizedCompanies = companies.map((item: any) => ({
      name: item?.name,
      aliases: item?.aliases,
      anchors: item?.anchors,
    }));
    const results = await resolver.batchResolveCompanies(
      normalizedCompanies,
      auth.tenantId,
    );

    const resultsObject: Record<string, any> = {};
    results.forEach((value, key) => {
      resultsObject[key] = value;
    });

    sendSuccess(res, { results: resultsObject, governance });
  } catch (error) {
    console.error("Error batch resolving companies:", error);
    sendError(
      res,
      500,
      "Failed to batch resolve companies",
      "INTERNAL_ERROR",
      error,
    );
  }
});

router.post("/entity-resolution/company/governed", async (req, res) => {
  try {
    const auth = getAuthContext(req);
    const { name, aliases, anchors } = req.body;
    const mode: AccuracyMode =
      req.query.mode === "disclosure" ? "disclosure" : "research";

    if (!name) {
      return sendError(res, 400, "Company name is required", "BAD_REQUEST");
    }

    const canonicalDecision = await resolveCanonicalCompanyQuery({
      tenantId: auth.tenantId,
      inputName: name,
      anchors,
    });
    const canonicalName =
      canonicalDecision.canonicalName || String(name).trim();
    const dedupedAliases = Array.from(
      new Set<string>(
        [
          ...(Array.isArray(aliases) ? aliases : []),
          String(name).trim(),
        ].filter(Boolean),
      ),
    );

    const resolver = new EntityResolver();
    const initialResult = await resolver.resolveCompany(
      canonicalName,
      auth.tenantId,
      dedupedAliases,
      anchors,
    );
    let result = initialResult;

    const toolReview: Record<string, any> = {
      provider: "aliyun_company_full",
      configured: isAliyunBizConfigured(),
      executed: false,
      outcome: "not_started",
      canonicalization: canonicalDecision,
    };
    let knowledgeIngestion: Record<string, any> = {
      attempted: false,
      persisted: false,
    };
    let reviewQueue: Record<string, any> = {
      required: false,
      enqueued: false,
      threshold: ENTITY_REVIEW_CONFIDENCE_THRESHOLD,
    };

    let bizProfile = canonicalDecision.prefetchedProfile;
    if (bizProfile) {
      toolReview.executed = true;
    }
    if (!bizProfile && toolReview.configured) {
      toolReview.executed = true;
      bizProfile = await queryAliyunCompanyProfile(canonicalName);
    }

    if (!toolReview.configured) {
      toolReview.outcome = "skipped_missing_config";
      toolReview.error = "Missing ALIYUN_BIZ_API_APPCODE";
    } else if (!bizProfile) {
      toolReview.outcome = "biz_query_failed";
      toolReview.error = "Biz profile is unavailable";
    } else {
      toolReview.profile = bizProfile;
      if (!bizProfile.ok) {
        toolReview.outcome = "biz_query_failed";
        toolReview.error = bizProfile.error ?? "Aliyun API request failed";
      } else {
        knowledgeIngestion = await ingestAliyunProfileToKnowledge({
          tenantId: auth.tenantId,
          queryName: name,
          profile: bizProfile,
          createdBy: "entity_resolution/company_governed",
        });
        knowledgeIngestion.attempted = true;

        const enrichedAnchors = buildAnchorsFromAliyunProfile(bizProfile);
        const mergedAnchors = mergeCompanyAnchors(anchors, enrichedAnchors);
        toolReview.enrichedAnchors = enrichedAnchors;
        toolReview.mergedAnchors = mergedAnchors;

        if (!mergedAnchors) {
          toolReview.outcome = "biz_data_not_actionable";
        } else {
          if (initialResult.governance?.stage === "llm_tool_review") {
            result = await resolver.resolveCompany(
              canonicalName,
              auth.tenantId,
              dedupedAliases,
              mergedAnchors,
            );
            if (
              initialResult.governance?.needsHumanReview &&
              result.governance?.needsHumanReview === false
            ) {
              toolReview.outcome = "promoted_to_auto_or_tool_pass";
            } else {
              toolReview.outcome = "review_completed_no_promotion";
            }
          } else {
            toolReview.outcome = "anchors_enriched_no_triage_rerun";
          }
        }
      }
    }

    let dataQuality: ReturnType<typeof buildCompanyDataQualityMeta> | undefined;
    if (knowledgeIngestion.persisted && knowledgeIngestion.companyId) {
      const companyRecord = await prisma.company.findFirst({
        where: { id: knowledgeIngestion.companyId, tenantId: auth.tenantId },
      });
      if (companyRecord) {
        dataQuality = buildCompanyDataQualityMeta(companyRecord);
      }
    }

    const disclosureQualityBlocked =
      mode === "disclosure" &&
      dataQuality != null &&
      (dataQuality.qualityScore < DISCLOSURE_DATA_QUALITY_THRESHOLD ||
        dataQuality.missingFields.length > 0 ||
        (dataQuality.warnings?.length ?? 0) > 0);

    if (disclosureQualityBlocked) {
      return sendError(
        res,
        412,
        "Disclosure mode requires high-quality company data",
        "QUALITY_GATE_BLOCKED",
        {
          threshold: DISCLOSURE_DATA_QUALITY_THRESHOLD,
          dataQuality,
        },
      );
    }

    const finalConfidence =
      result.governance?.confidence ?? canonicalDecision.confidence ?? 0;
    const queueReasons: string[] = [];
    if (canonicalDecision.ambiguous)
      queueReasons.push("canonical_name_ambiguous");
    if ((result.governance?.needsHumanReview ?? true) === true)
      queueReasons.push("governance_requires_human_review");
    if (finalConfidence < ENTITY_REVIEW_CONFIDENCE_THRESHOLD) {
      queueReasons.push(
        `confidence_below_threshold_${ENTITY_REVIEW_CONFIDENCE_THRESHOLD}`,
      );
    }
    reviewQueue = {
      ...reviewQueue,
      required: queueReasons.length > 0,
      confidence: finalConfidence,
      reasons: queueReasons,
    };
    if (reviewQueue.required) {
      const enqueueResult = await enqueueEntityResolutionManualReview({
        tenantId: auth.tenantId,
        inputName: String(name),
        canonicalName,
        confidence: finalConfidence,
        stage: result.governance?.stage ?? "manual_review",
        reasons: queueReasons,
        result,
        review: {
          toolReview,
          knowledgeIngestion,
          canonicalization: canonicalDecision,
        },
        anchors,
        threshold: ENTITY_REVIEW_CONFIDENCE_THRESHOLD,
      });
      reviewQueue = {
        ...reviewQueue,
        ...enqueueResult,
      };
    }

    return sendSuccess(res, {
      ...result,
      triage: {
        stage: result.governance?.stage ?? "manual_review",
        needsHumanReview: result.governance?.needsHumanReview ?? true,
        confidence: result.governance?.confidence ?? 0,
      },
      review: {
        initialTriage: {
          stage: initialResult.governance?.stage ?? "manual_review",
          needsHumanReview: initialResult.governance?.needsHumanReview ?? true,
          confidence: initialResult.governance?.confidence ?? 0,
        },
        toolReview,
        knowledgeIngestion,
        dataQuality,
      },
      canonicalization: canonicalDecision,
      reviewQueue,
    });
  } catch (error) {
    console.error("Error governed resolving company:", error);
    return sendError(
      res,
      500,
      "Failed to governed resolve company",
      "INTERNAL_ERROR",
      error,
    );
  }
});

router.post("/entity-resolution/batch-drugs", async (req, res) => {
  try {
    const auth = getAuthContext(req);
    const { drugs } = req.body;
    const mode: AccuracyMode =
      req.query.mode === "disclosure" ? "disclosure" : "research";

    if (!drugs || !Array.isArray(drugs)) {
      return sendError(res, 400, "Drugs array is required", "BAD_REQUEST");
    }

    const governance = runDomainGovernanceAgent({
      domain: "knowledge_graph",
      mode,
      payload: { drugs },
      provenance: {
        sourceType: "entity_resolution",
        sourceRef: "entity_resolution/batch_drugs",
        capturedAt: new Date().toISOString(),
        extractorVersion: "entity_resolver_v1",
      },
    });
    if (mode === "disclosure" && governance.decision !== "auto_pass") {
      return sendError(
        res,
        412,
        "Quality gate failed for disclosure mode",
        "QUALITY_GATE_BLOCKED",
        {
          governance,
        },
      );
    }

    const resolver = new EntityResolver();
    const results = await resolver.batchResolveDrugs(drugs, auth.tenantId);

    const resultsObject: Record<string, any> = {};
    results.forEach((value, key) => {
      resultsObject[key] = value;
    });

    sendSuccess(res, { results: resultsObject, governance });
  } catch (error) {
    console.error("Error batch resolving drugs:", error);
    sendError(
      res,
      500,
      "Failed to batch resolve drugs",
      "INTERNAL_ERROR",
      error,
    );
  }
});

router.get("/data-quality/company/:id", async (req, res) => {
  try {
    const auth = getAuthContext(req);
    const companyId = req.params.id;

    const report = await DataQualityAssessor.generateCompanyReport(
      companyId,
      auth.tenantId,
    );

    sendSuccess(res, report);
  } catch (error) {
    console.error("Error generating company quality report:", error);
    sendError(
      res,
      500,
      "Failed to generate company quality report",
      "INTERNAL_ERROR",
      error,
    );
  }
});

router.get("/data-quality/drug/:id", async (req, res) => {
  try {
    const auth = getAuthContext(req);
    const drugId = req.params.id;

    const report = await DataQualityAssessor.generateDrugReport(
      drugId,
      auth.tenantId,
    );

    sendSuccess(res, report);
  } catch (error) {
    console.error("Error generating drug quality report:", error);
    sendError(
      res,
      500,
      "Failed to generate drug quality report",
      "INTERNAL_ERROR",
      error,
    );
  }
});

router.get("/data-quality/batch-companies", async (req, res) => {
  try {
    const auth = getAuthContext(req);

    const reports = await DataQualityAssessor.batchAssessCompanies(
      auth.tenantId,
    );

    sendSuccess(res, { reports });
  } catch (error) {
    console.error("Error batch assessing companies:", error);
    sendError(
      res,
      500,
      "Failed to batch assess companies",
      "INTERNAL_ERROR",
      error,
    );
  }
});

router.get("/data-quality/batch-drugs", async (req, res) => {
  try {
    const auth = getAuthContext(req);

    const reports = await DataQualityAssessor.batchAssessDrugs(auth.tenantId);

    sendSuccess(res, { reports });
  } catch (error) {
    console.error("Error batch assessing drugs:", error);
    sendError(
      res,
      500,
      "Failed to batch assess drugs",
      "INTERNAL_ERROR",
      error,
    );
  }
});

router.get("/data-quality/overview", async (req, res) => {
  try {
    const auth = getAuthContext(req);

    const [companyReports, drugReports] = await Promise.all([
      DataQualityAssessor.batchAssessCompanies(auth.tenantId),
      DataQualityAssessor.batchAssessDrugs(auth.tenantId),
    ]);

    const avgCompanyScore =
      companyReports.length > 0
        ? companyReports.reduce(
            (sum, r) => sum + r.qualityScore.overallScore,
            0,
          ) / companyReports.length
        : 0;

    const avgDrugScore =
      drugReports.length > 0
        ? drugReports.reduce((sum, r) => sum + r.qualityScore.overallScore, 0) /
          drugReports.length
        : 0;

    const lowQualityCompanies = companyReports.filter(
      (r) => r.qualityScore.overallScore < 0.6,
    );
    const lowQualityDrugs = drugReports.filter(
      (r) => r.qualityScore.overallScore < 0.6,
    );

    sendSuccess(res, {
      overview: {
        totalCompanies: companyReports.length,
        totalDrugs: drugReports.length,
        averageCompanyScore: avgCompanyScore,
        averageDrugScore: avgDrugScore,
        lowQualityCompanies: lowQualityCompanies.length,
        lowQualityDrugs: lowQualityDrugs.length,
      },
      lowQualityCompanies,
      lowQualityDrugs,
    });
  } catch (error) {
    console.error("Error generating data quality overview:", error);
    sendError(
      res,
      500,
      "Failed to generate data quality overview",
      "INTERNAL_ERROR",
      error,
    );
  }
});

export default router;
