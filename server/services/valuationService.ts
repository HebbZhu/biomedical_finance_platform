import prisma from "../db/prisma";
import type { EnterpriseInput, Indication } from "../../shared/schema";
import {
  DEFAULT_DISCOUNT_RATE,
  DEFAULT_INDICATION_PARAMS,
  DEFAULT_LAUNCH_YEARS_AHEAD,
  DEFAULT_PEAK_YEARS_AFTER_LAUNCH,
} from "../../shared/defaults";
import { INDICATION_CATALOG } from "./indications";

export class ValuationValidationError extends Error {
  status: number;
  code: string;
  details?: unknown;

  constructor(message: string, details?: unknown) {
    super(message);
    this.status = 400;
    this.code = "MISSING_PARAMS";
    this.details = details;
  }
}

const normalizeIndicationParams = (
  params: Indication["params"],
  currentYear: number,
) => {
  const merged = { ...DEFAULT_INDICATION_PARAMS, ...params };
  const launchYear =
    merged.launch_year ?? currentYear + DEFAULT_LAUNCH_YEARS_AHEAD;
  const peakSalesYear =
    merged.peak_sales_year ?? launchYear + DEFAULT_PEAK_YEARS_AFTER_LAUNCH;

  return {
    ...merged,
    launch_year: launchYear,
    peak_sales_year: peakSalesYear,
  };
};

const calculateCashFlows = (
  indication: Indication,
  launchYear: number,
  peakSalesYear: number,
  opts: { taxRate: number; opexRate: number },
) => {
  const cashFlows = [] as Array<{
    year: number;
    revenue: number;
    cost: number;
    freeCashFlow: number;
  }>;

  const currentYear = new Date().getFullYear();
  const endYear = peakSalesYear + 10;

  const params = indication.params;
  const targetPatients = params.target_patients || 0;
  const price = params.price_per_patient || 0;
  const peakShare = (params.peak_market_share || 0) / 100;

  const costs = {
    p1: params.cost_p1 || 0,
    p2: params.cost_p2 || 0,
    p3: params.cost_p3 || 0,
    nda: params.cost_nda || 0,
  };

  // UI/params store costs in USD_m. Convert to USD for cash flow math.
  const totalRdCostUsd =
    (costs.p1 + costs.p2 + costs.p3 + costs.nda) * 1_000_000;

  for (let year = currentYear; year <= endYear; year++) {
    let revenue = 0;
    let rdCost = 0;

    if (year >= launchYear) {
      const yearsOnMarket = year - launchYear;
      const timeToPeak = peakSalesYear - launchYear;

      let adoptionRate = 0;
      if (year <= peakSalesYear) {
        adoptionRate = timeToPeak > 0 ? yearsOnMarket / timeToPeak : 1;
      } else {
        const yearsPostPeak = year - peakSalesYear;
        adoptionRate = Math.max(0, 1 - yearsPostPeak * 0.1);
      }

      const marketShare = peakShare * adoptionRate;
      revenue = targetPatients * price * marketShare;
    }

    revenue = Number.isFinite(revenue) ? revenue : 0;

    if (year < launchYear) {
      const yearsToLaunch = launchYear - currentYear;
      if (yearsToLaunch > 0) {
        rdCost = totalRdCostUsd / yearsToLaunch;
      }
    }

    const opex = revenue * opts.opexRate;
    const tax = Math.max(0, (revenue - rdCost - opex) * opts.taxRate);
    const freeCashFlow = revenue - rdCost - opex - tax;
    const totalCost = rdCost + opex;

    cashFlows.push({
      year,
      revenue,
      cost: Number.isFinite(totalCost) ? totalCost : 0,
      freeCashFlow: Number.isFinite(freeCashFlow) ? freeCashFlow : 0,
    });
  }

  return cashFlows;
};

