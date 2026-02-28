import prisma from "../db/prisma";
import {
  ANALYSIS_ENABLE_PENDING_PARAM_CANDIDATES,
  ANALYSIS_MODEL_PROVIDERS,
  ANALYSIS_SOURCE_LIMIT,
} from "../config";
import { getSourceProviders } from "../providers/sourceProviders";
import { getModelProviders } from "../providers/modelProviders";
import type {
  CompanyAnalysisDraft,
  ModelExtraction,
  ModelPromptPreview,
  RetrievalQuery,
  SourceMaterial,
} from "../providers/types";
import { log } from "../observability/logger";
import { buildGapPlanFromDraft } from "./paramGapPlanner";
import { persistSourceMaterials } from "./materialPersistence";
import { buildRetrievalQueries } from "./retrievalQueryPlanner";
import { INDICATION_CATALOG } from "./indications";
import { runIeExtractorShadow } from "../clients/ie-extractor-client";
import { persistIeShadowRun } from "./ie-shadow-metrics";

type SourceRun = {
  provider: string;
  stage: "seed" | "pipeline_indication";
  status: "success" | "failed";
  item_count: number;
  query_count: number;
  error?: string;
};

type ModelRun = {
  provider: string;
  status: "success" | "failed";
  confidence?: number;
  error?: string;
};

type ModelPreviewRun = ModelPromptPreview & {
  status: "success" | "failed" | "preview_only";
  confidence?: number;
  error?: string;
};

const truncateMaterial = (value: string, max = 1000) =>
  value.length <= max ? value : `${value.slice(0, max)}...`;

const safeParseJson = (value: unknown) => {
  if (typeof value !== "string") return value;
  try {
    return JSON.parse(value);
  } catch {
    return value;
  }
};

const dedupeMaterials = (materials: SourceMaterial[], maxItems: number) => {
  const seen = new Set<string>();
  const deduped: SourceMaterial[] = [];
  for (const material of materials) {
    const key = `${material.sourceRef}|${material.title}`;
    if (seen.has(key)) continue;
    seen.add(key);
    deduped.push(material);
    if (deduped.length >= maxItems) break;
  }
  return deduped;
};

const collectMaterials = async (args: {
  companyName: string;
  stage: "seed" | "pipeline_indication";
  queries?: RetrievalQuery[];
}) => {
  const providers = getSourceProviders();
  const settled = await Promise.allSettled(
    providers.map((provider) =>
      provider.collect({
        companyName: args.companyName,
        maxItems: ANALYSIS_SOURCE_LIMIT,
        queries: args.queries,
      }),
    ),
  );

  const sourceRuns: SourceRun[] = [];
  const perProvider: SourceMaterial[][] = [];
  settled.forEach((result, index) => {
    if (result.status === "fulfilled") {
      const providerName = providers[index]?.name ?? "unknown";
      const normalized = result.value.map((m) => ({
        ...m,
        provider: m.provider ?? providerName,
        retrievedAt: m.retrievedAt ?? new Date().toISOString(),
        requestPreview:
          m.requestPreview ??
          JSON.stringify({
            provider: providerName,
            query: m.queryId ?? m.queryIntent ?? "n/a",
            source_ref: m.sourceRef,
          }),
        responsePreview: m.responsePreview ?? truncateMaterial(m.content, 600),
      }));
      sourceRuns.push({
        provider: providerName,
        stage: args.stage,
        status: "success",
        item_count: normalized.length,
        query_count: args.queries?.length ?? 0,
      });
      perProvider.push(normalized);
      return;
    }

    const providerName = providers[index]?.name ?? "unknown";
    const error =
      result.reason instanceof Error
        ? result.reason.message
        : String(result.reason);
    log("warn", "analysis_source_provider_failed", {
      provider: providerName,
      error,
    });
    sourceRuns.push({
      provider: providerName,
      stage: args.stage,
      status: "failed",
      item_count: 0,
      query_count: args.queries?.length ?? 0,
      error,
    });
    perProvider.push([]);
  });

  // Interleave to avoid one provider starving others when we slice to global limit.
  const materials: SourceMaterial[] = [];
  const maxRounds = ANALYSIS_SOURCE_LIMIT * 2;
  for (
    let round = 0;
    round < maxRounds && materials.length < ANALYSIS_SOURCE_LIMIT;
    round++
  ) {
    let progressed = false;
    for (const bucket of perProvider) {
      const next = bucket.shift();
      if (!next) continue;
      materials.push(next);
      progressed = true;
      if (materials.length >= ANALYSIS_SOURCE_LIMIT) break;
    }
    if (!progressed) break;
  }

  // Always persist one synthetic material to keep an auditable task trail.
  materials.push({
    title: `${args.companyName} analysis task context (${args.stage})`,
    sourceRef: "internal://analysis/context",
    sourceType: "other",
    confidence: 1,
    content: `Company selected: ${args.companyName}. Stage: ${args.stage}. Materials collected: ${materials.length}. Queries: ${
      args.queries?.length ?? 0
    }.`,
    queryIntent: "other",
  });

  return {
    materials: dedupeMaterials(materials, ANALYSIS_SOURCE_LIMIT),
    sourceRuns,
  };
};

