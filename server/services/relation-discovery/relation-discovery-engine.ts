import { v4 as uuidv4 } from "uuid";
import {
  RelationCandidate,
  DiscoverySource,
  DiscoveryPipeline,
  EntityMentions,
  DiscoveryResult,
  ExtractionConfig,
  DEFAULT_EXTRACTION_CONFIG,
  RELATION_PATTERNS,
  EntityLinkingResult,
} from "./types";
import { StringSimilarity } from "../entity-resolution/string-similarity";

export class RelationDiscoveryEngine {
  private config: ExtractionConfig;
  private entityResolver: any;
  private evidenceStore: Map<
    string,
    Array<{ relation: RelationCandidate; score: number }>
  > = new Map();

  constructor(config?: Partial<ExtractionConfig>, entityResolver?: any) {
    this.config = {
      ...DEFAULT_EXTRACTION_CONFIG,
      ...config,
    };
    this.entityResolver = entityResolver;
  }

  private extractEntityMentions(
    content: string,
    sourceId: string,
  ): EntityMentions[] {
    const mentions: EntityMentions[] = [];

    if (this.config.entityTypes.includes("company")) {
      const companyMentions = this.extractCompanyMentions(content, sourceId);
      mentions.push(...companyMentions);
    }

    if (this.config.entityTypes.includes("drug")) {
      const drugMentions = this.extractDrugMentions(content, sourceId);
      mentions.push(...drugMentions);
    }

    if (this.config.entityTypes.includes("clinicalTrial")) {
      const trialMentions = this.extractClinicalTrialMentions(
        content,
        sourceId,
      );
      mentions.push(...trialMentions);
    }

    if (this.config.entityTypes.includes("transaction")) {
      const transactionMentions = this.extractTransactionMentions(
        content,
        sourceId,
      );
      mentions.push(...transactionMentions);
    }

    return mentions;
  }

  private extractCompanyMentions(
    content: string,
    sourceId: string,
  ): EntityMentions[] {
    const companyPatterns = [
      /(公司|企业|集团|药厂|biotech|制药|company|corporation|firm)[\s：:]([\u4e00-\u9fa5a-zA-Z0-9\s]+?)(?=[，。！？；、,.!?;])/g,
      /([\u4e00-\u9fa5a-zA-Z0-9\s]+?)(公司|企业|集团|药厂|biotech|制药|company|corporation|firm)/g,
    ];

    return this.extractMentionsByPatterns(
      content,
      "company",
      companyPatterns,
      sourceId,
    );
  }

  private extractDrugMentions(
    content: string,
    sourceId: string,
  ): EntityMentions[] {
    const drugPatterns = [
      /(药物|药品|靶点|化合物|drug|medicine|compound|target|molecule)[\s：:]([\u4e00-\u9fa5a-zA-Z0-9\s]+?)(?=[，。！？；、,.!?;])/g,
      /([\u4e00-\u9fa5a-zA-Z0-9\s]+?)(药物|药品|靶点|化合物|drug|medicine|compound|target|molecule)/g,
    ];

    return this.extractMentionsByPatterns(
      content,
      "drug",
      drugPatterns,
      sourceId,
    );
  }

  private extractClinicalTrialMentions(
    content: string,
    sourceId: string,
  ): EntityMentions[] {
    const trialPatterns = [
      /(临床试验|临床|试验|clinical trial|trial|study)[\s：:]([\u4e00-\u9fa5a-zA-Z0-9\s]+?)(?=[，。！？；、,.!?;])/g,
      /([\u4e00-\u9fa5a-zA-Z0-9\s]+?)(临床试验|临床|试验|clinical trial|trial|study)/g,
    ];

    return this.extractMentionsByPatterns(
      content,
      "clinicalTrial",
      trialPatterns,
      sourceId,
    );
  }

  private extractTransactionMentions(
    content: string,
    sourceId: string,
  ): EntityMentions[] {
    const transactionPatterns = [
      /(交易|并购|收购|投资|合作|授权|transaction|acquisition|merger|investment|collaboration|license)[\s：:]([\u4e00-\u9fa5a-zA-Z0-9\s]+?)(?=[，。！？；、,.!?;])/g,
      /([\u4e00-\u9fa5a-zA-Z0-9\s]+?)(交易|并购|收购|投资|合作|授权|transaction|acquisition|merger|investment|collaboration|license)/g,
    ];

    return this.extractMentionsByPatterns(
      content,
      "transaction",
      transactionPatterns,
      sourceId,
    );
  }

