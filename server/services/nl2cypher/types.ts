export interface QueryIntent {
  type:
    | "path_query"
    | "subgraph_query"
    | "entity_search"
    | "overview_query"
    | "relation_query";
  entities: EntityReference[];
  relations: RelationReference[];
  filters: QueryFilter[];
  parameters: QueryParameters;
  confidence: number;
}

export interface EntityReference {
  name: string;
  type: "company" | "drug" | "clinicalTrial" | "transaction" | "unknown";
  aliases: string[];
  entityId?: string;
}

export interface RelationReference {
  type:
    | "develops"
    | "sponsors"
    | "buys"
    | "sells"
    | "licenses"
    | "collaborates"
    | "invests"
    | "unknown";
  source?: EntityReference;
  target?: EntityReference;
  direction: "forward" | "backward" | "bidirectional";
}

export interface QueryFilter {
  field: string;
  operator:
    | "equals"
    | "contains"
    | "greater_than"
    | "less_than"
    | "in"
    | "not_in";
  value: any;
}

export interface QueryParameters {
  maxDepth?: number;
  limit?: number;
  includeMetadata?: boolean;
  timeRange?: {
    start?: Date;
    end?: Date;
  };
}

export interface NL2CypherResult {
  success: boolean;
  intent?: QueryIntent;
  cypherQuery?: string;
  explanation?: string;
  errors: string[];
  warnings: string[];
}

export const ENTITY_TYPE_KEYWORDS: Record<string, string[]> = {
  company: [
    "公司",
    "企业",
    "集团",
    "药厂",
    "biotech",
    "制药",
    "company",
    "corporation",
    "firm",
  ],
  drug: [
    "药物",
    "药品",
    "靶点",
    "化合物",
    "drug",
    "medicine",
    "compound",
    "target",
    "molecule",
  ],
  clinicalTrial: [
    "临床试验",
    "临床",
    "试验",
    "clinical trial",
    "trial",
    "study",
  ],
  transaction: [
    "交易",
    "并购",
    "收购",
    "投资",
    "合作",
    "授权",
    "transaction",
    "acquisition",
    "merger",
    "investment",
    "collaboration",
    "license",
  ],
};

export const RELATION_TYPE_KEYWORDS: Record<string, string[]> = {
  develops: ["开发", "研发", "研制", "develop", "research", "create"],
  sponsors: ["申办", "赞助", "主办", "sponsor", "host", "organize"],
  buys: ["购买", "收购", "buy", "acquire", "purchase"],
  sells: ["出售", "售卖", "sell", "offer"],
  licenses: ["授权", "许可", "license", "out-license", "in-license"],
  collaborates: ["合作", "协作", "collaborate", "partner", "work with"],
  invests: ["投资", "注资", "invest", "fund", "finance"],
};

export const QUERY_TYPE_KEYWORDS: Record<string, string[]> = {
  path_query: [
    "路径",
    "关系",
    "连接",
    "关联",
    "path",
    "relation",
    "connection",
    "link",
    "how are",
    "related to",
  ],
  subgraph_query: [
    "周围",
    "附近",
    "网络",
    "子图",
    "subgraph",
    "neighborhood",
    "around",
    "surrounding",
  ],
  entity_search: [
    "找",
    "搜索",
    "查找",
    "search",
    "find",
    "look for",
    "what is",
    "who is",
  ],
  overview_query: [
    "概览",
    "统计",
    "有多少",
    "overview",
    "statistics",
    "count",
    "how many",
  ],
  relation_query: [
    "哪些",
    "什么",
    "who",
    "which",
    "what companies",
    "what drugs",
  ],
};
