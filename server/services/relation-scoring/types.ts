export interface RelationType {
  id: string;
  name: string;
  displayName: string;
  description: string;
  category:
    | "ownership"
    | "partnership"
    | "development"
    | "financial"
    | "clinical";
  weight: number;
  isDirected: boolean;
  inverseType?: string;
  validFrom: string;
  validTo?: string;
}

export interface RelationEvidence {
  id: string;
  sourceType: "document" | "article" | "api" | "user_input" | "external_db";
  sourceId: string;
  sourceUrl?: string;
  content: string;
  confidence: number;
  extractedAt: Date;
  verified?: boolean;
  verifiedBy?: string;
  verifiedAt?: Date;
}

export interface RelationConfidenceScore {
  overall: number;
  evidenceScore: number;
  consistencyScore: number;
  recencyScore: number;
  sourceReliabilityScore: number;
  crossValidationScore: number;
  breakdown: {
    evidence: { score: number; weight: number; description: string };
    consistency: { score: number; weight: number; description: string };
    recency: { score: number; weight: number; description: string };
    sourceReliability: { score: number; weight: number; description: string };
    crossValidation: { score: number; weight: number; description: string };
  };
}

export interface RelationMetadata {
  firstObservedAt: Date;
  lastObservedAt: Date;
  observationCount: number;
  lastVerifiedAt?: Date;
  verificationStatus: "unverified" | "pending" | "verified" | "disputed";
  tags: string[];
  notes?: string;
}

export interface ScoredRelation {
  id: string;
  sourceEntityId: string;
  sourceEntityType: "company" | "drug" | "clinicalTrial" | "transaction";
  targetEntityId: string;
  targetEntityType: "company" | "drug" | "clinicalTrial" | "transaction";
  relationType: string;
  confidence: RelationConfidenceScore;
  evidences: RelationEvidence[];
  metadata: RelationMetadata;
  properties: Record<string, any>;
  active: boolean;
  startDate?: Date;
  endDate?: Date;
}

export interface SourceReliabilityConfig {
  [sourceType: string]: {
    baseReliability: number;
    decayRate: number;
    maxAgeDays: number;
  };
}

export interface ScoringConfig {
  weights: {
    evidence: number;
    consistency: number;
    recency: number;
    sourceReliability: number;
    crossValidation: number;
  };
  sourceReliability: SourceReliabilityConfig;
  thresholds: {
    highConfidence: number;
    mediumConfidence: number;
    lowConfidence: number;
  };
  timeDecay: {
    halfLifeDays: number;
    minScore: number;
  };
}

