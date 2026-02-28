import {
  QueryIntent,
  EntityReference,
  RelationReference,
  QueryFilter,
  QueryParameters,
  NL2CypherResult,
  ENTITY_TYPE_KEYWORDS,
  RELATION_TYPE_KEYWORDS,
  QUERY_TYPE_KEYWORDS,
} from "./types";

export class NL2CypherParser {
  private text: string;
  private words: string[];
  private errors: string[] = [];
  private warnings: string[] = [];

  constructor(text: string) {
    this.text = text.toLowerCase().trim();
    this.words = this.tokenize(this.text);
  }

  private tokenize(text: string): string[] {
    return text.split(/[\s，。？！,.?!]+/).filter((word) => word.length > 0);
  }

  private detectQueryType(): { type: QueryIntent["type"]; confidence: number } {
    let bestType: QueryIntent["type"] = "entity_search";
    let maxScore = 0;

    for (const [type, keywords] of Object.entries(QUERY_TYPE_KEYWORDS)) {
      let score = 0;
      for (const keyword of keywords) {
        if (this.text.includes(keyword.toLowerCase())) {
          score += 1;
        }
      }
      if (score > maxScore) {
        maxScore = score;
        bestType = type as QueryIntent["type"];
      }
    }

    const confidence = maxScore > 0 ? Math.min(maxScore / 2, 1.0) : 0.3;

    return { type: bestType, confidence };
  }

  private detectEntities(): EntityReference[] {
    const entities: EntityReference[] = [];
    const usedIndices = new Set<number>();

    for (const [entityType, keywords] of Object.entries(ENTITY_TYPE_KEYWORDS)) {
      for (let i = 0; i < this.words.length; i++) {
        if (usedIndices.has(i)) continue;

        const word = this.words[i];

        for (const keyword of keywords) {
          if (word.includes(keyword.toLowerCase())) {
            let entityName = "";
            let startIndex = Math.max(0, i - 3);
            let endIndex = Math.min(this.words.length, i + 4);

            for (let j = startIndex; j < endIndex; j++) {
              if (
                !ENTITY_TYPE_KEYWORDS.company.some((k) =>
                  this.words[j].includes(k.toLowerCase()),
                ) &&
                !ENTITY_TYPE_KEYWORDS.drug.some((k) =>
                  this.words[j].includes(k.toLowerCase()),
                ) &&
                !ENTITY_TYPE_KEYWORDS.clinicalTrial.some((k) =>
                  this.words[j].includes(k.toLowerCase()),
                ) &&
                !ENTITY_TYPE_KEYWORDS.transaction.some((k) =>
                  this.words[j].includes(k.toLowerCase()),
                )
              ) {
                entityName += this.words[j] + " ";
                usedIndices.add(j);
              }
            }

            entityName = entityName.trim();
            if (entityName && entityName.length > 1) {
              entities.push({
                name: entityName,
                type: entityType as any,
                aliases: [entityName],
              });
            }
            break;
          }
        }
      }
    }

    if (entities.length === 0) {
      const properNouns = this.extractPotentialEntities();
      for (const noun of properNouns) {
        entities.push({
          name: noun,
          type: "unknown",
          aliases: [noun],
        });
      }
    }

    return entities;
  }

  private extractPotentialEntities(): string[] {
    const potential: string[] = [];
    const stopWords = [
      "的",
      "了",
      "和",
      "与",
      "或",
      "在",
      "是",
      "有",
      "我",
      "你",
      "他",
      "她",
      "它",
      "这",
      "那",
      "什么",
      "哪些",
      "怎么",
      "如何",
      "为什么",
      "the",
      "a",
      "an",
      "and",
      "or",
      "but",
      "in",
      "on",
      "at",
      "to",
      "for",
      "of",
      "with",
      "by",
    ];

    for (let i = 0; i < this.words.length; i++) {
      const word = this.words[i];
      if (!stopWords.includes(word) && word.length > 1) {
        let entityName = word;

        for (let j = i + 1; j < Math.min(this.words.length, i + 3); j++) {
          if (!stopWords.includes(this.words[j])) {
            entityName += " " + this.words[j];
          } else {
            break;
          }
        }

        if (entityName.length > 2) {
          potential.push(entityName);
        }
      }
    }

    return potential.slice(0, 3);
  }

  private detectRelations(entities: EntityReference[]): RelationReference[] {
    const relations: RelationReference[] = [];

    for (const [relationType, keywords] of Object.entries(
      RELATION_TYPE_KEYWORDS,
    )) {
      for (const keyword of keywords) {
        if (this.text.includes(keyword.toLowerCase())) {
          relations.push({
            type: relationType as any,
            direction: "bidirectional",
          });
          break;
        }
      }
    }

    return relations;
  }