const extractWithModels = async (args: {
  companyName: string;
  materials: SourceMaterial[];
}) => {
  const providers = getModelProviders(ANALYSIS_MODEL_PROVIDERS);
  const promptPreviews = providers.map((provider) => {
    try {
      return provider.getPromptPreview?.({
        companyName: args.companyName,
        materials: args.materials,
      });
    } catch (error) {
      return {
        provider: provider.name,
        system_prompt: "preview_generation_failed",
        user_prompt: "",
        source_list: [],
        error: error instanceof Error ? error.message : String(error),
      };
    }
  });
  const settled = await Promise.allSettled(
    providers.map((provider) =>
      provider.extract({
        companyName: args.companyName,
        materials: args.materials,
      }),
    ),
  );

  const successful: ModelExtraction[] = [];
  const modelRuns: ModelRun[] = [];
  const modelInputPreviews: ModelPreviewRun[] = [];
  settled.forEach((result, index) => {
    const providerName = providers[index]?.name ?? "unknown";
    const preview = promptPreviews[index];
    if (result.status === "fulfilled") {
      successful.push(result.value);
      modelRuns.push({
        provider: providerName,
        status: "success",
        confidence: result.value.confidence,
      });
      if (preview) {
        modelInputPreviews.push({
          ...preview,
          provider: preview.provider || providerName,
          status: "success",
          confidence: result.value.confidence,
        });
      }
      return;
    }

    const error =
      result.reason instanceof Error
        ? result.reason.message
        : String(result.reason);
    log("warn", "analysis_model_provider_failed", {
      provider: providerName,
      error,
    });
    modelRuns.push({
      provider: providerName,
      status: "failed",
      error,
    });
    if (preview) {
      modelInputPreviews.push({
        ...preview,
        provider: preview.provider || providerName,
        status: "failed",
        error,
      });
    } else {
      modelInputPreviews.push({
        provider: providerName,
        status: "preview_only",
        system_prompt: "preview_not_available",
        user_prompt: "",
        source_list: [],
        error,
      });
    }
  });

  if (successful.length === 0) {
    throw new Error("No model provider returned a valid extraction");
  }

  const extractionScore = (entry: ModelExtraction) => {
    const pipelines = Array.isArray(entry.draft?.pipelines)
      ? entry.draft.pipelines
      : [];
    const pipelineCount = pipelines.length;
    const indicationCount = pipelines.reduce(
      (sum, pipeline) =>
        sum +
        (Array.isArray(pipeline.indications) ? pipeline.indications.length : 0),
      0,
    );
    const nonZeroParamCount = pipelines.reduce((sum, pipeline) => {
      const indications = Array.isArray(pipeline.indications)
        ? pipeline.indications
        : [];
      return (
        sum +
        indications.reduce((inner, indication) => {
          const params = indication?.params ?? {};
          return (
            inner +
            Object.values(params).filter(
              (value) => Number.isFinite(value as number) && Number(value) > 0,
            ).length
          );
        }, 0)
      );
    }, 0);

    const hasFinancialSignal = [
      "cash_equivalents",
      "total_debt",
      "shares_outstanding",
    ].some((key) => {
      const value = Number((entry.draft?.financials as any)?.[key]);
      return Number.isFinite(value) && value > 0;
    });

    const hasPlatformSignal =
      Number.isFinite(Number(entry.draft?.platform?.value)) &&
      Number(entry.draft?.platform?.value) > 0;

    // Prioritize structurally complete outputs before confidence.
    return (
      (pipelineCount > 0 ? 10000 : 0) +
      indicationCount * 200 +
      nonZeroParamCount * 5 +
      (hasFinancialSignal ? 50 : 0) +
      (hasPlatformSignal ? 25 : 0)
    );
  };

  successful.sort((a, b) => {
    const scoreDelta = extractionScore(b) - extractionScore(a);
    if (scoreDelta !== 0) return scoreDelta;
    return b.confidence - a.confidence;
  });
  const primary = successful[0];
  return { primary, all: successful, modelRuns, modelInputPreviews };
};

