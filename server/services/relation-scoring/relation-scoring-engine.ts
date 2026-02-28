import { v4 as uuidv4 } from "uuid";
import {
  ScoredRelation,
  RelationEvidence,
  RelationConfidenceScore,
  RelationMetadata,
  ScoringConfig,
  DEFAULT_SCORING_CONFIG,
  RELATION_TYPES,
} from "./types";

export class RelationScoringEngine {
  private config: ScoringConfig;

  constructor(config?: Partial<ScoringConfig>) {
    this.config = {
      ...DEFAULT_SCORING_CONFIG,
      ...config,
      weights: {
        ...DEFAULT_SCORING_CONFIG.weights,
        ...config?.weights,
      },
      sourceReliability: {
        ...DEFAULT_SCORING_CONFIG.sourceReliability,
        ...config?.sourceReliability,
      },
      thresholds: {
        ...DEFAULT_SCORING_CONFIG.thresholds,
        ...config?.thresholds,
      },
      timeDecay: {
        ...DEFAULT_SCORING_CONFIG.timeDecay,
        ...config?.timeDecay,
      },
    };
  }

  private calculateTimeDecay(date: Date): number {
    const now = new Date();
    const daysSince = (now.getTime() - date.getTime()) / (1000 * 60 * 60 * 24);
    const decayFactor = Math.pow(
      0.5,
      daysSince / this.config.timeDecay.halfLifeDays,
    );
    return Math.max(decayFactor, this.config.timeDecay.minScore);
  }

  private calculateEvidenceScore(evidences: RelationEvidence[]): number {
    if (evidences.length === 0) return 0;

    let totalScore = 0;
    let totalWeight = 0;

    for (const evidence of evidences) {
      const timeDecay = this.calculateTimeDecay(evidence.extractedAt);
      const verifiedBonus = evidence.verified ? 1.2 : 1.0;
      const sourceReliability =
        this.config.sourceReliability[evidence.sourceType]?.baseReliability ||
        0.5;

      const evidenceScore =
        evidence.confidence * timeDecay * verifiedBonus * sourceReliability;
      const weight =
        1 +
        Math.log10(
          1 +
            evidences.filter((e) => e.sourceType === evidence.sourceType)
              .length,
        );

      totalScore += evidenceScore * weight;
      totalWeight += weight;
    }

    const diversityBonus = Math.min(
      1 + (new Set(evidences.map((e) => e.sourceType)).size - 1) * 0.1,
      1.5,
    );
    const baseScore = totalWeight > 0 ? totalScore / totalWeight : 0;

    return Math.min(baseScore * diversityBonus, 1.0);
  }

  private calculateConsistencyScore(evidences: RelationEvidence[]): number {
    if (evidences.length <= 1) return 0.5;

    const sourceTypes = new Set(evidences.map((e) => e.sourceType));
    const diversityScore = Math.min(sourceTypes.size / 3, 1.0);

    const timeRange =
      Math.max(...evidences.map((e) => e.extractedAt.getTime())) -
      Math.min(...evidences.map((e) => e.extractedAt.getTime()));
    const timeRangeDays = timeRange / (1000 * 60 * 60 * 24);
    const timeConsistency = Math.min(timeRangeDays / 365, 1.0);

    const verifiedCount = evidences.filter((e) => e.verified).length;
    const verificationRatio = verifiedCount / evidences.length;

    return (
      diversityScore * 0.4 + timeConsistency * 0.3 + verificationRatio * 0.3
    );
  }

  private calculateRecencyScore(
    evidences: RelationEvidence[],
    metadata: RelationMetadata,
  ): number {
    if (evidences.length === 0) return 0;

    const latestEvidence = evidences.reduce((latest, current) =>
      current.extractedAt > latest.extractedAt ? current : latest,
    );

    const latestDecay = this.calculateTimeDecay(latestEvidence.extractedAt);
    const lastObservedDecay = this.calculateTimeDecay(metadata.lastObservedAt);

    return latestDecay * 0.6 + lastObservedDecay * 0.4;
  }

