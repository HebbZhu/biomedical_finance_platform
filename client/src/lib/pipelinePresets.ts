import type {
  IndicationParamsSchema,
  IndicationSchema,
  PipelineSchema,
} from "@/lib/api";

export type IndicationArea =
  | "oncology"
  | "cardiovascular"
  | "neurology"
  | "immunology"
  | "infectious_disease"
  | "rare_disease"
  | "other";

export type IndicationOption = {
  id: string;
  name: string;
  area: IndicationArea;
};

export const DEFAULT_INDICATION_OPTIONS: IndicationOption[] = [
  { id: "oncology-nsclc", name: "NSCLC", area: "oncology" },
  { id: "oncology-breast", name: "Breast Cancer", area: "oncology" },
  { id: "oncology-crc", name: "Colorectal Cancer", area: "oncology" },
  { id: "autoimmune-ra", name: "Rheumatoid Arthritis", area: "immunology" },
  { id: "neuro-alz", name: "Alzheimer's Disease", area: "neurology" },
];

const rankPeakSharePreset = [45, 25, 15, 10, 5];

const phaseLaunchYearsAhead: Record<IndicationSchema["phase"], number> = {
  Preclinical: 7,
  "Phase 1": 5,
  "Phase 2": 4,
  "Phase 3": 3,
  NDA: 1,
  Marketed: 0,
};

const phasePosPreset: Record<
  IndicationSchema["phase"],
  { pos_p1: number; pos_p2: number; pos_p3: number; pos_nda: number }
> = {
  Preclinical: { pos_p1: 0.55, pos_p2: 0.35, pos_p3: 0.6, pos_nda: 0.9 },
  "Phase 1": { pos_p1: 0.6, pos_p2: 0.35, pos_p3: 0.6, pos_nda: 0.9 },
  "Phase 2": { pos_p1: 0.6, pos_p2: 0.4, pos_p3: 0.6, pos_nda: 0.9 },
  "Phase 3": { pos_p1: 0.6, pos_p2: 0.4, pos_p3: 0.65, pos_nda: 0.9 },
  NDA: { pos_p1: 0.6, pos_p2: 0.4, pos_p3: 0.65, pos_nda: 0.92 },
  Marketed: { pos_p1: 1, pos_p2: 1, pos_p3: 1, pos_nda: 1 },
};

const areaMarketPreset: Record<
  IndicationArea,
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

const areaLabelMap: Record<IndicationArea, string> = {
  oncology: "Oncology",
  cardiovascular: "Cardiovascular",
  neurology: "Neurology",
  immunology: "Immunology",
  infectious_disease: "Infectious Disease",
  rare_disease: "Rare Disease",
  other: "Other",
};

const keywordGroups: Record<IndicationArea, string[]> = {
  oncology: [
    "nsclc",
    "cancer",
    "tumor",
    "oncolog",
    "carcinoma",
    "leukemia",
    "lymphoma",
    "melanoma",
  ],
  cardiovascular: [
    "cardio",
    "heart",
    "vascular",
    "stroke",
    "hypertension",
    "atherosclerosis",
  ],
  neurology: [
    "neuro",
    "alzheimer",
    "parkinson",
    "epilepsy",
    "dementia",
    "als",
    "ms",
  ],
  immunology: [
    "immun",
    "autoimmune",
    "arthritis",
    "psoriasis",
    "lupus",
    "crohn",
    "ulcerative colitis",
  ],
  infectious_disease: [
    "infect",
    "viral",
    "bacterial",
    "hepatitis",
    "hiv",
    "covid",
    "influenza",
  ],
  rare_disease: ["rare", "orphan", "sma", "dmd", "hemophilia", "fabry"],
  other: [],
};

const inferArea = (name: string): IndicationArea => {
  const normalized = name.trim().toLowerCase();
  if (!normalized) return "other";

  for (const area of Object.keys(keywordGroups) as IndicationArea[]) {
    if (area === "other") continue;
    if (keywordGroups[area].some((keyword) => normalized.includes(keyword))) {
      return area;
    }
  }
  return "other";
};

const pickPeakShare = (rank: number): number =>
  rankPeakSharePreset[
    Math.max(0, Math.min(rankPeakSharePreset.length - 1, rank - 1))
  ] ?? 5;

