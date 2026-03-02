import type { Phase } from "../../shared/schema";

export type SourceMaterialType = "paper" | "report" | "regulatory" | "other";

export type RetrievalQueryIntent =
  | "company_overview"
  | "pipeline_trial"
  | "indication_epidemiology"
  | "indication_treatment"
  | "indication_pricing"
  | "other";

export type RetrievalQuery = {
  id: string;
  query: string;
  intent: RetrievalQueryIntent;
  pipelineName?: string;
  indicationName?: string;
};

export type SourceMaterial = {
  title: string;
  provider?: string;
  sourceRef: string;
  sourceType: SourceMaterialType;
  confidence: number;
  content: string;
  publishedYear?: number;
  queryId?: string;
  queryIntent?: RetrievalQueryIntent;
  pipelineName?: string;
  indicationName?: string;
  requestPreview?: string;
  responsePreview?: string;
  retrievedAt?: string;
  requestSnapshot?: unknown;
  responseSnapshot?: unknown;
};

export type PipelineDraft = {
  name: string;
  indications: Array<{
    name: string;
    phase: Phase;
    params: {
      target_patients?: number;
      price_per_patient?: number;
      peak_market_share?: number;
      pos_p1?: number;
      pos_p2?: number;
      pos_p3?: number;
      pos_nda?: number;
      cost_p1?: number;
      cost_p2?: number;
      cost_p3?: number;
      cost_nda?: number;
    };
    ai_analysis?: {
      summary: string;
      confidence: number;
      source: string;
      reasoning: string;
    };
  }>;
};

export type CompanyAnalysisDraft = {
  company_name: string;
  summary: string;
  financials: {
    cash_equivalents: number;
    total_debt: number;
    shares_outstanding: number;
  };
  platform: {
    value: number;
    description: string;
    valuation_method?: string;
    reference_range?: string;
  };
  pipelines: PipelineDraft[];
};

export type ModelExtraction = {
  provider: string;
  confidence: number;
  draft: CompanyAnalysisDraft;
  reasoning: string;
  requestPreview?: string;
  rawOutput?: string;
  repairedOutput?: string;
  parseStatus?: "parsed" | "repaired";
  requestSnapshot?: unknown;
  responseSnapshot?: unknown;
};

export type ModelPromptPreview = {
  provider: string;
  model?: string;
  endpoint?: string;
  system_prompt: string;
  user_prompt: string;
  prompt_scope?: {
    focus: string;
    sections: string[];
    constraints: string[];
  };
  source_list: Array<{
    title: string;
    provider?: string;
    source_ref: string;
    source_type: SourceMaterialType;
    published_year?: number;
    query_id?: string;
    query_intent?: RetrievalQueryIntent;
    pipeline_name?: string;
    indication_name?: string;
    content_preview: string;
  }>;
};

export interface SourceProvider {
  name: string;
  collect(args: {
    companyName: string;
    maxItems: number;
    queries?: RetrievalQuery[];
  }): Promise<SourceMaterial[]>;
}

export interface ModelProvider {
  name: string;
  extract(args: {
    companyName: string;
    materials: SourceMaterial[];
  }): Promise<ModelExtraction>;
  complete?(args: {
    prompt: string;
    maxTokens?: number;
    temperature?: number;
  }): Promise<{ text: string }>;
  getPromptPreview?(args: {
    companyName: string;
    materials: SourceMaterial[];
  }): ModelPromptPreview;
}