const phaseRank: Record<string, number> = {
  Preclinical: 1,
  "Phase 1": 2,
  "Phase 2": 3,
  "Phase 3": 4,
  NDA: 5,
  Marketed: 6,
};

const normalizeName = (value: string | undefined | null) =>
  String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");

const isPositiveNumber = (value: unknown) =>
  Number.isFinite(Number(value)) && Number(value) > 0;

const mergeDraftFromExtractions = (
  primary: CompanyAnalysisDraft,
  all: ModelExtraction[],
) => {
  const merged: CompanyAnalysisDraft = JSON.parse(JSON.stringify(primary));
  const pipelineIndex = new Map<string, number>();
  for (let i = 0; i < (merged.pipelines ?? []).length; i += 1) {
    pipelineIndex.set(normalizeName(merged.pipelines[i]?.name), i);
  }

  let addedPipelines = 0;
  let addedIndications = 0;
  let patchedParamCount = 0;

  for (const extraction of all) {
    const draft = extraction.draft;
    if (!draft) continue;

    if (
      !isPositiveNumber(merged.financials.cash_equivalents) &&
      isPositiveNumber(draft.financials.cash_equivalents)
    ) {
      merged.financials.cash_equivalents = Number(
        draft.financials.cash_equivalents,
      );
    }
    if (
      !isPositiveNumber(merged.financials.total_debt) &&
      isPositiveNumber(draft.financials.total_debt)
    ) {
      merged.financials.total_debt = Number(draft.financials.total_debt);
    }
    if (
      !isPositiveNumber(merged.financials.shares_outstanding) &&
      isPositiveNumber(draft.financials.shares_outstanding)
    ) {
      merged.financials.shares_outstanding = Number(
        draft.financials.shares_outstanding,
      );
    }

    if (
      !isPositiveNumber(merged.platform.value) &&
      isPositiveNumber(draft.platform.value)
    ) {
      merged.platform.value = Number(draft.platform.value);
    }
    if (
      !String(merged.platform.description ?? "").trim() &&
      String(draft.platform.description ?? "").trim()
    ) {
      merged.platform.description = draft.platform.description;
    }
    if (
      !String(merged.platform.valuation_method ?? "").trim() &&
      draft.platform.valuation_method
    ) {
      merged.platform.valuation_method = draft.platform.valuation_method;
    }
    if (
      !String(merged.platform.reference_range ?? "").trim() &&
      draft.platform.reference_range
    ) {
      merged.platform.reference_range = draft.platform.reference_range;
    }

    for (const pipeline of draft.pipelines ?? []) {
      if (!pipeline?.name || !(pipeline.indications?.length > 0)) continue;
      const normalizedPipelineName = normalizeName(pipeline.name);
      const existingPipelineIndex = pipelineIndex.get(normalizedPipelineName);
      if (existingPipelineIndex == null) {
        merged.pipelines.push(JSON.parse(JSON.stringify(pipeline)));
        pipelineIndex.set(normalizedPipelineName, merged.pipelines.length - 1);
        addedPipelines += 1;
        addedIndications += pipeline.indications.length;
        continue;
      }

      const targetPipeline = merged.pipelines[existingPipelineIndex];
      const indicationIndex = new Map<string, number>();
      for (let i = 0; i < (targetPipeline.indications ?? []).length; i += 1) {
        indicationIndex.set(
          normalizeName(targetPipeline.indications[i]?.name),
          i,
        );
      }

      for (const indication of pipeline.indications ?? []) {
        const normalizedIndicationName = normalizeName(indication.name);
        const existingIndicationIndex = indicationIndex.get(
          normalizedIndicationName,
        );
        if (existingIndicationIndex == null) {
          targetPipeline.indications.push(
            JSON.parse(JSON.stringify(indication)),
          );
          indicationIndex.set(
            normalizedIndicationName,
            targetPipeline.indications.length - 1,
          );
          addedIndications += 1;
          continue;
        }

        const targetIndication =
          targetPipeline.indications[existingIndicationIndex];
        if (
          (phaseRank[indication.phase] ?? 0) >
            (phaseRank[targetIndication.phase] ?? 0) &&
          targetIndication.phase !== "Marketed"
        ) {
          targetIndication.phase = indication.phase;
        }

        const targetParams = targetIndication.params ?? {};
        const candidateParams = indication.params ?? {};
        for (const [paramKey, candidateValue] of Object.entries(
          candidateParams,
        )) {
          const currentValue = (targetParams as any)[paramKey];
          if (
            !isPositiveNumber(currentValue) &&
            isPositiveNumber(candidateValue)
          ) {
            (targetParams as any)[paramKey] = Number(candidateValue);
            patchedParamCount += 1;
          }
        }
        targetIndication.params = targetParams;

        if (!targetIndication.ai_analysis && indication.ai_analysis) {
          targetIndication.ai_analysis = indication.ai_analysis;
        }
      }
    }
  }

  return {
    draft: merged,
    stats: {
      added_pipelines: addedPipelines,
      added_indications: addedIndications,
      patched_param_count: patchedParamCount,
    },
  };
};