const calculateRNPV = (
  indication: Indication,
  cashFlows: Array<{ year: number; revenue: number; cost: number }>,
  discountRate = DEFAULT_DISCOUNT_RATE,
) => {
  let rnpv = 0;
  const currentYear = new Date().getFullYear();

  let pos = 1.0;
  if (indication.phase !== "Marketed") {
    const params = indication.params;
    const p1 = params.pos_p1 ?? DEFAULT_INDICATION_PARAMS.pos_p1;
    const p2 = params.pos_p2 ?? DEFAULT_INDICATION_PARAMS.pos_p2;
    const p3 = params.pos_p3 ?? DEFAULT_INDICATION_PARAMS.pos_p3;
    const nda = params.pos_nda ?? DEFAULT_INDICATION_PARAMS.pos_nda;

    if (indication.phase === "Preclinical") pos = p1 * p2 * p3 * nda;
    else if (indication.phase === "Phase 1") pos = p1 * p2 * p3 * nda;
    else if (indication.phase === "Phase 2") pos = p2 * p3 * nda;
    else if (indication.phase === "Phase 3") pos = p3 * nda;
    else if (indication.phase === "NDA") pos = nda;
  }

  cashFlows.forEach((cf) => {
    const t = cf.year - currentYear;
    if (t >= 0) {
      const df = Math.pow(1 + discountRate, -t);
      const riskAdjustedFlow = cf.revenue * pos - cf.cost;
      rnpv += riskAdjustedFlow * df;
    }
  });

  rnpv = Number.isFinite(rnpv) ? rnpv : 0;

  return { rnpv, pos };
};

const normalizeName = (value: string | undefined | null) =>
  String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");

const inferIndicationKey = (name: string): string | null => {
  const normalized = normalizeName(name);
  if (!normalized) return null;

  const exact = INDICATION_CATALOG.find(
    (item) => normalizeName(item.name) === normalized,
  );
  if (exact) return exact.id;

  const partial = INDICATION_CATALOG.find(
    (item) =>
      normalized.includes(normalizeName(item.name)) ||
      normalizeName(item.name).includes(normalized),
  );
  return partial?.id ?? null;
};

type MarketArea =
  | "oncology"
  | "cardiovascular"
  | "neurology"
  | "immunology"
  | "infectious_disease"
  | "rare_disease"
  | "other";

const areaMarketPreset: Record<
  MarketArea,
  { target_patients: number; price_per_patient: number }
> = {
  oncology: { target_patients: 120000, price_per_patient: 60000 },
  cardiovascular: { target_patients: 350000, price_per_patient: 8000 },
  neurology: { target_patients: 180000, price_per_patient: 30000 },
  immunology: { target_patients: 160000, price_per_patient: 25000 },
  infectious_disease: { target_patients: 450000, price_per_patient: 3000 },
  rare_disease: { target_patients: 20000, price_per_patient: 150000 },
  other: { target_patients: 100000, price_per_patient: 20000 },
};

const inferMarketArea = (indicationName: string): MarketArea => {
  const normalized = normalizeName(indicationName);
  if (!normalized) return "other";

  if (
    normalized.includes("cancer") ||
    normalized.includes("tumor") ||
    normalized.includes("oncolog") ||
    normalized.includes("nsclc")
  ) {
    return "oncology";
  }
  if (
    normalized.includes("cardio") ||
    normalized.includes("heart") ||
    normalized.includes("vascular") ||
    normalized.includes("stroke")
  ) {
    return "cardiovascular";
  }
  if (
    normalized.includes("neuro") ||
    normalized.includes("alzheimer") ||
    normalized.includes("parkinson") ||
    normalized.includes("dementia")
  ) {
    return "neurology";
  }
  if (
    normalized.includes("immun") ||
    normalized.includes("autoimmune") ||
    normalized.includes("arthritis") ||
    normalized.includes("lupus")
  ) {
    return "immunology";
  }
  if (
    normalized.includes("infect") ||
    normalized.includes("viral") ||
    normalized.includes("bacterial") ||
    normalized.includes("hepatitis")
  ) {
    return "infectious_disease";
  }
  if (
    normalized.includes("rare") ||
    normalized.includes("orphan") ||
    normalized.includes("sma") ||
    normalized.includes("dmd")
  ) {
    return "rare_disease";
  }
  return "other";
};

