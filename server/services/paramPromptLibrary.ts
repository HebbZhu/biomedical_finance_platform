import type { ReferenceParamKey, ReferenceRegion } from "../../shared/schema";

export const PROMPT_LIBRARY_VERSION = "v1";

export type PromptContext = {
  companyName?: string;
  indicationName?: string;
  region: ReferenceRegion;
};

export type ParamPromptSpec = {
  paramKey: ReferenceParamKey;
  displayName: string;
  expectedUnit: string;
  scopeHint: "baseline" | "domain";
  buildSearchQueries: (ctx: PromptContext) => string[];
  buildExtractionPrompt: (ctx: PromptContext) => string;
};

const regionHint = (region: ReferenceRegion) => {
  if (region === "US") return "United States";
  if (region === "CN") return "China";
  return "Global";
};

const baseExtractionPrompt = (args: {
  paramKey: ReferenceParamKey;
  expectedUnit: string;
  definition: string;
  ctx: PromptContext;
}) => {
  const company = args.ctx.companyName
    ? `Company: ${args.ctx.companyName}. `
    : "";
  const indication = args.ctx.indicationName
    ? `Indication: ${args.ctx.indicationName}. `
    : "";

  return [
    "You extract a single numeric parameter from provided sources.",
    "Return strict JSON only, no markdown.",
    company + indication + `Region: ${regionHint(args.ctx.region)}.`,
    `Parameter: ${args.paramKey} (${args.definition}).`,
    `Expected unit: ${args.expectedUnit}. If you must convert, explain conversion in reasoning.`,
    'Output JSON schema: {"valueNumber":number,"unit":string,"confidence":number,"evidence":{"sourceRef":string,"title":string,"quote":string},"reasoning":string}.',
    "Rules: only use provided sources; if unknown set valueNumber=0 and confidence<=0.3; quote <= 30 words.",
  ].join("\n");
};

const commercialMarketQueries = (args: {
  ctx: PromptContext;
  intent: "epidemiology" | "pricing" | "market_share";
}) => {
  const region = regionHint(args.ctx.region);
  const indication = args.ctx.indicationName ?? "the indication";
  const common = [
    `${indication} ${region}`,
    `${indication} epidemiology ${region}`,
    `${indication} treated population ${region}`,
    `${indication} prevalence incidence ${region}`,
    `${indication} standard of care ${region}`,
  ];

  if (args.intent === "epidemiology") return common;

  if (args.intent === "pricing") {
    return [
      ...common,
      `${indication} annual treatment cost ${region}`,
      `${indication} drug price per patient per year ${region}`,
      `${indication} WAC list price annual cost ${region}`,
      `${indication} net price reimbursement ${region}`,
    ];
  }

  return [
    ...common,
    `${indication} market share peak share forecast ${region}`,
    `${indication} market size and competitive landscape ${region}`,
    `${indication} top drugs market share ${region}`,
  ];
};