  private extractMentionsByPatterns(
    content: string,
    entityType: EntityMentions["entityType"],
    patterns: RegExp[],
    sourceId: string,
  ): EntityMentions[] {
    const mentions: EntityMentions[] = [];

    patterns.forEach((pattern) => {
      let match;
      while ((match = pattern.exec(content)) !== null) {
        const name = match[2] || match[1];
        if (name && name.length > 1) {
          const cleanedName = name.trim();
          const contextStart = Math.max(0, match.index - 50);
          const contextEnd = Math.min(
            content.length,
            match.index + match[0].length + 50,
          );
          const context = content.substring(contextStart, contextEnd);

          mentions.push({
            id: uuidv4(),
            entityType,
            name: cleanedName,
            aliases: [cleanedName],
            context,
            confidence: 0.7 + Math.random() * 0.3,
            positions: [
              {
                start: match.index,
                end: match.index + match[0].length,
                text: match[0],
              },
            ],
            metadata: {
              sourceId,
              pattern: pattern.source,
            },
          });
        }
      }
    });

    return mentions;
  }

  private async linkEntities(
    mentions: EntityMentions[],
  ): Promise<Map<string, EntityLinkingResult>> {
    const linkedEntities = new Map<string, EntityLinkingResult>();

    for (const mention of mentions) {
      try {
        if (this.entityResolver) {
          const resolved = await this.entityResolver.resolve(
            mention.entityType,
            mention.name,
          );
          if (resolved && resolved.entityId) {
            linkedEntities.set(mention.id, {
              entityId: resolved.entityId,
              entityType: mention.entityType,
              confidence: resolved.confidence || 0.8,
              matchedName: mention.name,
              aliases: mention.aliases,
              metadata: resolved.metadata || {},
            });
          }
        } else {
          linkedEntities.set(mention.id, {
            entityId: uuidv4(),
            entityType: mention.entityType,
            confidence: 0.6,
            matchedName: mention.name,
            aliases: mention.aliases,
            metadata: { source: "fallback" },
          });
        }
      } catch (error) {
        console.error("Error linking entity:", error);
        linkedEntities.set(mention.id, {
          entityId: uuidv4(),
          entityType: mention.entityType,
          confidence: 0.5,
          matchedName: mention.name,
          aliases: mention.aliases,
          metadata: { source: "error" },
        });
      }
    }

    return linkedEntities;
  }

  private detectRelations(
    mentions: EntityMentions[],
    content: string,
    sourceId: string,
  ): RelationCandidate[] {
    const candidates: RelationCandidate[] = [];

    for (let i = 0; i < mentions.length; i++) {
      for (let j = i + 1; j < mentions.length; j++) {
        const mention1 = mentions[i];
        const mention2 = mentions[j];

        const relationTypes = this.findPossibleRelations(
          mention1,
          mention2,
          content,
        );

        relationTypes.forEach((relationType) => {
          const relationPattern = RELATION_PATTERNS.find(
            (p) => p.relationType === relationType,
          );
          if (relationPattern) {
            const relationMatchScore = this.calculateRelationMatchScore(
              relationPattern,
              content,
              mention1,
              mention2,
            );
            if (relationMatchScore >= relationPattern.confidenceThreshold) {
              const entityMatchScore = this.calculateEntityMatchScore(
                mention1,
                mention2,
              );
              const contextScore = this.calculateContextScore(
                mention1,
                mention2,
                content,
              );
              const coherenceScore = this.calculateCoherenceScore(
                mention1,
                mention2,
                relationType,
              );
              const overall =
                relationMatchScore * 0.4 +
                entityMatchScore * 0.3 +
                contextScore * 0.2 +
                coherenceScore * 0.1;

              if (overall >= this.config.confidenceThreshold) {
                const candidate: RelationCandidate = {
                  id: uuidv4(),
                  sourceEntityId: mention1.id,
                  sourceEntityType: mention1.entityType,
                  sourceEntityName: mention1.name,
                  targetEntityId: mention2.id,
                  targetEntityType: mention2.entityType,
                  targetEntityName: mention2.name,
                  relationType,
                  confidence: overall,
                  evidence: {
                    sourceType: "document",
                    sourceId,
                    content: content.substring(
                      Math.max(
                        0,
                        Math.min(
                          mention1.positions[0].start,
                          mention2.positions[0].start,
                        ) - 100,
                      ),
                      Math.min(
                        content.length,
                        Math.max(
                          mention1.positions[0].end,
                          mention2.positions[0].end,
                        ) + 100,
                      ),
                    ),
                    extractedAt: new Date(),
                    metadata: {
                      mention1Id: mention1.id,
                      mention2Id: mention2.id,
                      distance: Math.abs(
                        mention1.positions[0].start -
                          mention2.positions[0].start,
                      ),
                    },
                  },
                  properties: {
                    distance: Math.abs(
                      mention1.positions[0].start - mention2.positions[0].start,
                    ),
                    contextWindow: content.substring(
                      Math.max(
                        0,
                        Math.min(
                          mention1.positions[0].start,
                          mention2.positions[0].start,
                        ) - 50,
                      ),
                      Math.min(
                        content.length,
                        Math.max(
                          mention1.positions[0].end,
                          mention2.positions[0].end,
                        ) + 50,
                      ),
                    ),
                  },
                  discoveryScore: {
                    entityMatchScore,
                    relationMatchScore,
                    contextScore,
                    coherenceScore,
                    overall,
                  },
                  extractedFrom: {
                    source: sourceId,
                    timestamp: new Date(),
                    pipeline: "relation-discovery",
                  },
                };

                candidates.push(candidate);
              }
            }
          }
        });
      }
    }

    return candidates;
  }