const getLatestNumber = async (args: {
  tenantId: string;
  paramKey: string;
  scopeLevel: "baseline" | "domain" | "project";
  region: string;
  indicationKey?: string;
  projectId?: string;
}) => {
  return prisma.referenceParam.findFirst({
    where: {
      tenantId: args.tenantId,
      paramKey: args.paramKey,
      scopeLevel: args.scopeLevel,
      region: args.region,
      indicationKey: args.indicationKey ?? undefined,
      projectId: args.projectId ?? undefined,
      status: "approved",
      effectiveDate: { lte: new Date() },
    },
    orderBy: { effectiveDate: "desc" },
  });
};

const resolveNumber = async (args: {
  tenantId: string;
  paramKey: string;
  region: string;
  indicationKey?: string;
  projectId?: string;
}) => {
  // region-specific then GLOBAL fallback per scope
  const regions = [args.region, "GLOBAL"].filter(
    (r, idx, arr) => arr.indexOf(r) === idx,
  );

  for (const r of regions) {
    const project = args.projectId
      ? await getLatestNumber({
          tenantId: args.tenantId,
          paramKey: args.paramKey,
          scopeLevel: "project",
          region: r,
          indicationKey: args.indicationKey,
          projectId: args.projectId,
        })
      : null;
    if (project?.valueNumber != null) return project;
  }

  for (const r of regions) {
    const domain = args.indicationKey
      ? await getLatestNumber({
          tenantId: args.tenantId,
          paramKey: args.paramKey,
          scopeLevel: "domain",
          region: r,
          indicationKey: args.indicationKey,
        })
      : null;
    if (domain?.valueNumber != null) return domain;
  }

  for (const r of regions) {
    const baseline = await getLatestNumber({
      tenantId: args.tenantId,
      paramKey: args.paramKey,
      scopeLevel: "baseline",
      region: r,
    });
    if (baseline?.valueNumber != null) return baseline;
  }

  return null;
};

