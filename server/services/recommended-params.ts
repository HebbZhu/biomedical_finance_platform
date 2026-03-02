export type RecommendedParamsPayload = {
  source: string;
  confidence_score: number;
  ai_analysis_summary: string;
  pos: {
    phase1_to_phase2: number;
    phase2_to_phase3: number;
    phase3_to_nda: number;
    nda_to_approval: number;
  };
  cost_usd_m: {
    phase1: number;
    phase2: number;
    phase3: number;
    nda: number;
  };
  duration_months: {
    phase1: number;
    phase2: number;
    phase3: number;
    nda: number;
  };
  discount_rate: number;
};

const normalizePhaseKey = (phase: unknown) =>
  String(phase ?? "")
    .trim()
    .toLowerCase();

const POS_MAP: Record<string, { p1: number; p2: number; p3: number; nda: number }> = {
  "phase 1": { p1: 0.6, p2: 0.35, p3: 0.6, nda: 0.9 },
  "phase 2": { p1: 0.6, p2: 0.4, p3: 0.6, nda: 0.9 },
  "phase 3": { p1: 0.6, p2: 0.4, p3: 0.65, nda: 0.9 },
  nda: { p1: 0.6, p2: 0.4, p3: 0.65, nda: 0.92 },
  marketed: { p1: 1, p2: 1, p3: 1, nda: 1 },
};

export const buildRecommendedParams = (phase: unknown): RecommendedParamsPayload => {
  const phaseKey = normalizePhaseKey(phase);
  const pos = POS_MAP[phaseKey] ?? POS_MAP["phase 1"];

  return {
    source: "Internal Benchmark Dataset v1.0",
    confidence_score: 0.55,
    ai_analysis_summary:
      "Benchmarked against historical clinical transition and cost distributions.",
    pos: {
      phase1_to_phase2: pos.p1,
      phase2_to_phase3: pos.p2,
      phase3_to_nda: pos.p3,
      nda_to_approval: pos.nda,
    },
    cost_usd_m: {
      phase1: 5,
      phase2: 15,
      phase3: 45,
      nda: 6,
    },
    duration_months: {
      phase1: 18,
      phase2: 24,
      phase3: 30,
      nda: 12,
    },
    discount_rate: 0.12,
  };
};