  private calculateSourceReliabilityScore(
    evidences: RelationEvidence[],
  ): number {
    if (evidences.length === 0) return 0.5;

    const sourceScores = evidences.map((evidence) => {
      const sourceConfig = this.config.sourceReliability[evidence.sourceType];
      if (!sourceConfig) return 0.5;

      const timeDecay = this.calculateTimeDecay(evidence.extractedAt);
      const verifiedBonus = evidence.verified ? 1.1 : 1.0;

      return sourceConfig.baseReliability * timeDecay * verifiedBonus;
    });

    const weightedAverage =
      sourceScores.reduce((a, b) => a + b, 0) / sourceScores.length;
    const maxScore = Math.max(...sourceScores);

    return weightedAverage * 0.7 + maxScore * 0.3;
  }

  private calculateCrossValidationScore(evidences: RelationEvidence[]): number {
    if (evidences.length < 2) return 0.3;

    const sourceTypeGroups = new Map<string, RelationEvidence[]>();
    for (const evidence of evidences) {
      if (!sourceTypeGroups.has(evidence.sourceType)) {
        sourceTypeGroups.set(evidence.sourceType, []);
      }
      sourceTypeGroups.get(evidence.sourceType)!.push(evidence);
    }

    const groupCount = sourceTypeGroups.size;
    if (groupCount < 2) return 0.4;

    let crossValidationScore = 0;
    const groupKeys = Array.from(sourceTypeGroups.keys());

    for (let i = 0; i < groupKeys.length; i++) {
      for (let j = i + 1; j < groupKeys.length; j++) {
        const group1 = sourceTypeGroups.get(groupKeys[i])!;
        const group2 = sourceTypeGroups.get(groupKeys[j])!;

        const avgConfidence1 =
          group1.reduce((sum, e) => sum + e.confidence, 0) / group1.length;
        const avgConfidence2 =
          group2.reduce((sum, e) => sum + e.confidence, 0) / group2.length;

        const agreement = 1 - Math.abs(avgConfidence1 - avgConfidence2);
        crossValidationScore += agreement;
      }
    }

    const totalPairs = (groupCount * (groupCount - 1)) / 2;
    crossValidationScore /= totalPairs;

    const groupDiversityBonus = Math.min((groupCount - 1) * 0.15, 0.3);

    return Math.min(crossValidationScore + groupDiversityBonus, 1.0);
  }

  calculateConfidence(
    evidences: RelationEvidence[],
    metadata: RelationMetadata,
  ): RelationConfidenceScore {
    const evidenceScore = this.calculateEvidenceScore(evidences);
    const consistencyScore = this.calculateConsistencyScore(evidences);
    const recencyScore = this.calculateRecencyScore(evidences, metadata);
    const sourceReliabilityScore =
      this.calculateSourceReliabilityScore(evidences);
    const crossValidationScore = this.calculateCrossValidationScore(evidences);

    const overall =
      evidenceScore * this.config.weights.evidence +
      consistencyScore * this.config.weights.consistency +
      recencyScore * this.config.weights.recency +
      sourceReliabilityScore * this.config.weights.sourceReliability +
      crossValidationScore * this.config.weights.crossValidation;

    return {
      overall: Math.min(overall, 1.0),
      evidenceScore,
      consistencyScore,
      recencyScore,
      sourceReliabilityScore,
      crossValidationScore,
      breakdown: {
        evidence: {
          score: evidenceScore,
          weight: this.config.weights.evidence,
          description: "基于证据数量、质量和多样性的评分",
        },
        consistency: {
          score: consistencyScore,
          weight: this.config.weights.consistency,
          description: "基于证据来源多样性和时间一致性的评分",
        },
        recency: {
          score: recencyScore,
          weight: this.config.weights.recency,
          description: "基于证据新鲜度的时间衰减评分",
        },
        sourceReliability: {
          score: sourceReliabilityScore,
          weight: this.config.weights.sourceReliability,
          description: "基于数据源可靠性的评分",
        },
        crossValidation: {
          score: crossValidationScore,
          weight: this.config.weights.crossValidation,
          description: "基于不同来源交叉验证的评分",
        },
      },
    };
  }

