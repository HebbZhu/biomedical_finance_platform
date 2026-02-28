import prisma from "../db/prisma";
import type { ReferenceParamKey, ReferenceRegion } from "../../shared/schema";
import { INDICATION_CATALOG } from "./indications";
import {
  PROMPT_LIBRARY_VERSION,
  getParamPromptSpec,
} from "./paramPromptLibrary";
import type { CompanyAnalysisDraft } from "../providers/types";

export type GapPlanItem = {
  region: ReferenceRegion;
  scopeLevel: "baseline" | "domain";
  indicationKey?: string;
  indicationName?: string;
  paramKey: ReferenceParamKey;
  suggestedQueries: string[];
  promptLibraryVersion: string;
};

const inferIndicationKey = (name: string): string | null => {
  const found = INDICATION_CATALOG.find(
    (item) => item.name.toLowerCase() === name.toLowerCase(),
  );
  return found?.id ?? null;
};

const hasApprovedParam = async (args: {
  tenantId: string;
  paramKey: ReferenceParamKey;
  region: ReferenceRegion;
  scopeLevel: "baseline" | "domain";
  indicationKey?: string;
}) => {
  const regions = [args.region, "GLOBAL" as const].filter(
    (region, idx, arr) => arr.indexOf(region) === idx,
  );

  for (const region of regions) {
    const found = await prisma.referenceParam.findFirst({
      where: {
        tenantId: args.tenantId,
        paramKey: args.paramKey,
        scopeLevel: args.scopeLevel,
        region,
        indicationKey: args.indicationKey ?? undefined,
        status: "approved",
        effectiveDate: { lte: new Date() },
      },
      select: { id: true },
    });
    if (found) return true;
  }

  return false;
};

const requiredKeysForIndication = (phase: string): ReferenceParamKey[] => {
  const base: ReferenceParamKey[] = [
    "target_patients",
    "price_per_patient",
    "peak_market_share",
  ];
  if (phase === "Marketed") return base;
  return [
    ...base,
    "pos_p1",
    "pos_p2",
    "pos_p3",
    "pos_nda",
    "cost_p1",
    "cost_p2",
    "cost_p3",
    "cost_nda",
    "duration_p1",
    "duration_p2",
    "duration_p3",
    "duration_nda",
  ];
};

export const buildGapPlanFromDraft = async (args: {
  tenantId: string;
  region: ReferenceRegion;
  draft: CompanyAnalysisDraft;
}) => {
  const plan: GapPlanItem[] = [];

  // Baseline financial assumptions (not indication-specific).
  for (const paramKey of ["discount_rate", "tax_rate", "opex_rate"] as const) {
    const exists = await hasApprovedParam({
      tenantId: args.tenantId,
      paramKey,
      region: args.region,
      scopeLevel: "baseline",
    });
    if (exists) continue;

    const spec = getParamPromptSpec(paramKey);
    plan.push({
      region: args.region,
      scopeLevel: "baseline",
      paramKey,
      suggestedQueries: spec.buildSearchQueries({ region: args.region }),
      promptLibraryVersion: PROMPT_LIBRARY_VERSION,
    });
  }

  for (const pipeline of args.draft.pipelines ?? []) {
    for (const indication of pipeline.indications ?? []) {
      const indicationKey = inferIndicationKey(indication.name) ?? undefined;
      const required = requiredKeysForIndication(indication.phase);

      for (const paramKey of required) {
        const spec = getParamPromptSpec(paramKey);
        const exists = await hasApprovedParam({
          tenantId: args.tenantId,
          paramKey,
          region: args.region,
          scopeLevel: spec.scopeHint,
          indicationKey:
            spec.scopeHint === "domain" ? indicationKey : undefined,
        });
        if (exists) continue;

        plan.push({
          region: args.region,
          scopeLevel: spec.scopeHint,
          indicationKey,
          indicationName: indication.name,
          paramKey,
          suggestedQueries: spec.buildSearchQueries({
            companyName: args.draft.company_name,
            indicationName: indication.name,
            region: args.region,
          }),
          promptLibraryVersion: PROMPT_LIBRARY_VERSION,
        });
      }
    }
  }

  return {
    prompt_library_version: PROMPT_LIBRARY_VERSION,
    gap_count: plan.length,
    gaps: plan,
  };
};