const summarizeDraftCoverage = (draft: CompanyAnalysisDraft) => {
  const paramKeys = [
    "target_patients",
    "price_per_patient",
    "peak_market_share",
    "pos_p1",
    "pos_p2",
    "pos_p3",
    "pos_nda",
    "cost_p1",
    "cost_p2",
    "cost_p3",
    "cost_nda",
  ] as const;

  let total = 0;
  let filled = 0;
  const missing: Array<{
    pipeline: string;
    indication: string;
    param_key: string;
  }> = [];

  for (const pipeline of draft.pipelines ?? []) {
    for (const indication of pipeline.indications ?? []) {
      const params = indication.params ?? {};
      for (const key of paramKeys) {
        total += 1;
        const value = Number((params as any)[key]);
        if (Number.isFinite(value) && value > 0) {
          filled += 1;
          continue;
        }
        missing.push({
          pipeline: pipeline.name,
          indication: indication.name,
          param_key: key,
        });
      }
    }
  }

  return {
    total_param_slots: total,
    filled_param_slots: filled,
    missing_param_slots: total - filled,
    missing_examples: missing.slice(0, 100),
  };
};

const PARAM_KEYS_FOR_REVIEW = [
  "target_patients",
  "price_per_patient",
  "peak_market_share",
  "pos_p1",
  "pos_p2",
  "pos_p3",
  "pos_nda",
  "cost_p1",
  "cost_p2",
  "cost_p3",
  "cost_nda",
] as const;

type ReviewParamKey = (typeof PARAM_KEYS_FOR_REVIEW)[number];

const inferIndicationKey = (indicationName: string) => {
  const normalized = normalizeName(indicationName);
  const exact = INDICATION_CATALOG.find(
    (item) => normalizeName(item.name) === normalized,
  );
  if (exact) return exact.id;
  return INDICATION_CATALOG.find((item) =>
    normalized.includes(normalizeName(item.name)),
  )?.id;
};

const unitForParam = (paramKey: string) => {
  if (paramKey.startsWith("pos_")) return "prob";
  if (paramKey.startsWith("cost_")) return "USD_m";
  if (paramKey === "peak_market_share") return "percent";
  if (paramKey === "price_per_patient") return "USD_per_year";
  return "count";
};

const providerWeight: Record<string, number> = {
  qwen: 1.15,
  "302_wisediag": 1.1,
  "302_baichuan_med": 1.0,
  openai: 1.0,
  rule_based: 0.55,
};

type ArbitrationCandidate = {
  provider: string;
  confidence: number;
  value: number;
};

type ArbitrationEntry = {
  pipeline: string;
  indication: string;
  paramKey: ReviewParamKey;
  chosen: ArbitrationCandidate;
  candidates: ArbitrationCandidate[];
  spreadRatio: number;
  conflictLevel: "none" | "low" | "medium" | "high";
};

const pickPipeline = (
  draft: CompanyAnalysisDraft,
  primaryName: string,
  index: number,
) => {
  const byName = (draft.pipelines ?? []).find(
    (item) => normalizeName(item.name) === normalizeName(primaryName),
  );
  if (byName) return byName;
  return draft.pipelines?.[index];
};

const pickIndication = (
  pipeline: CompanyAnalysisDraft["pipelines"][number] | undefined,
  primaryName: string,
  index: number,
) => {
  const byName = (pipeline?.indications ?? []).find(
    (item) => normalizeName(item.name) === normalizeName(primaryName),
  );
  if (byName) return byName;
  return pipeline?.indications?.[index];
};

