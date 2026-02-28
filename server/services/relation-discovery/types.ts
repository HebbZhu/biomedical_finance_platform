export interface RelationCandidate {
  id: string;
  sourceEntityId: string;
  sourceEntityType: "company" | "drug" | "clinicalTrial" | "transaction";
  sourceEntityName: string;
  targetEntityId: string;
  targetEntityType: "company" | "drug" | "clinicalTrial" | "transaction";
  targetEntityName: string;
  relationType: string;
  confidence: number;
  evidence: {
    sourceType: "document" | "article" | "api" | "user_input" | "external_db";
    sourceId: string;
    sourceUrl?: string;
    content: string;
    extractedAt: Date;
    metadata: Record<string, any>;
  };
  properties: Record<string, any>;
  discoveryScore: {
    entityMatchScore: number;
    relationMatchScore: number;
    contextScore: number;
    coherenceScore: number;
    overall: number;
  };
  extractedFrom: {
    source: string;
    timestamp: Date;
    pipeline: string;
  };
}

export interface DiscoverySource {
  id: string;
  name: string;
  type: "document" | "article" | "api" | "database" | "csv" | "json";
  config: {
    url?: string;
    apiKey?: string;
    connectionString?: string;
    filePath?: string;
    frequency?: string;
  };
  status: "active" | "inactive" | "error";
  lastProcessedAt?: Date;
  errorMessage?: string;
  reliability: number;
}

export interface DiscoveryPipeline {
  id: string;
  name: string;
  description: string;
  sources: string[];
  extractors: string[];
  filters: {
    minConfidence: number;
    requiredEvidenceCount: number;
    supportedRelationTypes: string[];
    blacklistedEntities: string[];
  };
  postProcessors: string[];
  schedule: {
    type: "manual" | "scheduled" | "webhook";
    cronExpression?: string;
  };
  status: "active" | "paused" | "error";
  lastRunAt?: Date;
  nextRunAt?: Date;
  metrics: {
    totalDiscoveries: number;
    averageConfidence: number;
    processingTimeMs: number;
  };
}

export interface EntityMentions {
  id: string;
  entityType: "company" | "drug" | "clinicalTrial" | "transaction";
  name: string;
  aliases: string[];
  context: string;
  confidence: number;
  positions: Array<{
    start: number;
    end: number;
    text: string;
  }>;
  metadata: Record<string, any>;
}

export interface RelationPattern {
  id: string;
  relationType: string;
  patterns: Array<{
    type: "keyword" | "dependency" | "semantic";
    pattern: string;
    weight: number;
    examples: string[];
  }>;
  entityConstraints: {
    sourceEntityTypes: Array<
      "company" | "drug" | "clinicalTrial" | "transaction"
    >;
    targetEntityTypes: Array<
      "company" | "drug" | "clinicalTrial" | "transaction"
    >;
  };
  confidenceThreshold: number;
  languages: string[];
  validFrom: Date;
  validTo?: Date;
}

export interface DiscoveryResult {
  success: boolean;
  candidates: RelationCandidate[];
  metadata: {
    sourceId: string;
    pipelineId: string;
    processingTimeMs: number;
    entitiesFound: number;
    relationsFound: number;
    filteredOut: number;
    timestamp: Date;
  };
  errors: string[];
  warnings: string[];
}

export interface ExtractionConfig {
  entityTypes: Array<"company" | "drug" | "clinicalTrial" | "transaction">;
  relationTypes: string[];
  confidenceThreshold: number;
  contextWindowSize: number;
  enableCoreferenceResolution: boolean;
  enableNegationDetection: boolean;
  enableTemporalExtraction: boolean;
  language: string;
  maxCandidates: number;
  timeoutMs: number;
}

export interface EntityLinkingResult {
  entityId: string;
  entityType: "company" | "drug" | "clinicalTrial" | "transaction";
  confidence: number;
  matchedName: string;
  aliases: string[];
  metadata: Record<string, any>;
}

export const DEFAULT_EXTRACTION_CONFIG: ExtractionConfig = {
  entityTypes: ["company", "drug", "clinicalTrial", "transaction"],
  relationTypes: [
    "develops",
    "sponsors",
    "buys",
    "licenses",
    "collaborates_with",
    "invests_in",
    "tests",
    "involves",
  ],
  confidenceThreshold: 0.6,
  contextWindowSize: 300,
  enableCoreferenceResolution: true,
  enableNegationDetection: true,
  enableTemporalExtraction: true,
  language: "zh",
  maxCandidates: 100,
  timeoutMs: 30000,
};