export const RELATION_TYPES: Record<string, RelationType> = {
  develops: {
    id: "develops",
    name: "develops",
    displayName: "开发",
    description: "公司开发药物",
    category: "development",
    weight: 1.0,
    isDirected: true,
    inverseType: "developed_by",
    validFrom: "2020-01-01",
  },
  developed_by: {
    id: "developed_by",
    name: "developed_by",
    displayName: "由...开发",
    description: "药物由公司开发",
    category: "development",
    weight: 1.0,
    isDirected: true,
    inverseType: "develops",
    validFrom: "2020-01-01",
  },
  sponsors: {
    id: "sponsors",
    name: "sponsors",
    displayName: "申办",
    description: "公司申办临床试验",
    category: "clinical",
    weight: 0.9,
    isDirected: true,
    inverseType: "sponsored_by",
    validFrom: "2020-01-01",
  },
  sponsored_by: {
    id: "sponsored_by",
    name: "sponsored_by",
    displayName: "由...申办",
    description: "临床试验由公司申办",
    category: "clinical",
    weight: 0.9,
    isDirected: true,
    inverseType: "sponsors",
    validFrom: "2020-01-01",
  },
  buys: {
    id: "buys",
    name: "buys",
    displayName: "收购",
    description: "公司收购资产/药物",
    category: "financial",
    weight: 1.0,
    isDirected: true,
    inverseType: "sold_to",
    validFrom: "2020-01-01",
  },
  sold_to: {
    id: "sold_to",
    name: "sold_to",
    displayName: "出售给",
    description: "资产/药物出售给公司",
    category: "financial",
    weight: 1.0,
    isDirected: true,
    inverseType: "buys",
    validFrom: "2020-01-01",
  },
  licenses: {
    id: "licenses",
    name: "licenses",
    displayName: "授权",
    description: "公司授权药物",
    category: "partnership",
    weight: 0.85,
    isDirected: true,
    inverseType: "licensed_from",
    validFrom: "2020-01-01",
  },
  licensed_from: {
    id: "licensed_from",
    name: "licensed_from",
    displayName: "从...获得授权",
    description: "从公司获得药物授权",
    category: "partnership",
    weight: 0.85,
    isDirected: true,
    inverseType: "licenses",
    validFrom: "2020-01-01",
  },
  collaborates_with: {
    id: "collaborates_with",
    name: "collaborates_with",
    displayName: "合作",
    description: "公司与其他公司合作",
    category: "partnership",
    weight: 0.8,
    isDirected: false,
    validFrom: "2020-01-01",
  },
  invests_in: {
    id: "invests_in",
    name: "invests_in",
    displayName: "投资",
    description: "公司投资其他公司",
    category: "financial",
    weight: 0.75,
    isDirected: true,
    inverseType: "received_investment_from",
    validFrom: "2020-01-01",
  },
  received_investment_from: {
    id: "received_investment_from",
    name: "received_investment_from",
    displayName: "收到投资",
    description: "公司收到其他公司投资",
    category: "financial",
    weight: 0.75,
    isDirected: true,
    inverseType: "invests_in",
    validFrom: "2020-01-01",
  },
  tests: {
    id: "tests",
    name: "tests",
    displayName: "测试",
    description: "药物用于临床试验",
    category: "clinical",
    weight: 0.95,
    isDirected: true,
    inverseType: "tested_with",
    validFrom: "2020-01-01",
  },
  tested_with: {
    id: "tested_with",
    name: "tested_with",
    displayName: "使用...测试",
    description: "临床试验使用药物",
    category: "clinical",
    weight: 0.95,
    isDirected: true,
    inverseType: "tests",
    validFrom: "2020-01-01",
  },
  involves: {
    id: "involves",
    name: "involves",
    displayName: "涉及",
    description: "交易涉及药物",
    category: "financial",
    weight: 0.8,
    isDirected: true,
    inverseType: "involved_in",
    validFrom: "2020-01-01",
  },
  involved_in: {
    id: "involved_in",
    name: "involved_in",
    displayName: "涉及在...中",
    description: "药物涉及在交易中",
    category: "financial",
    weight: 0.8,
    isDirected: true,
    inverseType: "involves",
    validFrom: "2020-01-01",
  },
};

export const DEFAULT_SCORING_CONFIG: ScoringConfig = {
  weights: {
    evidence: 0.35,
    consistency: 0.25,
    recency: 0.15,
    sourceReliability: 0.15,
    crossValidation: 0.1,
  },
  sourceReliability: {
    document: {
      baseReliability: 0.9,
      decayRate: 0.001,
      maxAgeDays: 3650,
    },
    article: {
      baseReliability: 0.75,
      decayRate: 0.002,
      maxAgeDays: 1825,
    },
    api: {
      baseReliability: 0.85,
      decayRate: 0.001,
      maxAgeDays: 730,
    },
    user_input: {
      baseReliability: 0.6,
      decayRate: 0.003,
      maxAgeDays: 365,
    },
    external_db: {
      baseReliability: 0.95,
      decayRate: 0.0005,
      maxAgeDays: 1825,
    },
  },
  thresholds: {
    highConfidence: 0.8,
    mediumConfidence: 0.6,
    lowConfidence: 0.4,
  },
  timeDecay: {
    halfLifeDays: 365,
    minScore: 0.3,
  },
};