const arbitrateParamCandidates = (args: {
  primaryDraft: CompanyAnalysisDraft;
  modelExtractions: ModelExtraction[];
}) => {
  const entries: ArbitrationEntry[] = [];

  const pipelines = args.primaryDraft.pipelines ?? [];
  for (
    let pipelineIndex = 0;
    pipelineIndex < pipelines.length;
    pipelineIndex += 1
  ) {
    const pipeline = pipelines[pipelineIndex];
    const indications = pipeline.indications ?? [];
    for (
      let indicationIndex = 0;
      indicationIndex < indications.length;
      indicationIndex += 1
    ) {
      const indication = indications[indicationIndex];
      for (const paramKey of PARAM_KEYS_FOR_REVIEW) {
        const candidates: ArbitrationCandidate[] = [];

        for (const extraction of args.modelExtractions) {
          const matchedPipeline = pickPipeline(
            extraction.draft,
            pipeline.name,
            pipelineIndex,
          );
          const matchedIndication = pickIndication(
            matchedPipeline,
            indication.name,
            indicationIndex,
          );
          const value = Number((matchedIndication?.params as any)?.[paramKey]);
          if (!Number.isFinite(value) || value <= 0) continue;
          candidates.push({
            provider: extraction.provider,
            confidence: extraction.confidence,
            value,
          });
        }

        if (candidates.length === 0) continue;

        const values = candidates
          .map((item) => item.value)
          .sort((a, b) => a - b);
        const min = values[0] ?? 0;
        const max = values[values.length - 1] ?? 0;
        const median = values[Math.floor(values.length / 2)] ?? 0;
        const spreadRatio = median > 0 ? (max - min) / median : 0;

        let conflictLevel: ArbitrationEntry["conflictLevel"] = "none";
        if (candidates.length >= 2) {
          if (spreadRatio >= 1) conflictLevel = "high";
          else if (spreadRatio >= 0.45) conflictLevel = "medium";
          else if (spreadRatio >= 0.2) conflictLevel = "low";
        }

        const chosen = candidates
          .map((item) => {
            const weight = providerWeight[item.provider] ?? 0.9;
            const distancePenalty =
              median > 0 ? Math.abs(item.value - median) / median : 0;
            const score =
              weight *
              Math.max(0.1, item.confidence) *
              (1 / (1 + distancePenalty));
            return { item, score };
          })
          .sort((a, b) => b.score - a.score)[0]?.item;

        if (!chosen) continue;

        entries.push({
          pipeline: pipeline.name,
          indication: indication.name,
          paramKey,
          chosen,
          candidates: candidates.sort((a, b) => b.confidence - a.confidence),
          spreadRatio,
          conflictLevel,
        });
      }
    }
  }

  return {
    entries,
    conflict_count: entries.filter(
      (entry) =>
        entry.conflictLevel === "medium" || entry.conflictLevel === "high",
    ).length,
    high_conflict_count: entries.filter(
      (entry) => entry.conflictLevel === "high",
    ).length,
  };
};