const isFinitePositive = (value: unknown): boolean =>
  Number.isFinite(Number(value)) && Number(value) > 0;

const defaultParams = (): IndicationParamsSchema => ({
  pos_p1: 0,
  pos_p2: 0,
  pos_p3: 0,
  pos_nda: 0,
  cost_p1: 0,
  cost_p2: 0,
  cost_p3: 0,
  cost_nda: 0,
  duration_p1: 0,
  duration_p2: 0,
  duration_p3: 0,
  duration_nda: 0,
  target_patients: 0,
  price_per_patient: 0,
  peak_market_share: 0,
  launch_year: undefined,
  peak_sales_year: undefined,
});

export const hydrateIndicationParams = (
  name: string,
  phase: IndicationSchema["phase"],
  rawParams?: Partial<IndicationParamsSchema> | null,
  rank = 1,
): IndicationParamsSchema => {
  const currentYear = new Date().getFullYear();
  const area = inferArea(name);
  const market = areaMarketPreset[area];
  const pos = phasePosPreset[phase] ?? phasePosPreset["Phase 1"];
  const launchYear = currentYear + (phaseLaunchYearsAhead[phase] ?? 5);
  const peakYear = launchYear + 6;

  const params: IndicationParamsSchema = {
    ...defaultParams(),
    ...(rawParams ?? {}),
  };

  if (!isFinitePositive(params.target_patients))
    params.target_patients = market.target_patients;
  if (!isFinitePositive(params.price_per_patient))
    params.price_per_patient = market.price_per_patient;
  if (!isFinitePositive(params.peak_market_share))
    params.peak_market_share = pickPeakShare(rank);

  if (!isFinitePositive(params.launch_year)) params.launch_year = launchYear;
  if (!isFinitePositive(params.peak_sales_year))
    params.peak_sales_year = peakYear;

  if (phase === "Marketed") {
    params.pos_p1 = 1;
    params.pos_p2 = 1;
    params.pos_p3 = 1;
    params.pos_nda = 1;
  } else {
    if (!isFinitePositive(params.pos_p1)) params.pos_p1 = pos.pos_p1;
    if (!isFinitePositive(params.pos_p2)) params.pos_p2 = pos.pos_p2;
    if (!isFinitePositive(params.pos_p3)) params.pos_p3 = pos.pos_p3;
    if (!isFinitePositive(params.pos_nda)) params.pos_nda = pos.pos_nda;
  }

  if (!isFinitePositive(params.cost_p1)) params.cost_p1 = 8;
  if (!isFinitePositive(params.cost_p2)) params.cost_p2 = 25;
  if (!isFinitePositive(params.cost_p3)) params.cost_p3 = 80;
  if (!isFinitePositive(params.cost_nda)) params.cost_nda = 10;

  if (!isFinitePositive(params.duration_p1)) params.duration_p1 = 18;
  if (!isFinitePositive(params.duration_p2)) params.duration_p2 = 24;
  if (!isFinitePositive(params.duration_p3)) params.duration_p3 = 30;
  if (!isFinitePositive(params.duration_nda)) params.duration_nda = 12;

  return params;
};

export const hydratePipelinesWithPresets = (
  pipelines: PipelineSchema[],
): PipelineSchema[] =>
  (pipelines ?? []).map((pipeline) => ({
    ...pipeline,
    indications: (pipeline.indications ?? []).map((indication, index) => ({
      ...indication,
      params: hydrateIndicationParams(
        indication.name,
        indication.phase,
        indication.params,
        index + 1,
      ),
    })),
  }));

export const buildNewIndication = (
  name = "NSCLC",
  phase: IndicationSchema["phase"] = "Phase 2",
): IndicationSchema => ({
  name,
  phase,
  params: hydrateIndicationParams(name, phase, {}, 1),
});

export const findIndicationOptionById = (
  options: IndicationOption[],
  id: string,
) => options.find((item) => item.id === id);

export const findIndicationOptionByName = (
  options: IndicationOption[],
  name: string,
) => {
  const normalized = name.trim().toLowerCase();
  return options.find((item) => item.name.trim().toLowerCase() === normalized);
};

export const inferAreaLabel = (name: string) => areaLabelMap[inferArea(name)];