export const PARAM_PROMPT_SPECS: Record<ReferenceParamKey, ParamPromptSpec> = {
  target_patients: {
    paramKey: "target_patients",
    displayName: "Eligible treated patients",
    expectedUnit: "count",
    scopeHint: "domain",
    buildSearchQueries: (ctx) =>
      commercialMarketQueries({ ctx, intent: "epidemiology" }),
    buildExtractionPrompt: (ctx) =>
      baseExtractionPrompt({
        paramKey: "target_patients",
        expectedUnit: "count",
        definition:
          "Eligible treated patient population per year (not total prevalence unless explicitly used as treated pool).",
        ctx,
      }),
  },
  price_per_patient: {
    paramKey: "price_per_patient",
    displayName: "Annual price per patient",
    expectedUnit: "USD_per_year",
    scopeHint: "domain",
    buildSearchQueries: (ctx) =>
      commercialMarketQueries({ ctx, intent: "pricing" }),
    buildExtractionPrompt: (ctx) =>
      baseExtractionPrompt({
        paramKey: "price_per_patient",
        expectedUnit: "USD_per_year",
        definition:
          "Annual average net price per patient (or best proxy: list price annualized).",
        ctx,
      }),
  },
  peak_market_share: {
    paramKey: "peak_market_share",
    displayName: "Peak market share",
    expectedUnit: "percent",
    scopeHint: "domain",
    buildSearchQueries: (ctx) =>
      commercialMarketQueries({ ctx, intent: "market_share" }),
    buildExtractionPrompt: (ctx) =>
      baseExtractionPrompt({
        paramKey: "peak_market_share",
        expectedUnit: "percent",
        definition:
          "Peak market share (%) for the asset or class within the addressable treated market.",
        ctx,
      }),
  },
  discount_rate: {
    paramKey: "discount_rate",
    displayName: "Discount rate",
    expectedUnit: "prob",
    scopeHint: "baseline",
    buildSearchQueries: (ctx) => [
      `biotech valuation discount rate ${regionHint(ctx.region)}`,
      `risk-adjusted NPV discount rate biotech ${regionHint(ctx.region)}`,
      `cost of capital biotech small cap ${regionHint(ctx.region)}`,
    ],
    buildExtractionPrompt: (ctx) =>
      baseExtractionPrompt({
        paramKey: "discount_rate",
        expectedUnit: "prob",
        definition: "Discount rate used for DCF/rNPV (0-1).",
        ctx,
      }),
  },
  tax_rate: {
    paramKey: "tax_rate",
    displayName: "Tax rate",
    expectedUnit: "prob",
    scopeHint: "baseline",
    buildSearchQueries: (ctx) => [
      `effective corporate tax rate ${regionHint(ctx.region)} pharma`,
      `corporate tax rate ${regionHint(ctx.region)}`,
    ],
    buildExtractionPrompt: (ctx) =>
      baseExtractionPrompt({
        paramKey: "tax_rate",
        expectedUnit: "prob",
        definition: "Effective tax rate assumption for operating profit (0-1).",
        ctx,
      }),
  },
  opex_rate: {
    paramKey: "opex_rate",
    displayName: "Operating expense rate",
    expectedUnit: "prob",
    scopeHint: "baseline",
    buildSearchQueries: (ctx) => [
      `pharma SG&A as percent of revenue ${regionHint(ctx.region)}`,
      `biotech opex rate as percent of sales ${regionHint(ctx.region)}`,
    ],
    buildExtractionPrompt: (ctx) =>
      baseExtractionPrompt({
        paramKey: "opex_rate",
        expectedUnit: "prob",
        definition: "Operating expense rate as a fraction of revenue (0-1).",
        ctx,
      }),
  },
  pos_p1: {
    paramKey: "pos_p1",
    displayName: "PoS Phase 1 -> Phase 2",
    expectedUnit: "prob",
    scopeHint: "domain",
    buildSearchQueries: () => [
      "biopharma phase transition probability phase 1 to 2",
    ],
    buildExtractionPrompt: (ctx) =>
      baseExtractionPrompt({
        paramKey: "pos_p1",
        expectedUnit: "prob",
        definition: "Probability of success from Phase 1 to Phase 2 (0-1).",
        ctx,
      }),
  },
  pos_p2: {
    paramKey: "pos_p2",
    displayName: "PoS Phase 2 -> Phase 3",
    expectedUnit: "prob",
    scopeHint: "domain",
    buildSearchQueries: () => [
      "biopharma phase transition probability phase 2 to 3",
    ],
    buildExtractionPrompt: (ctx) =>
      baseExtractionPrompt({
        paramKey: "pos_p2",
        expectedUnit: "prob",
        definition: "Probability of success from Phase 2 to Phase 3 (0-1).",
        ctx,
      }),
  },
  pos_p3: {
    paramKey: "pos_p3",
    displayName: "PoS Phase 3 -> NDA",
    expectedUnit: "prob",
    scopeHint: "domain",
    buildSearchQueries: () => [
      "biopharma phase transition probability phase 3 to NDA",
    ],
    buildExtractionPrompt: (ctx) =>
      baseExtractionPrompt({
        paramKey: "pos_p3",
        expectedUnit: "prob",
        definition: "Probability of success from Phase 3 to NDA filing (0-1).",
        ctx,
      }),
  },
  pos_nda: {
    paramKey: "pos_nda",
    displayName: "PoS NDA -> approval",
    expectedUnit: "prob",
    scopeHint: "domain",
    buildSearchQueries: () => ["FDA approval probability after NDA submission"],
    buildExtractionPrompt: (ctx) =>
      baseExtractionPrompt({
        paramKey: "pos_nda",
        expectedUnit: "prob",
        definition: "Probability of approval after NDA submission (0-1).",
        ctx,
      }),
  },
  duration_p1: {
    paramKey: "duration_p1",
    displayName: "Phase 1 duration",
    expectedUnit: "months",
    scopeHint: "domain",
    buildSearchQueries: () => ["typical Phase 1 duration months biopharma"],
    buildExtractionPrompt: (ctx) =>
      baseExtractionPrompt({
        paramKey: "duration_p1",
        expectedUnit: "months",
        definition: "Typical Phase 1 duration in months.",
        ctx,
      }),
  },
  duration_p2: {
    paramKey: "duration_p2",
    displayName: "Phase 2 duration",
    expectedUnit: "months",
    scopeHint: "domain",
    buildSearchQueries: () => ["typical Phase 2 duration months biopharma"],
    buildExtractionPrompt: (ctx) =>
      baseExtractionPrompt({
        paramKey: "duration_p2",
        expectedUnit: "months",
        definition: "Typical Phase 2 duration in months.",
        ctx,
      }),
  },
  duration_p3: {
    paramKey: "duration_p3",
    displayName: "Phase 3 duration",
    expectedUnit: "months",
    scopeHint: "domain",
    buildSearchQueries: () => ["typical Phase 3 duration months biopharma"],
    buildExtractionPrompt: (ctx) =>
      baseExtractionPrompt({
        paramKey: "duration_p3",
        expectedUnit: "months",
        definition: "Typical Phase 3 duration in months.",
        ctx,
      }),
  },
  duration_nda: {
    paramKey: "duration_nda",
    displayName: "NDA review duration",
    expectedUnit: "months",
    scopeHint: "domain",
    buildSearchQueries: () => ["typical FDA NDA review duration months"],
    buildExtractionPrompt: (ctx) =>
      baseExtractionPrompt({
        paramKey: "duration_nda",
        expectedUnit: "months",
        definition: "Typical NDA review duration in months.",
        ctx,
      }),
  },
  cost_p1: {
    paramKey: "cost_p1",
    displayName: "Phase 1 cost",
    expectedUnit: "USD_m",
    scopeHint: "domain",
    buildSearchQueries: () => [
      "typical Phase 1 clinical trial cost USD million",
    ],
    buildExtractionPrompt: (ctx) =>
      baseExtractionPrompt({
        paramKey: "cost_p1",
        expectedUnit: "USD_m",
        definition: "Typical Phase 1 cost in USD millions.",
        ctx,
      }),
  },
  cost_p2: {
    paramKey: "cost_p2",
    displayName: "Phase 2 cost",
    expectedUnit: "USD_m",
    scopeHint: "domain",
    buildSearchQueries: () => [
      "typical Phase 2 clinical trial cost USD million",
    ],
    buildExtractionPrompt: (ctx) =>
      baseExtractionPrompt({
        paramKey: "cost_p2",
        expectedUnit: "USD_m",
        definition: "Typical Phase 2 cost in USD millions.",
        ctx,
      }),
  },
  cost_p3: {
    paramKey: "cost_p3",
    displayName: "Phase 3 cost",
    expectedUnit: "USD_m",
    scopeHint: "domain",
    buildSearchQueries: () => [
      "typical Phase 3 clinical trial cost USD million",
    ],
    buildExtractionPrompt: (ctx) =>
      baseExtractionPrompt({
        paramKey: "cost_p3",
        expectedUnit: "USD_m",
        definition: "Typical Phase 3 cost in USD millions.",
        ctx,
      }),
  },
  cost_nda: {
    paramKey: "cost_nda",
    displayName: "NDA cost",
    expectedUnit: "USD_m",
    scopeHint: "domain",
    buildSearchQueries: () => ["typical NDA submission cost USD million"],
    buildExtractionPrompt: (ctx) =>
      baseExtractionPrompt({
        paramKey: "cost_nda",
        expectedUnit: "USD_m",
        definition: "Typical NDA submission cost in USD millions.",
        ctx,
      }),
  },
};

export const getParamPromptSpec = (paramKey: ReferenceParamKey) => {
  return PARAM_PROMPT_SPECS[paramKey];
};