const createPendingParamCandidates = async (args: {
  tenantId: string;
  taskId: string;
  region: "GLOBAL" | "US" | "CN";
  primaryDraft: CompanyAnalysisDraft;
  modelExtractions: ModelExtraction[];
  evidenceDocumentId?: string;
}) => {
  if (!ANALYSIS_ENABLE_PENDING_PARAM_CANDIDATES) {
    return {
      created: 0,
      created_items: [] as Array<{
        id: string;
        pipeline: string;
        indication: string;
        paramKey: ReviewParamKey;
        value: number;
        confidence: number;
        conflictLevel: "none" | "low" | "medium" | "high";
      }>,
      arbitration: { entries: [], conflict_count: 0, high_conflict_count: 0 },
    };
  }

  const arbitration = arbitrateParamCandidates({
    primaryDraft: args.primaryDraft,
    modelExtractions: args.modelExtractions,
  });

  const effectiveDate = new Date();
  const version = `auto-${args.taskId.slice(0, 8)}`;
  let created = 0;
  const createdItems: Array<{
    id: string;
    pipeline: string;
    indication: string;
    paramKey: ReviewParamKey;
    value: number;
    confidence: number;
    conflictLevel: "none" | "low" | "medium" | "high";
  }> = [];

  for (const entry of arbitration.entries) {
    const indicationKey = inferIndicationKey(entry.indication) ?? undefined;
    const baseConfidence = Math.max(0.1, Math.min(1, entry.chosen.confidence));
    const confidencePenalty =
      entry.conflictLevel === "high"
        ? 0.6
        : entry.conflictLevel === "medium"
          ? 0.75
          : 0.9;
    const finalConfidence = Math.max(
      0.1,
      Math.min(1, baseConfidence * confidencePenalty),
    );

    const notePayload = {
      arbitration: "weighted_median",
      conflict_level: entry.conflictLevel,
      spread_ratio: Number(entry.spreadRatio.toFixed(4)),
      chosen_provider: entry.chosen.provider,
      candidate_values: entry.candidates.map((item) => ({
        provider: item.provider,
        value: item.value,
        confidence: Number(item.confidence.toFixed(4)),
      })),
    };
    const createdParam = await prisma.referenceParam.create({
      data: {
        tenantId: args.tenantId,
        scopeLevel: "domain",
        region: args.region,
        indicationKey,
        indicationName: entry.indication,
        relationType: "pipeline",
        pipelineName: entry.pipeline,
        paramKey: entry.paramKey as any,
        valueNumber: entry.chosen.value,
        unit: unitForParam(entry.paramKey),
        version,
        effectiveDate,
        sourceType: "ai",
        sourceRef: `analysis_task:${args.taskId}`,
        logicType: "model_arbitration",
        logicSummary: "跨模型候选值仲裁：加权中位数并按冲突等级惩罚置信度",
        formulaExpression:
          "value = weighted_median(candidate_values, weights=confidence); confidence = clamp(chosen_confidence * conflict_penalty, 0.1, 1.0)",
        formulaInputs: {
          chosen_provider: entry.chosen.provider,
          spread_ratio: Number(entry.spreadRatio.toFixed(4)),
          conflict_level: entry.conflictLevel,
          conflict_penalty: confidencePenalty,
          candidates: entry.candidates.map((item) => ({
            provider: item.provider,
            value: item.value,
            confidence: Number(item.confidence.toFixed(4)),
          })),
        },
        confidence: finalConfidence,
        notes: JSON.stringify(notePayload).slice(0, 950),
        evidenceDocumentId: args.evidenceDocumentId,
        status: "pending",
        createdBy: `analysis:${args.taskId}`,
      },
    });
    created += 1;
    createdItems.push({
      id: createdParam.id,
      pipeline: entry.pipeline,
      indication: entry.indication,
      paramKey: entry.paramKey,
      value: entry.chosen.value,
      confidence: finalConfidence,
      conflictLevel: entry.conflictLevel,
    });
  }

  return {
    created,
    created_items: createdItems,
    arbitration,
  };
};

