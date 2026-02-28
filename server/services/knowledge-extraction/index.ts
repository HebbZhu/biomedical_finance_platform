import prisma from "../../db/prisma";
import { modelProviders } from "../providers/modelProviders";

export interface ExtractedEntity {
  type: "company" | "drug" | "target" | "indication" | "clinical_trial" | "transaction";
  name: string;
  normalizedName: string;
  properties: Record<string, any>;
  confidence: number;
  sourceText: string;
}

export interface OntologyConstraint {
  entityType: string;
  requiredProperties: string[];
  propertyTypes: Record<string, "string" | "number" | "date" | "array">;
  relationships: {
    type: string;
    targetTypes: string[];
    cardinality: "one" | "many";
  }[];
}

const DRUG_ONTOLOGY: OntologyConstraint = {
  entityType: "drug",
  requiredProperties: ["standardName", "drugType"],
  propertyTypes: {
    standardName: "string",
    drugType: "string",
    aliases: "array",
    targets: "array",
    indications: "array",
  },
  relationships: [
    { type: "developed_by", targetTypes: ["company"], cardinality: "many" },
    { type: "has_target", targetTypes: ["target"], cardinality: "many" },
    { type: "treats", targetTypes: ["indication"], cardinality: "many" },
  ],
};

const COMPANY_ONTOLOGY: OntologyConstraint = {
  entityType: "company",
  requiredProperties: ["name"],
  propertyTypes: {
    name: "string",
    stockCode: "string",
    unifiedCode: "string",
    industry: "string",
    region: "string",
    companyStatus: "string",
  },
  relationships: [
    { type: "has_drug", targetTypes: ["drug"], cardinality: "many" },
    { type: "has_trial", targetTypes: ["clinical_trial"], cardinality: "many" },
    { type: "participates_in", targetTypes: ["transaction"], cardinality: "many" },
  ],
};

const ONTOLOGY_MAP: Record<string, OntologyConstraint> = {
  drug: DRUG_ONTOLOGY,
  company: COMPANY_ONTOLOGY,
};

export class KnowledgeExtractionEngine {
  private tenantId: string;
  private llmProvider: any;

  constructor(tenantId: string) {
    this.tenantId = tenantId;
    this.llmProvider = modelProviders.getDefaultProvider();
  }

  async extractEntitiesFromText(text: string): Promise<ExtractedEntity[]> {
    const prompt = this.buildExtractionPrompt(text);
    
    try {
      const response = await this.llmProvider.complete({
        prompt,
        maxTokens: 2000,
        temperature: 0.1,
      });

      const extracted = this.parseLLMResponse(response.text);
      return this.applyOntologyConstraints(extracted);
    } catch (error) {
      console.error("LLM extraction failed:", error);
      return [];
    }
  }

  async extractEntitiesFromDocument(documentId: string): Promise<ExtractedEntity[]> {
    const document = await prisma.document.findFirst({
      where: { id: documentId, tenantId: this.tenantId },
    });

    if (!document) {
      throw new Error(`Document not found: ${documentId}`);
    }

    const snippets = await prisma.documentSnippet.findMany({
      where: { documentId },
      orderBy: { createdAt: "desc" },
      take: 50,
    });

    const allEntities: ExtractedEntity[] = [];

    for (const snippet of snippets) {
      const entities = await this.extractEntitiesFromText(snippet.content);
      allEntities.push(...entities.map(e => ({
        ...e,
        properties: { ...e.properties, documentId, snippetId: snippet.id },
      })));
    }

    return this.deduplicateEntities(allEntities);
  }

  async extractEntitiesFromArticles(articleIds: string[]): Promise<ExtractedEntity[]> {
    const articles = await prisma.article.findMany({
      where: {
        id: { in: articleIds },
        tenantId: this.tenantId,
      },
    });

    const allEntities: ExtractedEntity[] = [];

    for (const article of articles) {
      const text = `${article.title} ${article.content || ""}`.slice(0, 10000);
      const entities = await this.extractEntitiesFromText(text);
      allEntities.push(...entities.map(e => ({
        ...e,
        properties: { ...e.properties, articleId: article.id },
      })));
    }

    return this.deduplicateEntities(allEntities);
  }

  async batchExtractAndStore(texts: string[]): Promise<number> {
    let storedCount = 0;

    for (const text of texts) {
      const entities = await this.extractEntitiesFromText(text);
      
      for (const entity of entities) {
        const stored = await this.storeExtractedEntity(entity);
        if (stored) storedCount++;
      }
    }

    return storedCount;
  }

  getOntologyConstraint(entityType: string): OntologyConstraint | undefined {
    return ONTOLOGY_MAP[entityType];
  }

  listSupportedEntityTypes(): string[] {
    return Object.keys(ONTOLOGY_MAP);
  }