  private detectParameters(): QueryParameters {
    const params: QueryParameters = {};

    const depthMatch = this.text.match(
      /(\d+)\s*层|(\d+)\s*深度|depth\s*[:=]?\s*(\d+)/,
    );
    if (depthMatch) {
      params.maxDepth = parseInt(
        depthMatch[1] || depthMatch[2] || depthMatch[3] || "3",
      );
    }

    const limitMatch = this.text.match(
      /(\d+)\s*个|(\d+)\s*条|limit\s*[:=]?\s*(\d+)/,
    );
    if (limitMatch) {
      params.limit = parseInt(
        limitMatch[1] || limitMatch[2] || limitMatch[3] || "20",
      );
    }

    return params;
  }

  parse(): NL2CypherResult {
    try {
      const { type, confidence } = this.detectQueryType();
      const entities = this.detectEntities();
      const relations = this.detectRelations(entities);
      const parameters = this.detectParameters();

      const intent: QueryIntent = {
        type,
        entities,
        relations,
        filters: [],
        parameters,
        confidence,
      };

      const cypherQuery = this.generateCypher(intent);
      const explanation = this.generateExplanation(intent);

      return {
        success: true,
        intent,
        cypherQuery,
        explanation,
        errors: this.errors,
        warnings: this.warnings,
      };
    } catch (error) {
      this.errors.push(
        `Parsing error: ${error instanceof Error ? error.message : "Unknown error"}`,
      );
      return {
        success: false,
        errors: this.errors,
        warnings: this.warnings,
      };
    }
  }

  private generateCypher(intent: QueryIntent): string {
    switch (intent.type) {
      case "path_query":
        return this.generatePathQuery(intent);
      case "subgraph_query":
        return this.generateSubgraphQuery(intent);
      case "entity_search":
        return this.generateEntitySearchQuery(intent);
      case "overview_query":
        return this.generateOverviewQuery(intent);
      case "relation_query":
        return this.generateRelationQuery(intent);
      default:
        return this.generateEntitySearchQuery(intent);
    }
  }

  private generatePathQuery(intent: QueryIntent): string {
    const entityNames = intent.entities
      .map((e) => `'${e.name.replace(/'/g, "\\'")}'`)
      .join(", ");
    const maxDepth = intent.parameters.maxDepth || 3;

    return `
      MATCH path = (start)-[*1..${maxDepth}]-(end)
      WHERE 
        (start.name IN [${entityNames}] OR start.standardName IN [${entityNames}]) AND
        (end.name IN [${entityNames}] OR end.standardName IN [${entityNames}]) AND
        start.id <> end.id
      RETURN path
      LIMIT ${intent.parameters.limit || 10}
    `.trim();
  }

  private generateSubgraphQuery(intent: QueryIntent): string {
    const entityNames = intent.entities
      .map((e) => `'${e.name.replace(/'/g, "\\'")}'`)
      .join(", ");
    const depth = intent.parameters.maxDepth || 2;

    return `
      MATCH (center)-[*1..${depth}]-(neighbor)
      WHERE center.name IN [${entityNames}] OR center.standardName IN [${entityNames}]
      RETURN center, neighbor
      LIMIT ${intent.parameters.limit || 50}
    `.trim();
  }

  private generateEntitySearchQuery(intent: QueryIntent): string {
    const entityNames = intent.entities
      .map((e) => `'${e.name.replace(/'/g, "\\'")}'`)
      .join(", ");

    return `
      MATCH (e)
      WHERE 
        e.name IN [${entityNames}] OR 
        e.standardName IN [${entityNames}] OR
        any(alias IN e.aliases WHERE alias IN [${entityNames}])
      RETURN e
      LIMIT ${intent.parameters.limit || 20}
    `.trim();
  }

  private generateOverviewQuery(intent: QueryIntent): string {
    return `
      MATCH (c:Company)
      WITH count(c) as companyCount
      MATCH (d:Drug)
      WITH companyCount, count(d) as drugCount
      MATCH (t:ClinicalTrial)
      WITH companyCount, drugCount, count(t) as trialCount
      MATCH (tx:Transaction)
      RETURN 
        companyCount, 
        drugCount, 
        trialCount, 
        count(tx) as transactionCount
    `.trim();
  }

  private generateRelationQuery(intent: QueryIntent): string {
    const entityNames = intent.entities
      .map((e) => `'${e.name.replace(/'/g, "\\'")}'`)
      .join(", ");

    return `
      MATCH (e)-[r]-(related)
      WHERE e.name IN [${entityNames}] OR e.standardName IN [${entityNames}]
      RETURN e, r, related
      LIMIT ${intent.parameters.limit || 30}
    `.trim();
  }

  private generateExplanation(intent: QueryIntent): string {
    const explanations: string[] = [];

    explanations.push(`检测到查询类型: ${intent.type}`);

    if (intent.entities.length > 0) {
      explanations.push(
        `识别到实体: ${intent.entities.map((e) => `${e.name} (${e.type})`).join(", ")}`,
      );
    }

    if (intent.relations.length > 0) {
      explanations.push(
        `识别到关系: ${intent.relations.map((r) => r.type).join(", ")}`,
      );
    }

    return explanations.join("; ");
  }
}