const buildDataLineage = (args: {
  taskId: string;
  companyName: string;
  retrievalQueries: RetrievalQuery[];
  materials: SourceMaterial[];
  persistedDocs: Array<{
    id: string;
    title: string;
    sourceRef: string;
    provider?: string;
    sourceType: string;
  }>;
  modelExtractions: ModelExtraction[];
  selectedProvider: string;
  arbitration: {
    entries: Array<{
      pipeline: string;
      indication: string;
      paramKey: string;
      conflictLevel: string;
      spreadRatio: number;
      chosen: { provider: string; value: number; confidence: number };
      candidates: Array<{
        provider: string;
        value: number;
        confidence: number;
      }>;
    }>;
    conflict_count: number;
    high_conflict_count: number;
  };
  pendingParams: Array<{
    id: string;
    pipeline: string;
    indication: string;
    paramKey: string;
    value: number;
    confidence: number;
    conflictLevel: string;
  }>;
}) => {
  const docBySourceRef = new Map<
    string,
    { id: string; title: string; sourceType: string }
  >();
  for (const doc of args.persistedDocs) {
    if (!doc.sourceRef) continue;
    docBySourceRef.set(doc.sourceRef, {
      id: doc.id,
      title: doc.title,
      sourceType: doc.sourceType,
    });
  }

  const retrievalEvents = args.retrievalQueries.map((query) => ({
    query_id: query.id,
    intent: query.intent,
    query: query.query,
    pipeline: query.pipelineName,
    indication: query.indicationName,
  }));

  const evidenceEvents = args.materials.slice(0, 300).map((material, index) => {
    const linkedDoc = docBySourceRef.get(material.sourceRef);
    return {
      material_id: `mat-${index + 1}`,
      provider: material.provider,
      source_ref: material.sourceRef,
      source_type: material.sourceType,
      confidence: material.confidence,
      query_id: material.queryId,
      query_intent: material.queryIntent,
      pipeline: material.pipelineName,
      indication: material.indicationName,
      request_preview: material.requestPreview,
      response_preview: material.responsePreview,
      retrieved_at: material.retrievedAt,
      evidence_document_id: linkedDoc?.id,
      evidence_document_title: linkedDoc?.title,
    };
  });

  const modelEvents = args.modelExtractions.map((entry) => ({
    provider: entry.provider,
    confidence: entry.confidence,
    selected: entry.provider === args.selectedProvider,
    parse_status: entry.parseStatus ?? "parsed",
    request_preview: entry.requestPreview,
    raw_output_preview: entry.rawOutput
      ? truncateMaterial(entry.rawOutput, 1200)
      : undefined,
    repaired_output_preview: entry.repairedOutput
      ? truncateMaterial(entry.repairedOutput, 1200)
      : undefined,
    reasoning: truncateMaterial(entry.reasoning, 600),
  }));

  const snapshotItems: Array<{
    snapshot_id: string;
    kind: "source" | "model";
    provider?: string;
    query_id?: string;
    pipeline?: string;
    indication?: string;
    created_at: string;
    request_json: unknown;
    response_json: unknown;
  }> = [];

  let sourceSnapshotIndex = 1;
  for (const material of args.materials) {
    if (material.requestSnapshot == null && material.responseSnapshot == null)
      continue;
    snapshotItems.push({
      snapshot_id: `src-${String(sourceSnapshotIndex).padStart(4, "0")}`,
      kind: "source",
      provider: material.provider,
      query_id: material.queryId,
      pipeline: material.pipelineName,
      indication: material.indicationName,
      created_at: material.retrievedAt ?? new Date().toISOString(),
      request_json:
        material.requestSnapshot ?? safeParseJson(material.requestPreview),
      response_json:
        material.responseSnapshot ?? safeParseJson(material.responsePreview),
    });
    sourceSnapshotIndex += 1;
  }

  let modelSnapshotIndex = 1;
  for (const entry of args.modelExtractions) {
    snapshotItems.push({
      snapshot_id: `mdl-${String(modelSnapshotIndex).padStart(4, "0")}`,
      kind: "model",
      provider: entry.provider,
      created_at: new Date().toISOString(),
      request_json:
        entry.requestSnapshot ?? safeParseJson(entry.requestPreview),
      response_json: entry.responseSnapshot ?? {
        raw_output: entry.rawOutput,
        repaired_output: entry.repairedOutput,
        parse_status: entry.parseStatus,
      },
    });
    modelSnapshotIndex += 1;
  }

  const snapshotManifest = snapshotItems.map((item) => ({
    snapshot_id: item.snapshot_id,
    kind: item.kind,
    provider: item.provider,
    query_id: item.query_id,
    pipeline: item.pipeline,
    indication: item.indication,
    created_at: item.created_at,
  }));

  return {
    version: "v1",
    task_id: args.taskId,
    company_name: args.companyName,
    generated_at: new Date().toISOString(),
    retrieval: {
      query_count: retrievalEvents.length,
      queries: retrievalEvents,
    },
    evidence: {
      source_material_count: args.materials.length,
      persisted_document_count: args.persistedDocs.length,
      materials: evidenceEvents,
    },
    extraction: {
      model_count: modelEvents.length,
      selected_provider: args.selectedProvider,
      runs: modelEvents,
    },
    snapshots: {
      count: snapshotItems.length,
      manifest: snapshotManifest,
      items: snapshotItems,
    },
    arbitration: {
      conflict_count: args.arbitration.conflict_count,
      high_conflict_count: args.arbitration.high_conflict_count,
      entries: args.arbitration.entries.slice(0, 120),
    },
    review_queue: {
      pending_param_count: args.pendingParams.length,
      pending_params: args.pendingParams,
    },
  };
};