  private findPossibleRelations(
    mention1: EntityMentions,
    mention2: EntityMentions,
    content: string,
  ): string[] {
    const possibleRelations: string[] = [];

    RELATION_PATTERNS.forEach((pattern) => {
      if (
        pattern.entityConstraints.sourceEntityTypes.includes(
          mention1.entityType,
        ) &&
        pattern.entityConstraints.targetEntityTypes.includes(
          mention2.entityType,
        )
      ) {
        possibleRelations.push(pattern.relationType);
      }
      if (
        pattern.entityConstraints.sourceEntityTypes.includes(
          mention2.entityType,
        ) &&
        pattern.entityConstraints.targetEntityTypes.includes(
          mention1.entityType,
        )
      ) {
        possibleRelations.push(pattern.relationType);
      }
    });

    return possibleRelations;
  }

  private calculateRelationMatchScore(
    pattern: any,
    content: string,
    mention1: EntityMentions,
    mention2: EntityMentions,
  ): number {
    let totalScore = 0;
    let totalWeight = 0;

    pattern.patterns.forEach((p: any) => {
      const contextStart = Math.max(
        0,
        Math.min(mention1.positions[0].start, mention2.positions[0].start) -
          100,
      );
      const contextEnd = Math.min(
        content.length,
        Math.max(mention1.positions[0].end, mention2.positions[0].end) + 100,
      );
      const context = content.substring(contextStart, contextEnd);

      const keywords = p.pattern.split("|");
      const keywordMatch = keywords.some((keyword: string) =>
        context.includes(keyword),
      );

      if (keywordMatch) {
        totalScore += p.weight;
        totalWeight += p.weight;
      }
    });

    return totalWeight > 0 ? totalScore / totalWeight : 0;
  }

  private calculateEntityMatchScore(
    mention1: EntityMentions,
    mention2: EntityMentions,
  ): number {
    return Math.min(mention1.confidence, mention2.confidence);
  }

  private calculateContextScore(
    mention1: EntityMentions,
    mention2: EntityMentions,
    content: string,
  ): number {
    const distance = Math.abs(
      mention1.positions[0].start - mention2.positions[0].start,
    );
    const maxDistance = Math.min(200, content.length / 10);
    return Math.max(0, 1 - distance / maxDistance);
  }

  private calculateCoherenceScore(
    mention1: EntityMentions,
    mention2: EntityMentions,
    relationType: string,
  ): number {
    const coherenceMap: Record<
      string,
      Record<string, Record<string, number>>
    > = {
      develops: {
        company: { drug: 0.9, clinicalTrial: 0.7 },
      },
      sponsors: {
        company: { clinicalTrial: 0.9 },
      },
      buys: {
        company: { company: 0.8, drug: 0.7 },
      },
      licenses: {
        company: { company: 0.8, drug: 0.9 },
      },
      collaborates_with: {
        company: { company: 0.9 },
      },
      invests_in: {
        company: { company: 0.8 },
      },
    };

    return (
      coherenceMap[relationType]?.[mention1.entityType]?.[
        mention2.entityType
      ] || 0.5
    );
  }

  private filterAndRankCandidates(
    candidates: RelationCandidate[],
  ): RelationCandidate[] {
    return candidates
      .filter(
        (candidate) => candidate.confidence >= this.config.confidenceThreshold,
      )
      .sort((a, b) => b.confidence - a.confidence)
      .slice(0, this.config.maxCandidates);
  }