export const runValuation = async (args: {
  tenantId: string;
  region: string;
  data: EnterpriseInput;
}) => {
  const { tenantId, region, data } = args;
  const currentYear = new Date().getFullYear();

  const unresolved: Array<{
    pipeline: string;
    indication: string;
    paramKey: string;
    reason: string;
  }> = [];
  let presetCount = 0;
  const paramResolution: Array<{
    pipeline: string;
    indication: string;
    params: Array<{
      paramKey: string;
      value: number;
      source: {
        kind: "project_input" | "reference" | "preset" | "missing";
        scopeLevel?: string;
        region?: string;
        version?: string;
        sourceType?: string;
        sourceRef?: string | null;
        evidenceDocumentId?: string | null;
        effectiveDate?: string;
        presetRule?: string;
        note?: string;
      };
    }>;
  }> = [];

  const getResolutionEntry = (pipeline: string, indication: string) => {
    let entry = paramResolution.find(
      (p) => p.pipeline === pipeline && p.indication === indication,
    );
    if (!entry) {
      entry = { pipeline, indication, params: [] };
      paramResolution.push(entry);
    }
    return entry;
  };

  const overrides = (data as any)?.valuation_overrides as
    | { discount_rate?: number; tax_rate?: number; opex_rate?: number }
    | undefined;

  const phaseLaunchYearsAhead: Record<string, number> = {
    Preclinical: 7,
    "Phase 1": 5,
    "Phase 2": 4,
    "Phase 3": 3,
    NDA: 1,
    Marketed: 0,
  };
  const phasePosPreset: Record<
    string,
    { pos_p1: number; pos_p2: number; pos_p3: number; pos_nda: number }
  > = {
    Preclinical: { pos_p1: 0.55, pos_p2: 0.35, pos_p3: 0.6, pos_nda: 0.9 },
    "Phase 1": { pos_p1: 0.6, pos_p2: 0.35, pos_p3: 0.6, pos_nda: 0.9 },
    "Phase 2": { pos_p1: 0.6, pos_p2: 0.4, pos_p3: 0.6, pos_nda: 0.9 },
    "Phase 3": { pos_p1: 0.6, pos_p2: 0.4, pos_p3: 0.65, pos_nda: 0.9 },
    NDA: { pos_p1: 0.6, pos_p2: 0.4, pos_p3: 0.65, pos_nda: 0.92 },
    Marketed: { pos_p1: 1, pos_p2: 1, pos_p3: 1, pos_nda: 1 },
  };
  const rdCostPreset = { cost_p1: 8, cost_p2: 25, cost_p3: 80, cost_nda: 10 };
  const durationPreset = {
    duration_p1: 18,
    duration_p2: 24,
    duration_p3: 30,
    duration_nda: 12,
  };
  const rankPeakSharePreset = [45, 25, 15, 10, 5];
  const presetPeakShare = (rank: number) =>
    rankPeakSharePreset[
      Math.max(0, Math.min(rankPeakSharePreset.length - 1, rank - 1))
    ] ?? 3;
  const presetLaunchYear = (phase: string) =>
    currentYear + (phaseLaunchYearsAhead[phase] ?? DEFAULT_LAUNCH_YEARS_AHEAD);

  const globalAssumptions: Array<{
    paramKey: "discount_rate" | "tax_rate" | "opex_rate";
    value: number;
    source: "override" | "reference" | "preset";
    region?: string;
    version?: string;
    sourceRef?: string | null;
    note?: string;
  }> = [];

  const resolveGlobalAssumption = async (
    key: "discount_rate" | "tax_rate" | "opex_rate",
    fallback: number,
  ) => {
    const override = overrides?.[key];
    if (typeof override === "number" && Number.isFinite(override)) {
      globalAssumptions.push({
        paramKey: key,
        value: override,
        source: "override",
        note: "User override",
      });
      return override;
    }

    const resolved = await resolveNumber({ tenantId, paramKey: key, region });
    if (resolved?.valueNumber != null) {
      globalAssumptions.push({
        paramKey: key,
        value: resolved.valueNumber,
        source: "reference",
        region: resolved.region,
        version: resolved.version,
        sourceRef: resolved.sourceRef,
      });
      return resolved.valueNumber;
    }

    globalAssumptions.push({
      paramKey: key,
      value: fallback,
      source: "preset",
      note: "System fallback",
    });
    presetCount += 1;
    return fallback;
  };

  const globalDiscountRate = await resolveGlobalAssumption(
    "discount_rate",
    DEFAULT_DISCOUNT_RATE,
  );
  const globalTaxRate = await resolveGlobalAssumption("tax_rate", 0.21);
  const globalOpexRate = await resolveGlobalAssumption("opex_rate", 0.2);

  let totalValuation = 0;
  let totalPipelineRNPV = 0;
  const pipelineResults: any[] = [];

  // Pass 1: Resolve from project input/reference; fallback to preset/missing with explicit trace.
  for (const pipeline of data.pipelines ?? []) {
    for (
      let indicationIdx = 0;
      indicationIdx < (pipeline.indications ?? []).length;
      indicationIdx++
    ) {
      const indication = pipeline.indications[indicationIdx];
      const indicationKey = inferIndicationKey(indication.name);
      const marketArea = inferMarketArea(indication.name);
      const marketPreset = areaMarketPreset[marketArea];
      const phasePos =
        phasePosPreset[indication.phase] ?? phasePosPreset["Phase 1"];
      const resolutionEntry = getResolutionEntry(
        pipeline.name,
        indication.name,
      );
      const recordResolution = (
        paramKey: string,
        value: number,
        source: any,
      ) => {
        const exists = resolutionEntry.params.find(
          (p) => p.paramKey === paramKey,
        );
        if (!exists) {
          resolutionEntry.params.push({ paramKey, value, source });
        }
      };

      const resolveAndRecord = async (
        key: keyof Indication["params"],
        fallbackResolver?: () => { value: number; presetRule: string } | null,
      ) => {
        const current = indication.params[key] as unknown as number;
        const hasUserValue = Number.isFinite(current) && current > 0;
        if (hasUserValue) {
          recordResolution(String(key), current, { kind: "project_input" });
          return current;
        }

        const resolved = await resolveNumber({
          tenantId,
          paramKey: String(key),
          indicationKey: indicationKey ?? undefined,
          region,
        });
        if (resolved == null) {
          const fallback = fallbackResolver?.();
          if (fallback) {
            (indication.params as any)[key] = fallback.value;
            recordResolution(String(key), fallback.value, {
              kind: "preset",
              presetRule: fallback.presetRule,
            });
            presetCount += 1;
            return fallback.value;
          }

          unresolved.push({
            pipeline: pipeline.name,
            indication: indication.name,
            paramKey: String(key),
            reason: "No project input or approved reference parameter",
          });
          recordResolution(String(key), 0, {
            kind: "missing",
            note: "No project input or approved reference parameter",
          });
          return 0;
        }

        const value = resolved.valueNumber ?? 0;
        (indication.params as any)[key] = value;
        recordResolution(String(key), value, {
          kind: "reference",
          scopeLevel: resolved.scopeLevel,
          region: resolved.region,
          version: resolved.version,
          sourceType: resolved.sourceType,
          sourceRef: resolved.sourceRef,
          evidenceDocumentId: resolved.evidenceDocumentId,
          effectiveDate: resolved.effectiveDate.toISOString(),
        });
        return value;
      };

      await resolveAndRecord("target_patients", () => ({
        value: marketPreset.target_patients,
        presetRule: `Area-based target patient preset (${marketArea})`,
      }));
      await resolveAndRecord("price_per_patient", () => ({
        value: marketPreset.price_per_patient,
        presetRule: `Area-based annual price preset (${marketArea})`,
      }));
      await resolveAndRecord("peak_market_share", () => ({
        value: presetPeakShare(indicationIdx + 1),
        presetRule: `Peak share ranking preset: rank${indicationIdx + 1} => ${presetPeakShare(
          indicationIdx + 1,
        )}%`,
      }));

      if (indication.phase !== "Marketed") {
        await resolveAndRecord("pos_p1", () => ({
          value: phasePos.pos_p1,
          presetRule: `Phase-based PoS preset (${indication.phase})`,
        }));
        await resolveAndRecord("pos_p2", () => ({
          value: phasePos.pos_p2,
          presetRule: `Phase-based PoS preset (${indication.phase})`,
        }));
        await resolveAndRecord("pos_p3", () => ({
          value: phasePos.pos_p3,
          presetRule: `Phase-based PoS preset (${indication.phase})`,
        }));
        await resolveAndRecord("pos_nda", () => ({
          value: phasePos.pos_nda,
          presetRule: `Phase-based PoS preset (${indication.phase})`,
        }));

        await resolveAndRecord("cost_p1", () => ({
          value: rdCostPreset.cost_p1,
          presetRule: "Default R&D cost preset",
        }));
        await resolveAndRecord("cost_p2", () => ({
          value: rdCostPreset.cost_p2,
          presetRule: "Default R&D cost preset",
        }));
        await resolveAndRecord("cost_p3", () => ({
          value: rdCostPreset.cost_p3,
          presetRule: "Default R&D cost preset",
        }));
        await resolveAndRecord("cost_nda", () => ({
          value: rdCostPreset.cost_nda,
          presetRule: "Default R&D cost preset",
        }));

        await resolveAndRecord("duration_p1", () => ({
          value: durationPreset.duration_p1,
          presetRule: "Default clinical duration preset",
        }));
        await resolveAndRecord("duration_p2", () => ({
          value: durationPreset.duration_p2,
          presetRule: "Default clinical duration preset",
        }));
        await resolveAndRecord("duration_p3", () => ({
          value: durationPreset.duration_p3,
          presetRule: "Default clinical duration preset",
        }));
        await resolveAndRecord("duration_nda", () => ({
          value: durationPreset.duration_nda,
          presetRule: "Default clinical duration preset",
        }));
      } else {
        indication.params.pos_p1 = 1;
        indication.params.pos_p2 = 1;
        indication.params.pos_p3 = 1;
        indication.params.pos_nda = 1;
        recordResolution("pos_p1", 1, {
          kind: "preset",
          presetRule: "Marketed phase PoS=1.0",
        });
        recordResolution("pos_p2", 1, {
          kind: "preset",
          presetRule: "Marketed phase PoS=1.0",
        });
        recordResolution("pos_p3", 1, {
          kind: "preset",
          presetRule: "Marketed phase PoS=1.0",
        });
        recordResolution("pos_nda", 1, {
          kind: "preset",
          presetRule: "Marketed phase PoS=1.0",
        });
        presetCount += 4;
      }

      if (!Number.isFinite(indication.params.launch_year as number)) {
        const fallbackLaunchYear = presetLaunchYear(indication.phase);
        indication.params.launch_year = fallbackLaunchYear;
        recordResolution("launch_year", fallbackLaunchYear, {
          kind: "preset",
          presetRule: `Launch-year preset by phase ${indication.phase}`,
        });
        presetCount += 1;
      } else {
        recordResolution("launch_year", Number(indication.params.launch_year), {
          kind: "project_input",
        });
      }

      if (!Number.isFinite(indication.params.peak_sales_year as number)) {
        const fallbackPeakYear =
          Number(indication.params.launch_year) +
          DEFAULT_PEAK_YEARS_AFTER_LAUNCH;
        indication.params.peak_sales_year = fallbackPeakYear;
        recordResolution("peak_sales_year", fallbackPeakYear, {
          kind: "preset",
          presetRule: `Peak-sales-year preset: launch_year + ${DEFAULT_PEAK_YEARS_AFTER_LAUNCH}`,
        });
        presetCount += 1;
      } else {
        recordResolution(
          "peak_sales_year",
          Number(indication.params.peak_sales_year),
          {
            kind: "project_input",
          },
        );
      }
    }
  }

  // Pass 2: Perform valuation
  for (const pipeline of data.pipelines ?? []) {
    for (const indication of pipeline.indications) {
      const normalizedParams = normalizeIndicationParams(
        indication.params,
        currentYear,
      );
      const normalizedIndication: Indication = {
        ...indication,
        params: normalizedParams,
      };

      const launchYear = normalizedParams.launch_year;
      const peakSalesYear = normalizedParams.peak_sales_year;

      const cashFlows = calculateCashFlows(
        normalizedIndication,
        launchYear,
        peakSalesYear,
        {
          taxRate: globalTaxRate ?? 0.21,
          opexRate: globalOpexRate ?? 0.2,
        },
      );
      const { rnpv, pos } = calculateRNPV(
        normalizedIndication,
        cashFlows,
        globalDiscountRate ?? DEFAULT_DISCOUNT_RATE,
      );

      totalPipelineRNPV += rnpv;

      const sensitivityAnalysis: any[] = [];
      const factors = [0.8, 0.9, 1.0, 1.1, 1.2];

      factors.forEach((factor) => {
        const tempIndication: Indication = {
          ...normalizedIndication,
          params: {
            ...normalizedIndication.params,
            price_per_patient:
              (normalizedIndication.params.price_per_patient || 0) * factor,
          },
        };
        const tempCashFlows = calculateCashFlows(
          tempIndication,
          launchYear,
          peakSalesYear,
          {
            taxRate: globalTaxRate ?? 0.21,
            opexRate: globalOpexRate ?? 0.2,
          },
        );
        const { rnpv: tempRnpv } = calculateRNPV(
          tempIndication,
          tempCashFlows,
          globalDiscountRate ?? DEFAULT_DISCOUNT_RATE,
        );
        sensitivityAnalysis.push({
          parameter: "Price",
          change: `${Math.round((factor - 1) * 100)}%`,
          rnpv: tempRnpv,
        });
      });

      factors.forEach((factor) => {
        const tempIndication: Indication = {
          ...normalizedIndication,
          params: {
            ...normalizedIndication.params,
            cost_p1: (normalizedIndication.params.cost_p1 || 0) * factor,
            cost_p2: (normalizedIndication.params.cost_p2 || 0) * factor,
            cost_p3: (normalizedIndication.params.cost_p3 || 0) * factor,
            cost_nda: (normalizedIndication.params.cost_nda || 0) * factor,
          },
        };
        const tempCashFlows = calculateCashFlows(
          tempIndication,
          launchYear,
          peakSalesYear,
          {
            taxRate: globalTaxRate ?? 0.21,
            opexRate: globalOpexRate ?? 0.2,
          },
        );
        const { rnpv: tempRnpv } = calculateRNPV(
          tempIndication,
          tempCashFlows,
          globalDiscountRate ?? DEFAULT_DISCOUNT_RATE,
        );
        sensitivityAnalysis.push({
          parameter: "Cost",
          change: `${Math.round((factor - 1) * 100)}%`,
          rnpv: tempRnpv,
        });
      });

      const sensitivity2D = {
        x_axis: {
          parameter: "Price",
          label: "Price Change",
          base_value: normalizedIndication.params.price_per_patient || 0,
          steps: factors,
        },
        y_axis: {
          parameter: "Cost",
          label: "Cost Change",
          base_value: normalizedIndication.params.cost_p3 || 0,
          steps: factors,
        },
        matrix: [] as any[],
      };

      factors.forEach((priceFactor) => {
        factors.forEach((costFactor) => {
          const tempIndication: Indication = {
            ...normalizedIndication,
            params: {
              ...normalizedIndication.params,
              price_per_patient:
                (normalizedIndication.params.price_per_patient || 0) *
                priceFactor,
              cost_p1: (normalizedIndication.params.cost_p1 || 0) * costFactor,
              cost_p2: (normalizedIndication.params.cost_p2 || 0) * costFactor,
              cost_p3: (normalizedIndication.params.cost_p3 || 0) * costFactor,
              cost_nda:
                (normalizedIndication.params.cost_nda || 0) * costFactor,
            },
          };

          const tempCashFlows = calculateCashFlows(
            tempIndication,
            launchYear,
            peakSalesYear,
            {
              taxRate: globalTaxRate ?? 0.21,
              opexRate: globalOpexRate ?? 0.2,
            },
          );
          const { rnpv: tempRnpv } = calculateRNPV(
            tempIndication,
            tempCashFlows,
            globalDiscountRate ?? DEFAULT_DISCOUNT_RATE,
          );

          sensitivity2D.matrix.push({
            x_factor: priceFactor,
            x_value: tempIndication.params.price_per_patient || 0,
            y_factor: costFactor,
            y_value: tempIndication.params.cost_p3 || 0,
            rnpv: tempRnpv,
          });
        });
      });

      pipelineResults.push({
        pipeline_name: pipeline.name,
        indication_name: indication.name,
        rnpv: Math.round(rnpv * 100) / 100,
        peak_sales: Math.max(...cashFlows.map((c) => c.revenue)),
        launch_year: launchYear,
        loa: pos,
        cash_flows: cashFlows,
        sensitivity_analysis: sensitivityAnalysis,
        sensitivity_2d: sensitivity2D,
      });
    }
  }

  // Inputs store platform/cash/debt in USD_m. Convert to USD for consistent math/output.
  const platformValueUsd = (data.platform?.value || 0) * 1_000_000;
  const cashUsd = (data.financials?.cash_equivalents || 0) * 1_000_000;
  const debtUsd = (data.financials?.total_debt || 0) * 1_000_000;
  const netCashUsd = cashUsd - debtUsd;

  totalValuation = totalPipelineRNPV + platformValueUsd + netCashUsd;

  return {
    status: "completed",
    created_at: new Date().toISOString(),
    inputs: data,
    final_valuation: Math.round(totalValuation * 100) / 100,
    pipeline_results: pipelineResults,
    platform_value: platformValueUsd,
    net_cash: netCashUsd,
    value_modules: [
      { name: "Pipelines (rNPV)", value: totalPipelineRNPV },
      { name: "Platform", value: platformValueUsd },
      { name: "Net Cash", value: netCashUsd },
    ],
    global_assumptions: globalAssumptions,
    data_quality: {
      unresolved_count: unresolved.length,
      unresolved_params: unresolved.slice(0, 200),
      preset_count: presetCount,
    },
    calculation_logic: {
      formulas: [
        "Revenue(year) = target_patients * price_per_patient * market_share(year)",
        "FCF(year) = Revenue - R&D_Cost - Opex - Tax",
        "RiskAdjustedFlow(year) = Revenue * cumulative_PoS - Cost",
        "rNPV = sum_t( RiskAdjustedFlow(t) / (1 + discount_rate)^t )",
        "Total Valuation = Sum(Pipeline rNPV) + Platform Value + Net Cash",
      ],
      preset_rules: [
        "Peak market share preset by ranked slot: 45%, 25%, 15%, 10%, 5%",
        "Launch year preset by phase: Phase 1=+5y, Phase 2=+4y, Phase 3=+3y, NDA=+1y",
        `Peak sales year preset = launch year + ${DEFAULT_PEAK_YEARS_AFTER_LAUNCH}`,
      ],
    },
    param_resolution: paramResolution,
  };
};