export const runCompanyAnalysis = async (args: {
  taskId: string;
  tenantId: string;
  companyName: string;
  region: "GLOBAL" | "US" | "CN";
  onProgress?: (progress: number, step: string) => Promise<void>;
}) => {
  await args.onProgress?.(15, "collecting_seed_sources");
  const seedCollected = await collectMaterials({
    companyName: args.companyName,
    stage: "seed",
  });

  await args.onProgress?.(32, "extracting_seed_models");
  const seedExtraction = await extractWithModels({
    companyName: args.companyName,
    materials: seedCollected.materials,
  });

  await args.onProgress?.(48, "planning_pipeline_queries");
  const retrievalQueries = buildRetrievalQueries({
    companyName: args.companyName,
    region: args.region,
    draft: seedExtraction.primary.draft,
  });

  await args.onProgress?.(58, "collecting_pipeline_indication_sources");
  const targetedCollected = await collectMaterials({
    companyName: args.companyName,
    stage: "pipeline_indication",
    queries: retrievalQueries,
  });

  const materials = dedupeMaterials(
    [...seedCollected.materials, ...targetedCollected.materials],
    ANALYSIS_SOURCE_LIMIT * 2,
  );
  const ieShadowPromise = runIeExtractorShadow({
    taskId: args.taskId,
    tenantId: args.tenantId,
    mode: "research",
    materials,
  });

  await args.onProgress?.(70, "persisting_sources");
  const persisted = await persistSourceMaterials({
    tenantId: args.tenantId,
    taskId: args.taskId,
    taskKind: "analysis",
    materials,
  });

  await args.onProgress?.(80, "extracting_with_models");
  const extraction = await extractWithModels({
    companyName: args.companyName,
    materials,
  });
  const mergeResult = mergeDraftFromExtractions(
    extraction.primary.draft,
    extraction.all,
  );
  const mergedDraft = mergeResult.draft;
  const coverage = summarizeDraftCoverage(mergedDraft);

  await args.onProgress?.(72, "planning_gap_queries");
  const gapPlan = await buildGapPlanFromDraft({
    tenantId: args.tenantId,
    region: args.region,
    draft: mergedDraft,
  });

  await args.onProgress?.(86, "creating_param_candidates");
  const candidateResult = await createPendingParamCandidates({
    tenantId: args.tenantId,
    taskId: args.taskId,
    region: args.region,
    primaryDraft: mergedDraft,
    modelExtractions: extraction.all,
    evidenceDocumentId: persisted[0]?.id,
  });
  const dataLineage = buildDataLineage({
    taskId: args.taskId,
    companyName: args.companyName,
    retrievalQueries,
    materials,
    persistedDocs: persisted,
    modelExtractions: extraction.all,
    selectedProvider: extraction.primary.provider,
    arbitration: candidateResult.arbitration,
    pendingParams: candidateResult.created_items,
  });
  const ieShadow = await ieShadowPromise;
  await persistIeShadowRun({
    tenantId: args.tenantId,
    taskId: args.taskId,
    companyName: args.companyName,
    summary: ieShadow,
  });

  await args.onProgress?.(95, "finalizing");
  return {
    ...mergedDraft,
    metadata: {
      task_id: args.taskId,
      source_count: materials.length,
      persisted_document_count: persisted.length,
      persisted_documents: persisted.slice(0, 20),
      model_provider: extraction.primary.provider,
      model_confidence: extraction.primary.confidence,
      model_reasoning: extraction.primary.reasoning,
      merge_stats: mergeResult.stats,
      model_outputs: extraction.all.map((entry) => ({
        provider: entry.provider,
        confidence: entry.confidence,
        reasoning: entry.reasoning,
        pipeline_count: entry.draft?.pipelines?.length ?? 0,
        indication_count: (entry.draft?.pipelines ?? []).reduce(
          (sum, p) => sum + (p.indications?.length ?? 0),
          0,
        ),
      })),
      analysis_report: {
        retrieval_query_count: retrievalQueries.length,
        retrieval_queries: retrievalQueries.slice(0, 100),
        source_runs: [
          ...seedCollected.sourceRuns,
          ...targetedCollected.sourceRuns,
        ],
        seed_model_runs: seedExtraction.modelRuns,
        seed_model_input_preview: seedExtraction.modelInputPreviews,
        model_runs: extraction.modelRuns,
        model_input_preview: extraction.modelInputPreviews,
        coverage,
        arbitration: {
          candidate_count: candidateResult.arbitration.entries.length,
          conflict_count: candidateResult.arbitration.conflict_count,
          high_conflict_count: candidateResult.arbitration.high_conflict_count,
          samples: candidateResult.arbitration.entries.slice(0, 40),
        },
        ie_shadow: ieShadow,
      },
      candidate_param_count: candidateResult.created,
      gap_plan: {
        region_assumed: args.region,
        prompt_library_version: gapPlan.prompt_library_version,
        gap_count: gapPlan.gap_count,
        gaps: gapPlan.gaps.slice(0, 50),
      },
      data_lineage: dataLineage,
    },
  };
};