  private buildExtractionPrompt(text: string): string {
    return `You are a biomedical entity extraction system. Extract structured entities from the following text.

Extract the following entity types with their properties:
1. company: name, stockCode, unifiedCode, industry, region, companyStatus
2. drug: standardName, drugType, aliases, targets, indications
3. target: name, type, function
4. indication: name, category, therapeuticArea
5. clinical_trial: trialId, phase, status, indication
6. transaction: transactionType, value, parties, announcementDate

Return JSON array of entities with this format:
{
  "type": "company|drug|target|indication|clinical_trial|transaction",
  "name": "entity name",
  "normalizedName": "normalized name",
  "properties": {"key": "value"},
  "confidence": 0.0-1.0,
  "sourceText": "original text snippet"
}

Text to analyze:
${text}

JSON output:`;
  }

  private parseLLMResponse(response: string): ExtractedEntity[] {
    try {
      const jsonMatch = response.match(/\[[\s\S]*\]/);
      if (!jsonMatch) return [];
      
      const parsed = JSON.parse(jsonMatch[0]);
      return parsed.map((item: any) => ({
        type: item.type,
        name: item.name,
        normalizedName: item.normalizedName || this.normalizeName(item.name),
        properties: item.properties || {},
        confidence: item.confidence || 0.5,
        sourceText: item.sourceText || "",
      }));
    } catch (error) {
      console.error("Failed to parse LLM response:", error);
      return [];
    }
  }

  private applyOntologyConstraints(entities: ExtractedEntity[]): ExtractedEntity[] {
    return entities.map(entity => {
      const ontology = ONTOLOGY_MAP[entity.type];
      if (!ontology) return entity;

      const validatedProperties: Record<string, any> = {};
      
      for (const prop of ontology.requiredProperties) {
        if (entity.properties[prop]) {
          validatedProperties[prop] = entity.properties[prop];
        }
      }

      for (const [key, value] of Object.entries(entity.properties)) {
        const expectedType = ontology.propertyTypes[key];
        if (expectedType) {
          if (expectedType === "number" && typeof value === "number") {
            validatedProperties[key] = value;
          } else if (expectedType === "string" && typeof value === "string") {
            validatedProperties[key] = value;
          } else if (expectedType === "array" && Array.isArray(value)) {
            validatedProperties[key] = value;
          } else if (!ontology.requiredProperties.includes(key)) {
            validatedProperties[key] = value;
          }
        }
      }

      return {
        ...entity,
        properties: validatedProperties,
        confidence: entity.confidence * 0.9,
      };
    });
  }

  private deduplicateEntities(entities: ExtractedEntity[]): ExtractedEntity[] {
    const seen = new Map<string, ExtractedEntity>();
    
    for (const entity of entities) {
      const key = `${entity.type}:${entity.normalizedName}`;
      const existing = seen.get(key);
      
      if (!existing || entity.confidence > existing.confidence) {
        seen.set(key, entity);
      }
    }

    return Array.from(seen.values());
  }

  private normalizeName(name: string): string {
    return name
      .toLowerCase()
      .replace(/[^\w\s\u4e00-\u9fa5]/g, "")
      .replace(/\s+/g, " ")
      .trim();
  }

  private async storeExtractedEntity(entity: ExtractedEntity): Promise<boolean> {
    try {
      if (entity.type === "company") {
        await prisma.company.upsert({
          where: {
            id: `${this.tenantId}:${entity.normalizedName}`,
          },
          create: {
            tenantId: this.tenantId,
            name: entity.name,
            normalizedName: entity.normalizedName,
            industry: entity.properties.industry,
            region: entity.properties.region,
            stockCode: entity.properties.stockCode,
            unifiedCode: entity.properties.unifiedCode,
            companyStatus: entity.properties.companyStatus,
          },
          update: {
            name: entity.name,
            normalizedName: entity.normalizedName,
            industry: entity.properties.industry || undefined,
            region: entity.properties.region || undefined,
            stockCode: entity.properties.stockCode || undefined,
            unifiedCode: entity.properties.unifiedCode || undefined,
          },
        });
      }

      if (entity.type === "drug") {
        const companyId = entity.properties.developedBy;
        if (companyId) {
          await prisma.drug.upsert({
            where: {
              id: `${this.tenantId}:${entity.normalizedName}`,
            },
            create: {
              tenantId: this.tenantId,
              standardName: entity.name,
              normalizedName: entity.normalizedName,
              aliases: entity.properties.aliases || [],
              drugType: entity.properties.drugType || "unknown",
              companyId,
              targets: entity.properties.targets || [],
              indications: entity.properties.indications || [],
            },
            update: {
              standardName: entity.name,
              aliases: entity.properties.aliases || undefined,
              drugType: entity.properties.drugType || undefined,
              targets: entity.properties.targets || undefined,
              indications: entity.properties.indications || undefined,
            },
          });
        }
      }

      return true;
    } catch (error) {
      console.error("Failed to store entity:", error);
      return false;
    }
  }
}

export const knowledgeExtractionEngine = {
  create: (tenantId: string) => new KnowledgeExtractionEngine(tenantId),
};
