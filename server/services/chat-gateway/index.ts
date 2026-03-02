import prisma from "../../db/prisma";
import { getDefaultProvider } from "../../providers/modelProviders";

export type AgentType = "valuation" | "analysis" | "knowledge" | "extraction" | "research";

export interface AgentRequest {
  type: AgentType;
  input: Record<string, any>;
  context?: Record<string, any>;
}

export interface AgentResponse {
  type: AgentType;
  output: Record<string, any>;
  citations?: string[];
  confidence?: number;
  processingTimeMs?: number;
}

const AGENT_HANDLERS: Record<AgentType, (input: Record<string, any>, context?: Record<string, any>) => Promise<any>> = {
  valuation: async (input) => {
    const { company_name, region } = input;
    return {
      result: "valuation_placeholder",
      companyName: company_name,
      region,
      estimated: Math.random() * 1000000000,
    };
  },

  analysis: async (input) => {
    const { company_name } = input;
    return {
      result: "analysis_placeholder",
      companyName: company_name,
      summary: "Analysis completed",
    };
  },

  knowledge: async (input) => {
    const { query } = input;
    const provider = getDefaultProvider();
    
    try {
      if (!provider.complete) {
        return {
          answer: "Knowledge provider does not support completion.",
          query,
        };
      }

      const response = await provider.complete({
        prompt: `Answer the following question about biotech/pharma: ${query}\n\nProvide a detailed answer.`,
        maxTokens: 500,
        temperature: 0.7,
      });
      
      return {
        answer: response.text,
        query,
      };
    } catch (error) {
      return {
        answer: "Unable to process query at this time.",
        query,
        error: error instanceof Error ? error.message : "Unknown error",
      };
    }
  },

  extraction: async (input) => {
    const { text } = input;
    return {
      entities: [],
      relations: [],
      sourceText: text.slice(0, 500),
    };
  },

  research: async (input) => {
    const { topic } = input;
    return {
      topic,
      results: [],
      summary: "Research completed",
    };
  },
};

export class ChatGateway {
  private tenantId: string;

  constructor(tenantId: string) {
    this.tenantId = tenantId;
  }

  async processRequest(request: AgentRequest): Promise<AgentResponse> {
    const startTime = Date.now();

    const handler = AGENT_HANDLERS[request.type];
    if (!handler) {
      throw new Error(`Unknown agent type: ${request.type}`);
    }

    try {
      const output = await handler(request.input, request.context);
      
      return {
        type: request.type,
        output,
        processingTimeMs: Date.now() - startTime,
      };
    } catch (error) {
      return {
        type: request.type,
        output: {
          error: error instanceof Error ? error.message : "Unknown error",
        },
        processingTimeMs: Date.now() - startTime,
      };
    }
  }

  async processNaturalLanguage(input: string): Promise<AgentResponse> {
    const classification = this.classifyIntent(input);
    
    const request: AgentRequest = {
      type: classification.type,
      input: classification.input,
    };

    return this.processRequest(request);
  }

  private classifyIntent(input: string): { type: AgentType; input: Record<string, any> } {
    const lowerInput = input.toLowerCase();

    if (lowerInput.includes("估值") || lowerInput.includes("valuation") || lowerInput.includes("值多少钱")) {
      const companyMatch = input.match(/(?:公司|企业|company)[:\s]*([^\s，。,]+)/);
      return {
        type: "valuation",
        input: {
          company_name: companyMatch ? companyMatch[1] : input,
          region: "CN",
        },
      };
    }

    if (lowerInput.includes("分析") || lowerInput.includes("analysis") || lowerInput.includes("分析一下")) {
      const companyMatch = input.match(/(?:公司|企业|company)[:\s]*([^\s，。,]+)/);
      return {
        type: "analysis",
        input: {
          company_name: companyMatch ? companyMatch[1] : input,
        },
      };
    }

    if (lowerInput.includes("知识") || lowerInput.includes("knowledge") || lowerInput.includes("什么是") || lowerInput.includes("?")) {
      return {
        type: "knowledge",
        input: {
          query: input,
        },
      };
    }

    if (lowerInput.includes("抽取") || lowerInput.includes("extract") || lowerInput.includes("提取")) {
      return {
        type: "extraction",
        input: {
          text: input,
        },
      };
    }

    return {
      type: "knowledge",
      input: {
        query: input,
      },
    };
  }

  listSupportedAgents(): { type: AgentType; description: string; keywords: string[] }[] {
    return [
      {
        type: "valuation",
        description: "Company valuation estimation",
        keywords: ["估值", "valuation", "值多少钱", "estimate"],
      },
      {
        type: "analysis",
        description: "Company analysis",
        keywords: ["分析", "analysis", "分析一下"],
      },
      {
        type: "knowledge",
        description: "Knowledge Q&A",
        keywords: ["知识", "knowledge", "什么是", "?"],
      },
      {
        type: "extraction",
        description: "Entity extraction",
        keywords: ["抽取", "extract", "提取"],
      },
      {
        type: "research",
        description: "Research topic",
        keywords: ["研究", "research", "调研"],
      },
    ];
  }
}

export const chatGateway = {
  create: (tenantId: string) => new ChatGateway(tenantId),
};