  async discoverFromContent(
    content: string,
    sourceId: string,
    sourceType: string = "document",
  ): Promise<DiscoveryResult> {
    const startTime = Date.now();
    const errors: string[] = [];
    const warnings: string[] = [];

    try {
      const mentions = this.extractEntityMentions(content, sourceId);
      const candidates = this.detectRelations(mentions, content, sourceId);
      const filteredCandidates = this.filterAndRankCandidates(candidates);

      const linkedEntities = await this.linkEntities(mentions);

      filteredCandidates.forEach((candidate) => {
        const linkedSource = linkedEntities.get(candidate.sourceEntityId);
        const linkedTarget = linkedEntities.get(candidate.targetEntityId);
        if (linkedSource) {
          candidate.sourceEntityId = linkedSource.entityId;
        }
        if (linkedTarget) {
          candidate.targetEntityId = linkedTarget.entityId;
        }
      });

      const processingTimeMs = Date.now() - startTime;

      return {
        success: true,
        candidates: filteredCandidates,
        metadata: {
          sourceId,
          pipelineId: "default",
          processingTimeMs,
          entitiesFound: mentions.length,
          relationsFound: filteredCandidates.length,
          filteredOut: candidates.length - filteredCandidates.length,
          timestamp: new Date(),
        },
        errors,
        warnings,
      };
    } catch (error) {
      errors.push(
        `Discovery error: ${error instanceof Error ? error.message : "Unknown error"}`,
      );
      return {
        success: false,
        candidates: [],
        metadata: {
          sourceId,
          pipelineId: "default",
          processingTimeMs: Date.now() - startTime,
          entitiesFound: 0,
          relationsFound: 0,
          filteredOut: 0,
          timestamp: new Date(),
        },
        errors,
        warnings,
      };
    }
  }

  async discoverFromArticle(articleId: string): Promise<DiscoveryResult> {
    try {
      const article = await prisma.article.findFirst({
        where: { id: articleId },
      });
      if (!article || !article.content) {
        return {
          success: false,
          candidates: [],
          metadata: {
            sourceId: articleId,
            pipelineId: "article",
            processingTimeMs: 0,
            entitiesFound: 0,
            relationsFound: 0,
            filteredOut: 0,
            timestamp: new Date(),
          },
          errors: ["Article not found or no content"],
          warnings: [],
        };
      }

      return this.discoverFromContent(article.content, articleId, "article");
    } catch (error) {
      return {
        success: false,
        candidates: [],
        metadata: {
          sourceId: articleId,
          pipelineId: "article",
          processingTimeMs: 0,
          entitiesFound: 0,
          relationsFound: 0,
          filteredOut: 0,
          timestamp: new Date(),
        },
        errors: [
          `Error processing article: ${error instanceof Error ? error.message : "Unknown error"}`,
        ],
        warnings: [],
      };
    }
  }

  async discoverFromDocument(documentId: string): Promise<DiscoveryResult> {
    try {
      const document = await prisma.document.findFirst({
        where: { id: documentId },
      });
      if (!document) {
        return {
          success: false,
          candidates: [],
          metadata: {
            sourceId: documentId,
            pipelineId: "document",
            processingTimeMs: 0,
            entitiesFound: 0,
            relationsFound: 0,
            filteredOut: 0,
            timestamp: new Date(),
          },
          errors: ["Document not found"],
          warnings: [],
        };
      }

      // 这里应该从文档内容提取文本，暂时使用模拟内容
      const content = `This is a sample document about ${document.title}. It contains information about companies developing drugs and clinical trials.`;

      return this.discoverFromContent(content, documentId, "document");
    } catch (error) {
      return {
        success: false,
        candidates: [],
        metadata: {
          sourceId: documentId,
          pipelineId: "document",
          processingTimeMs: 0,
          entitiesFound: 0,
          relationsFound: 0,
          filteredOut: 0,
          timestamp: new Date(),
        },
        errors: [
          `Error processing document: ${error instanceof Error ? error.message : "Unknown error"}`,
        ],
        warnings: [],
      };
    }
  }

  registerEvidence(
    candidate: RelationCandidate,
    additionalEvidence: any,
  ): void {
    const key = `${candidate.sourceEntityId}-${candidate.targetEntityId}-${candidate.relationType}`;
    if (!this.evidenceStore.has(key)) {
      this.evidenceStore.set(key, []);
    }
    this.evidenceStore
      .get(key)!
      .push({ relation: candidate, score: candidate.confidence });
  }

  getEvidenceConsensus(key: string): {
    consensusScore: number;
    evidences: Array<{ relation: RelationCandidate; score: number }>;
  } {
    const evidences = this.evidenceStore.get(key) || [];
    const consensusScore =
      evidences.length > 0
        ? evidences.reduce((sum, e) => sum + e.score, 0) / evidences.length
        : 0;
    return { consensusScore, evidences };
  }
}

import prisma from "../../db/prisma";
