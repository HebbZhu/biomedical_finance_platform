export type DataQualityScore = {
  overall: number;
  dimensions: DataQualityDimension[];
  breakdown: Record<string, number>;
  recommendations: string[];
  timestamp: string;
};

export type DataQualityDimension = {
  name: string;
  score: number;
  weight: number;
  details: string;
};

export type EntityQualityInput = {
  entityType: "company" | "drug" | "clinical_trial" | "reference_param";
  fieldValues: Record<string, unknown>;
  sourceType?: string;
  confidenceScore?: number;
  evidenceCount?: number;
};

const DIMENSION_WEIGHTS = {
  completeness: 0.25,
  accuracy: 0.30,
  consistency: 0.20,
  timeliness: 0.15,
  validity: 0.10,
} as const;

export const calculateDataQualityScore = (
  input: EntityQualityInput
): DataQualityScore => {
  const dimensions: DataQualityDimension[] = [];
  const breakdown: Record<string, number> = {};

  const completeness = calculateCompleteness(input);
  dimensions.push({
    name: "completeness",
    score: completeness,
    weight: DIMENSION_WEIGHTS.completeness,
    details: `字段完整度: ${completeness.toFixed(1)}%`,
  });
  breakdown.completeness = completeness;

  const accuracy = calculateAccuracy(input);
  dimensions.push({
    name: "accuracy",
    score: accuracy,
    weight: DIMENSION_WEIGHTS.accuracy,
    details: accuracy > 80 ? "数据准确度高" : "建议验证数据准确性",
  });
  breakdown.accuracy = accuracy;

  const consistency = calculateConsistency(input);
  dimensions.push({
    name: "consistency",
    score: consistency,
    weight: DIMENSION_WEIGHTS.consistency,
    details: consistency > 90 ? "数据一致性好" : "存在数据不一致问题",
  });
  breakdown.consistency = consistency;

  const timeliness = calculateTimeliness(input);
  dimensions.push({
    name: "timeliness",
    score: timeliness,
    weight: DIMENSION_WEIGHTS.timeliness,
    details: timeliness > 70 ? "数据时效性良好" : "数据可能已过时",
  });
  breakdown.timeliness = timeliness;

  const validity = calculateValidity(input);
  dimensions.push({
    name: "validity",
    score: validity,
    weight: DIMENSION_WEIGHTS.validity,
    details: validity > 80 ? "数据格式有效" : "存在格式问题",
  });
  breakdown.validity = validity;

  const overall = dimensions.reduce(
    (sum, dim) => sum + dim.score * dim.weight,
    0
  );

  const recommendations = generateRecommendations(dimensions);

  return {
    overall: Math.round(overall * 10) / 10,
    dimensions,
    breakdown,
    recommendations,
    timestamp: new Date().toISOString(),
  };
};

const calculateCompleteness = (input: EntityQualityInput): number => {
  const { fieldValues } = input;
  const requiredFields = getRequiredFields(input.entityType);
  const filledFields = requiredFields.filter(
    (field) =>
      fieldValues[field] !== undefined &&
      fieldValues[field] !== null &&
      fieldValues[field] !== ""
  );
  return (filledFields.length / requiredFields.length) * 100;
};

const getRequiredFields = (
  entityType: string
): string[] => {
  switch (entityType) {
    case "company":
      return ["name", "aliases"];
    case "drug":
      return ["name", "genericName"];
    case "clinical_trial":
      return ["nctId", "status", "interventionName"];
    case "reference_param":
      return ["paramKey", "valueNumber", "region"];
    default:
      return ["id"];
  }
};

const calculateAccuracy = (input: EntityQualityInput): number => {
  let score = 100;

  if (input.confidenceScore !== undefined) {
    score = Math.min(score, input.confidenceScore * 100);
  }

  if (input.evidenceCount !== undefined) {
    if (input.evidenceCount < 1) {
      score -= 30;
    } else if (input.evidenceCount < 3) {
      score -= 15;
    }
  }

  return Math.max(0, Math.min(100, score));
};