export const RELATION_PATTERNS: RelationPattern[] = [
  {
    id: "develops-1",
    relationType: "develops",
    patterns: [
      {
        type: "keyword",
        pattern: "开发|研发|研制|develop|research|create",
        weight: 0.8,
        examples: ["公司A开发了药物B", "Company A develops Drug B"],
      },
      {
        type: "keyword",
        pattern: "正在开发|正在研发",
        weight: 0.7,
        examples: ["公司A正在开发新药"],
      },
      {
        type: "semantic",
        pattern: "专注于|致力于|focus on|dedicated to",
        weight: 0.6,
        examples: ["公司A专注于抗癌药物的研发"],
      },
    ],
    entityConstraints: {
      sourceEntityTypes: ["company"],
      targetEntityTypes: ["drug"],
    },
    confidenceThreshold: 0.7,
    languages: ["zh", "en"],
    validFrom: new Date("2020-01-01"),
  },
  {
    id: "sponsors-1",
    relationType: "sponsors",
    patterns: [
      {
        type: "keyword",
        pattern: "申办|赞助|主办|sponsor|host|organize",
        weight: 0.9,
        examples: ["公司A申办了临床试验B"],
      },
      {
        type: "keyword",
        pattern: "资助|fund|finance",
        weight: 0.7,
        examples: ["公司A资助了临床试验B"],
      },
    ],
    entityConstraints: {
      sourceEntityTypes: ["company"],
      targetEntityTypes: ["clinicalTrial"],
    },
    confidenceThreshold: 0.75,
    languages: ["zh", "en"],
    validFrom: new Date("2020-01-01"),
  },
  {
    id: "buys-1",
    relationType: "buys",
    patterns: [
      {
        type: "keyword",
        pattern: "收购|并购|购买|acquire|purchase|buy",
        weight: 0.95,
        examples: ["公司A收购了公司B"],
      },
      {
        type: "keyword",
        pattern: "以.*价格收购|acquire for.*price",
        weight: 0.9,
        examples: ["公司A以10亿美元收购了公司B"],
      },
    ],
    entityConstraints: {
      sourceEntityTypes: ["company"],
      targetEntityTypes: ["company", "drug"],
    },
    confidenceThreshold: 0.8,
    languages: ["zh", "en"],
    validFrom: new Date("2020-01-01"),
  },
  {
    id: "licenses-1",
    relationType: "licenses",
    patterns: [
      {
        type: "keyword",
        pattern: "授权|许可|license|out-license|in-license",
        weight: 0.85,
        examples: ["公司A授权公司B使用技术"],
      },
      {
        type: "keyword",
        pattern: "获得授权|获得许可|license from",
        weight: 0.8,
        examples: ["公司B从公司A获得授权"],
      },
    ],
    entityConstraints: {
      sourceEntityTypes: ["company"],
      targetEntityTypes: ["company", "drug"],
    },
    confidenceThreshold: 0.75,
    languages: ["zh", "en"],
    validFrom: new Date("2020-01-01"),
  },
  {
    id: "collaborates_with-1",
    relationType: "collaborates_with",
    patterns: [
      {
        type: "keyword",
        pattern: "合作|协作|collaborate|partner|work with",
        weight: 0.8,
        examples: ["公司A与公司B合作开发药物"],
      },
      {
        type: "keyword",
        pattern: "结成|建立.*合作|form.*partnership|establish.*collaboration",
        weight: 0.75,
        examples: ["公司A与公司B结成战略合作伙伴"],
      },
    ],
    entityConstraints: {
      sourceEntityTypes: ["company"],
      targetEntityTypes: ["company"],
    },
    confidenceThreshold: 0.7,
    languages: ["zh", "en"],
    validFrom: new Date("2020-01-01"),
  },
  {
    id: "invests_in-1",
    relationType: "invests_in",
    patterns: [
      {
        type: "keyword",
        pattern: "投资|注资|invest|fund|finance",
        weight: 0.85,
        examples: ["公司A投资了公司B"],
      },
      {
        type: "keyword",
        pattern: "获得投资|received investment from",
        weight: 0.8,
        examples: ["公司B获得公司A的投资"],
      },
    ],
    entityConstraints: {
      sourceEntityTypes: ["company"],
      targetEntityTypes: ["company"],
    },
    confidenceThreshold: 0.75,
    languages: ["zh", "en"],
    validFrom: new Date("2020-01-01"),
  },
];
