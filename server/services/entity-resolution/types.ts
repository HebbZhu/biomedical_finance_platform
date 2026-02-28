export interface EntityMatchCandidate {
  entityId: string;
  entityType: "company" | "drug" | "clinicalTrial" | "transaction";
  score: number;
  matchType: "exact" | "alias" | "fuzzy" | "structural" | "semantic";
  matchedField: string;
  confidence: number;
  anchorHits?: string[];
  matchReasons?: string[];
}

export interface EntityResolutionResult {
  primaryEntityId: string;
  primaryEntityType: "company" | "drug" | "clinicalTrial" | "transaction";
  candidates: EntityMatchCandidate[];
  resolutionStatus: "resolved" | "ambiguous" | "unresolved" | "merged";
  mergedEntity?: unknown;
  conflicts: string[];
  governance: EntityGovernance;
}

export interface EntityGovernance {
  stage: "auto_pass" | "llm_tool_review" | "manual_review";
  confidence: number;
  anchorHits: string[];
  needsHumanReview: boolean;
  reason: string[];
  reviewedBy?: string;
  reviewedAt?: string;
}

export interface CompanyAnchorInput {
  unifiedCode?: string;
  stockCode?: string;
  stockExchange?: string;
  officialWebsiteDomain?: string;
  region?: string;
}

export interface EntityMatchConfig {
  exactMatchThreshold: number;
  fuzzyMatchThreshold: number;
  aliasMatchWeight: number;
  structuralMatchWeight: number;
  semanticMatchWeight: number;
  enableFuzzyMatch: boolean;
  enableStructuralMatch: boolean;
  enableSemanticMatch: boolean;
  maxCandidates: number;
  ambiguityThreshold: number;
}

export const DEFAULT_MATCH_CONFIG: EntityMatchConfig = {
  exactMatchThreshold: 0.95,
  fuzzyMatchThreshold: 0.7,
  aliasMatchWeight: 0.85,
  structuralMatchWeight: 0.6,
  semanticMatchWeight: 0.75,
  enableFuzzyMatch: true,
  enableStructuralMatch: true,
  enableSemanticMatch: false,
  maxCandidates: 5,
  ambiguityThreshold: 0.85,
};

export interface DataQualityScore {
  completeness: number;
  consistency: number;
  accuracy: number;
  timeliness: number;
  uniqueness: number;
  overallScore: number;
  issues: string[];
  recommendations: string[];
}

export interface EntityDataQualityReport {
  entityId: string;
  entityType: string;
  qualityScore: DataQualityScore;
  lastAssessedAt: Date;
  assessmentVersion: string;
}

export interface ResolutionStrategy {
  name: string;
  priority: number;
  matchTypes: EntityMatchCandidate["matchType"][];
  apply: (input: EntityResolutionInput) => Promise<EntityResolutionResult>;
}

export interface EntityResolutionInput {
  entityType: "company" | "drug" | "clinicalTrial" | "transaction";
  primaryName: string;
  aliases?: string[];
  metadata?: Record<string, unknown>;
  context?: {
    tenantId?: string;
    userId?: string;
    sourceType?: string;
  };
}

export interface CanonicalEntity {
  id: string;
  type: string;
  canonicalName: string;
  normalizedName: string;
  aliases: string[];
  metadata: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
  version: number;
}

export interface ConflictResolution {
  strategy: "newest_wins" | "highest_confidence" | "manual" | "merge";
  resolvedField: string;
  resolvedValue: unknown;
  sourceValues: { source: string; value: unknown }[];
}