const calculateConsistency = (input: EntityQualityInput): number => {
  let score = 100;
  const { fieldValues } = input;

  const name = fieldValues.name as string | undefined;
  const displayName = fieldValues.displayName as string | undefined;
  if (name && displayName && name !== displayName) {
    score -= 10;
  }

  const aliases = fieldValues.aliases as string[] | undefined;
  if (aliases && Array.isArray(aliases)) {
    const uniqueAliases = new Set(aliases.map((a) => a.toLowerCase()));
    if (uniqueAliases.size !== aliases.length) {
      score -= 15;
    }
  }

  return Math.max(0, score);
};

const calculateTimeliness = (input: EntityQualityInput): number => {
  let score = 100;
  const { fieldValues } = input;

  const updatedAt = fieldValues.updatedAt as string | undefined;
  if (updatedAt) {
    const updateDate = new Date(updatedAt);
    const now = new Date();
    const daysSinceUpdate = (now.getTime() - updateDate.getTime()) / (1000 * 60 * 60 * 24);
    
    if (daysSinceUpdate > 365) {
      score -= 40;
    } else if (daysSinceUpdate > 180) {
      score -= 25;
    } else if (daysSinceUpdate > 90) {
      score -= 10;
    }
  } else {
    score -= 20;
  }

  return Math.max(0, score);
};

const calculateValidity = (input: EntityQualityInput): number => {
  let score = 100;
  const { fieldValues, entityType } = input;

  if (entityType === "clinical_trial") {
    const nctId = fieldValues.nctId as string | undefined;
    if (nctId && !/^NCT\d{8}$/.test(nctId)) {
      score -= 30;
    }
  }

  if (entityType === "reference_param") {
    const value = fieldValues.valueNumber as number | undefined;
    if (value !== undefined && (isNaN(value) || value < 0)) {
      score -= 30;
    }
  }

  return Math.max(0, score);
};

const generateRecommendations = (
  dimensions: DataQualityDimension[]
): string[] => {
  const recommendations: string[] = [];

  const completeness = dimensions.find((d) => d.name === "completeness");
  if (completeness && completeness.score < 70) {
    recommendations.push("补充必要字段以提高完整度");
  }

  const accuracy = dimensions.find((d) => d.name === "accuracy");
  if (accuracy && accuracy.score < 80) {
    recommendations.push("增加数据来源和证据以提高准确度");
  }

  const consistency = dimensions.find((d) => d.name === "consistency");
  if (consistency && consistency.score < 90) {
    recommendations.push("检查并统一重复或冲突的数据");
  }

  const timeliness = dimensions.find((d) => d.name === "timeliness");
  if (timeliness && timeliness.score < 70) {
    recommendations.push("建议更新过时的数据");
  }

  if (recommendations.length === 0) {
    recommendations.push("数据质量良好，继续保持");
  }

  return recommendations;
};

export const getQualityLevel = (
  score: number
): "excellent" | "good" | "fair" | "poor" => {
  if (score >= 90) return "excellent";
  if (score >= 75) return "good";
  if (score >= 60) return "fair";
  return "poor";
};

export const formatQualityReport = (quality: DataQualityScore): string => {
  const level = getQualityLevel(quality.overall);
  const levelText = {
    excellent: "优秀",
    good: "良好",
    fair: "一般",
    poor: "较差",
  }[level];

  let report = `📊 数据质量评分报告\n`;
  report += `━━━━━━━━━━━━━━━━━━━━\n`;
  report += `综合评分: ${quality.overall}/100 (${levelText})\n\n`;
  report += `维度评分:\n`;
  for (const dim of quality.dimensions) {
    report += `  • ${dim.name}: ${dim.score.toFixed(1)}% (权重: ${(dim.weight * 100).toFixed(0)}%)\n`;
  }
  report += `\n建议:\n`;
  for (const rec of quality.recommendations) {
    report += `  • ${rec}\n`;
  }

  return report;
};