  createRelation(
    sourceEntityId: string,
    sourceEntityType: ScoredRelation["sourceEntityType"],
    targetEntityId: string,
    targetEntityType: ScoredRelation["targetEntityType"],
    relationType: string,
    evidences: RelationEvidence[],
    properties: Record<string, any> = {},
    startDate?: Date,
    endDate?: Date,
  ): ScoredRelation {
    const now = new Date();
    const metadata: RelationMetadata = {
      firstObservedAt:
        evidences.length > 0
          ? new Date(Math.min(...evidences.map((e) => e.extractedAt.getTime())))
          : now,
      lastObservedAt:
        evidences.length > 0
          ? new Date(Math.max(...evidences.map((e) => e.extractedAt.getTime())))
          : now,
      observationCount: evidences.length,
      verificationStatus: evidences.some((e) => e.verified)
        ? evidences.every((e) => e.verified)
          ? "verified"
          : "pending"
        : "unverified",
      tags: [relationType, sourceEntityType, targetEntityType],
      notes: undefined,
    };

    const confidence = this.calculateConfidence(evidences, metadata);

    return {
      id: uuidv4(),
      sourceEntityId,
      sourceEntityType,
      targetEntityId,
      targetEntityType,
      relationType,
      confidence,
      evidences,
      metadata,
      properties,
      active: confidence.overall >= this.config.thresholds.lowConfidence,
      startDate,
      endDate,
    };
  }

  addEvidence(
    relation: ScoredRelation,
    newEvidence: RelationEvidence,
  ): ScoredRelation {
    const updatedEvidences = [...relation.evidences, newEvidence];

    const updatedMetadata: RelationMetadata = {
      ...relation.metadata,
      lastObservedAt: new Date(
        Math.max(
          relation.metadata.lastObservedAt.getTime(),
          newEvidence.extractedAt.getTime(),
        ),
      ),
      observationCount: updatedEvidences.length,
      verificationStatus: updatedEvidences.some((e) => e.verified)
        ? updatedEvidences.every((e) => e.verified)
          ? "verified"
          : "pending"
        : "unverified",
    };

    const updatedConfidence = this.calculateConfidence(
      updatedEvidences,
      updatedMetadata,
    );

    return {
      ...relation,
      evidences: updatedEvidences,
      metadata: updatedMetadata,
      confidence: updatedConfidence,
      active: updatedConfidence.overall >= this.config.thresholds.lowConfidence,
    };
  }

  verifyEvidence(
    relation: ScoredRelation,
    evidenceId: string,
    verifiedBy: string,
  ): ScoredRelation {
    const updatedEvidences = relation.evidences.map((evidence) =>
      evidence.id === evidenceId
        ? { ...evidence, verified: true, verifiedBy, verifiedAt: new Date() }
        : evidence,
    );

    const updatedMetadata: RelationMetadata = {
      ...relation.metadata,
      verificationStatus: updatedEvidences.every((e) => e.verified)
        ? "verified"
        : "pending",
      lastVerifiedAt: new Date(),
    };

    const updatedConfidence = this.calculateConfidence(
      updatedEvidences,
      updatedMetadata,
    );

    return {
      ...relation,
      evidences: updatedEvidences,
      metadata: updatedMetadata,
      confidence: updatedConfidence,
      active: updatedConfidence.overall >= this.config.thresholds.lowConfidence,
    };
  }

  getConfidenceLevel(score: number): "high" | "medium" | "low" | "very_low" {
    if (score >= this.config.thresholds.highConfidence) return "high";
    if (score >= this.config.thresholds.mediumConfidence) return "medium";
    if (score >= this.config.thresholds.lowConfidence) return "low";
    return "very_low";
  }

  getRelationType(relationTypeId: string) {
    return RELATION_TYPES[relationTypeId];
  }

  getAllRelationTypes() {
    return Object.values(RELATION_TYPES);
  }
}
