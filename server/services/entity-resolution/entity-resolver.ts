import prisma from "../../db/prisma";
import { StringSimilarity } from "./string-similarity";
import { multilingualDictionary } from "./multilingual-dictionary";
import {
  CompanyAnchorInput,
  EntityMatchCandidate,
  EntityResolutionResult,
  EntityMatchConfig,
  DEFAULT_MATCH_CONFIG,
} from "./types";

export class EntityResolver {
  private config: EntityMatchConfig;

  constructor(config?: Partial<EntityMatchConfig>) {
    this.config = { ...DEFAULT_MATCH_CONFIG, ...config };
  }

  async resolveCompany(
    name: string,
    tenantId: string,
    aliases?: string[],
    anchors?: CompanyAnchorInput,
  ): Promise<EntityResolutionResult> {
    const candidates: EntityMatchCandidate[] = [];
    const conflicts: string[] = [];

    // Expand abbreviations using multilingual dictionary
    let expandedName = name;
    const words = name.split(/\s+/);
    const expandedWords = words.map(word => {
      const expanded = multilingualDictionary.expandAbbreviation(word, 'en') || 
                      multilingualDictionary.expandAbbreviation(word, 'zh');
      return expanded || word;
    });
    if (expandedWords.join(' ') !== name) {
      expandedName = expandedWords.join(' ');
    }

    const normalizedInputName = StringSimilarity.normalizeCompanyName(expandedName);

    const existingCompanies = await prisma.company.findMany({
      where: { tenantId },
      include: { drugs: true, clinicalTrials: true },
    });

    for (const company of existingCompanies) {
      let maxScore = 0;
      let bestMatchType: "exact" | "alias" | "fuzzy" | "structural" = "fuzzy";
      let matchedField = "name";
      const anchorHits: string[] = [];

      const normalizedCompanyName = StringSimilarity.normalizeCompanyName(
        company.name,
      );
      const exactMatchScore =
        normalizedInputName === normalizedCompanyName ? 1.0 : 0;

      if (exactMatchScore > maxScore) {
        maxScore = exactMatchScore;
        bestMatchType = "exact";
        matchedField = "name";
      }

      if (company.normalizedName) {
        const normalizedNormalizedName = StringSimilarity.normalizeCompanyName(
          company.normalizedName,
        );
        if (
          normalizedInputName === normalizedNormalizedName &&
          1.0 > maxScore
        ) {
          maxScore = 1.0;
          bestMatchType = "exact";
          matchedField = "normalizedName";
        }
      }

      if (company.aliases && company.aliases.length > 0) {
        for (const alias of company.aliases) {
          const normalizedAlias = StringSimilarity.normalizeCompanyName(alias);
          const aliasScore =
            normalizedInputName === normalizedAlias
              ? this.config.aliasMatchWeight
              : 0;
          if (aliasScore > maxScore) {
            maxScore = aliasScore;
            bestMatchType = "alias";
            matchedField = "aliases";
          }
        }
      }

      if (aliases && aliases.length > 0) {
        for (const inputAlias of aliases) {
          const normalizedInputAlias =
            StringSimilarity.normalizeCompanyName(inputAlias);

          const companyNameScore = StringSimilarity.hybridSimilarity(
            normalizedInputAlias,
            normalizedCompanyName,
          );
          if (companyNameScore > maxScore) {
            maxScore = companyNameScore;
            bestMatchType = "alias";
            matchedField = "inputAlias->name";
          }

          if (company.aliases) {
            for (const companyAlias of company.aliases) {
              const aliasScore = StringSimilarity.hybridSimilarity(
                normalizedInputAlias,
                StringSimilarity.normalizeCompanyName(companyAlias),
              );
              if (aliasScore * this.config.aliasMatchWeight > maxScore) {
                maxScore = aliasScore * this.config.aliasMatchWeight;
                bestMatchType = "alias";
                matchedField = "inputAlias->companyAlias";
              }
            }
          }
        }
      }

      if (
        this.config.enableFuzzyMatch &&
        maxScore < this.config.exactMatchThreshold
      ) {
        const fuzzyScore = StringSimilarity.hybridSimilarity(
          normalizedInputName,
          normalizedCompanyName,
        );
        if (fuzzyScore > maxScore) {
          maxScore = fuzzyScore;
          bestMatchType = "fuzzy";
          matchedField = "name";
        }
      }

      if (
        this.config.enableStructuralMatch &&
        maxScore < this.config.fuzzyMatchThreshold
      ) {
        const structuralScore = this.calculateStructuralSimilarity(
          company,
          name,
        );
        if (structuralScore * this.config.structuralMatchWeight > maxScore) {
          maxScore = structuralScore * this.config.structuralMatchWeight;
          bestMatchType = "structural";
          matchedField = "structure";
        }
      }

      const anchorBoost = this.calculateAnchorBoost(
        company,
        anchors,
        anchorHits,
      );
      if (anchorBoost > 0) {
        maxScore = Math.min(1, maxScore + anchorBoost);
        if (anchorHits.length > 0 && matchedField === "name") {
          matchedField = `anchors:${anchorHits.join(",")}`;
        }
      }

      if (maxScore > 0) {
        candidates.push({
          entityId: company.id,
          entityType: "company",
          score: maxScore,
          matchType: bestMatchType,
          matchedField,
          confidence: maxScore,
          anchorHits,
        });
      }
    }

    candidates.sort((a, b) => b.score - a.score);

    let resolutionStatus: "resolved" | "ambiguous" | "unresolved" =
      "unresolved";
    let primaryEntityId = "";

    if (candidates.length > 0) {
      const topCandidate = candidates[0];
      const secondCandidate = candidates[1];

      if (topCandidate.score >= this.config.exactMatchThreshold) {
        resolutionStatus = "resolved";
        primaryEntityId = topCandidate.entityId;
      } else if (topCandidate.score >= this.config.fuzzyMatchThreshold) {
        if (
          !secondCandidate ||
          topCandidate.score - secondCandidate.score > 0.15
        ) {
          resolutionStatus = "resolved";
          primaryEntityId = topCandidate.entityId;
        } else {
          resolutionStatus = "ambiguous";
          conflicts.push("Multiple high-confidence matches found");
        }
      }
    }

    const top = candidates[0];
    const second = candidates[1];
    const margin = top && second ? top.score - second.score : 1;
    const anchorHits = top?.anchorHits ?? [];
    const reasons: string[] = [];
    let stage: "auto_pass" | "llm_tool_review" | "manual_review" =
      "manual_review";
    let needsHumanReview = true;

    if (top && top.score >= 0.9 && margin >= 0.08) {
      stage = "auto_pass";
      needsHumanReview = false;
      reasons.push("High-confidence match with sufficient margin.");
    } else if (top && top.score >= 0.65) {
      stage = "llm_tool_review";
      if (anchorHits.length >= 1 && margin >= 0.05) {
        needsHumanReview = false;
        reasons.push("Second-stage review passed due to anchor evidence.");
      } else {
        needsHumanReview = true;
        reasons.push(
          "Second-stage review requires human confirmation due to weak anchors.",
        );
      }
    } else {
      stage = "manual_review";
      needsHumanReview = true;
      reasons.push("Low confidence match; manual review required.");
    }
    if (resolutionStatus === "ambiguous") {
      needsHumanReview = true;
      reasons.push("Ambiguous candidates detected.");
    }

    return {
      primaryEntityId,
      primaryEntityType: "company",
      candidates: candidates.slice(0, 10),
      resolutionStatus,
      conflicts,
      governance: {
        stage,
        confidence: top?.score ?? 0,
        anchorHits,
        needsHumanReview,
        reason: reasons,
      },
    };
  }

  async resolveDrug(
    name: string,
    tenantId: string,
    aliases?: string[],
  ): Promise<EntityResolutionResult> {
    const candidates: EntityMatchCandidate[] = [];
    const conflicts: string[] = [];

    // Expand abbreviations using multilingual dictionary
    let expandedName = name;
    const words = name.split(/\s+/);
    const expandedWords = words.map(word => {
      const expanded = multilingualDictionary.expandAbbreviation(word, 'en') || 
                      multilingualDictionary.expandAbbreviation(word, 'zh');
      return expanded || word;
    });
    if (expandedWords.join(' ') !== name) {
      expandedName = expandedWords.join(' ');
    }

    const normalizedInputName = StringSimilarity.normalizeDrugName(expandedName);

    const existingDrugs = await prisma.drug.findMany({
      where: { tenantId },
      include: { company: true, clinicalTrials: true },
    });

    for (const drug of existingDrugs) {
      let maxScore = 0;
      let bestMatchType: "exact" | "alias" | "fuzzy" | "structural" = "fuzzy";
      let matchedField = "standardName";

      const normalizedDrugName = StringSimilarity.normalizeDrugName(
        drug.standardName,
      );
      const exactMatchScore =
        normalizedInputName === normalizedDrugName ? 1.0 : 0;

      if (exactMatchScore > maxScore) {
        maxScore = exactMatchScore;
        bestMatchType = "exact";
      }

      if (drug.aliases && drug.aliases.length > 0) {
        for (const alias of drug.aliases) {
          const normalizedAlias = StringSimilarity.normalizeDrugName(alias);
          const aliasScore =
            normalizedInputName === normalizedAlias
              ? this.config.aliasMatchWeight
              : 0;
          if (aliasScore > maxScore) {
            maxScore = aliasScore;
            bestMatchType = "alias";
            matchedField = "aliases";
          }
        }
      }

      if (
        this.config.enableFuzzyMatch &&
        maxScore < this.config.exactMatchThreshold
      ) {
        const fuzzyScore = StringSimilarity.hybridSimilarity(
          normalizedInputName,
          normalizedDrugName,
        );
        if (fuzzyScore > maxScore) {
          maxScore = fuzzyScore;
          bestMatchType = "fuzzy";
        }
      }

      if (maxScore > 0) {
        candidates.push({
          entityId: drug.id,
          entityType: "drug",
          score: maxScore,
          matchType: bestMatchType,
          matchedField,
          confidence: maxScore,
        });
      }
    }

    candidates.sort((a, b) => b.score - a.score);

    let resolutionStatus: "resolved" | "ambiguous" | "unresolved" =
      "unresolved";
    let primaryEntityId = "";

    if (candidates.length > 0) {
      const topCandidate = candidates[0];
      const secondCandidate = candidates[1];

      if (topCandidate.score >= this.config.exactMatchThreshold) {
        resolutionStatus = "resolved";
        primaryEntityId = topCandidate.entityId;
      } else if (topCandidate.score >= this.config.fuzzyMatchThreshold) {
        if (
          !secondCandidate ||
          topCandidate.score - secondCandidate.score > 0.15
        ) {
          resolutionStatus = "resolved";
          primaryEntityId = topCandidate.entityId;
        } else {
          resolutionStatus = "ambiguous";
          conflicts.push("Multiple high-confidence matches found");
        }
      }
    }

    return {
      primaryEntityId,
      primaryEntityType: "drug",
      candidates: candidates.slice(0, 10),
      resolutionStatus,
      conflicts,
      governance: {
        stage: resolutionStatus === "resolved" ? "auto_pass" : "llm_tool_review",
        confidence: candidates[0]?.score ?? 0,
        anchorHits: [],
        needsHumanReview: resolutionStatus !== "resolved",
        reason: conflicts,
      },
    };
  }

  private calculateStructuralSimilarity(
    entity: any,
    inputName: string,
  ): number {
    let score = 0;

    if (entity.drugs && entity.drugs.length > 0) {
      for (const drug of entity.drugs) {
        const drugNameSimilarity = StringSimilarity.hybridSimilarity(
          inputName,
          drug.standardName || "",
        );
        if (drugNameSimilarity > 0.7) {
          score += 0.3;
          break;
        }
      }
    }

    if (entity.clinicalTrials && entity.clinicalTrials.length > 0) {
      score += 0.1;
    }

    return Math.min(score, 0.5);
  }

  async batchResolveCompanies(
    companyNames: Array<{
      name: string;
      aliases?: string[];
      anchors?: CompanyAnchorInput;
    }>,
    tenantId: string,
  ): Promise<Map<string, EntityResolutionResult>> {
    const results = new Map<string, EntityResolutionResult>();

    for (const { name, aliases, anchors } of companyNames) {
      const result = await this.resolveCompany(
        name,
        tenantId,
        aliases,
        anchors,
      );
      results.set(name, result);
    }

    return results;
  }

  async batchResolveDrugs(
    drugNames: Array<{ name: string; aliases?: string[] }>,
    tenantId: string,
  ): Promise<Map<string, EntityResolutionResult>> {
    const results = new Map<string, EntityResolutionResult>();

    for (const { name, aliases } of drugNames) {
      const result = await this.resolveDrug(name, tenantId, aliases);
      results.set(name, result);
    }

    return results;
  }

  private extractDomain(input?: string | null): string | null {
    if (!input) return null;
    const value = String(input).trim().toLowerCase();
    if (!value) return null;
    try {
      const url = value.startsWith("http")
        ? new URL(value)
        : new URL(`https://${value}`);
      return url.hostname.replace(/^www\./, "");
    } catch {
      return value.replace(/^www\./, "");
    }
  }

  private readExternalId(externalIds: any, keys: string[]): string | null {
    if (!externalIds || typeof externalIds !== "object") return null;
    for (const key of keys) {
      const value = externalIds[key];
      if (value != null && String(value).trim().length > 0) {
        return String(value).trim();
      }
    }
    return null;
  }

  private calculateAnchorBoost(
    company: any,
    anchors?: CompanyAnchorInput,
    hits: string[] = [],
  ): number {
    if (!anchors) return 0;
    let boost = 0;

    const normalizedUnified = String(anchors.unifiedCode ?? "")
      .trim()
      .toUpperCase();
    const companyUnified = String(
      company.unifiedCode ??
        this.readExternalId(company.externalIds, ["uscc", "unifiedCode"]) ??
        "",
    )
      .trim()
      .toUpperCase();
    if (
      normalizedUnified &&
      companyUnified &&
      normalizedUnified === companyUnified
    ) {
      boost += 0.35;
      hits.push("unifiedCode");
    }

    const normalizedStockCode = String(anchors.stockCode ?? "")
      .trim()
      .toUpperCase();
    const companyStockCode = String(
      company.stockCode ??
        this.readExternalId(company.externalIds, ["stockCode", "ticker"]) ??
        "",
    )
      .trim()
      .toUpperCase();
    if (
      normalizedStockCode &&
      companyStockCode &&
      normalizedStockCode === companyStockCode
    ) {
      boost += 0.2;
      hits.push("stockCode");
    }

    const normalizedExchange = String(anchors.stockExchange ?? "")
      .trim()
      .toUpperCase();
    const companyExchange = String(
      company.stockExchange ??
        this.readExternalId(company.externalIds, [
          "stockExchange",
          "exchange",
        ]) ??
        "",
    )
      .trim()
      .toUpperCase();
    if (
      normalizedExchange &&
      companyExchange &&
      normalizedExchange === companyExchange
    ) {
      boost += 0.08;
      hits.push("stockExchange");
    }

    const anchorDomain = this.extractDomain(anchors.officialWebsiteDomain);
    const companyDomain = this.extractDomain(
      this.readExternalId(company.externalIds, [
        "website",
        "officialWebsite",
        "officialWebsiteDomain",
        "domain",
      ]),
    );
    if (anchorDomain && companyDomain && anchorDomain === companyDomain) {
      boost += 0.2;
      hits.push("websiteDomain");
    }

    const anchorRegion = String(anchors.region ?? "")
      .trim()
      .toUpperCase();
    const companyRegion = String(company.region ?? "")
      .trim()
      .toUpperCase();
    if (anchorRegion && companyRegion && anchorRegion === companyRegion) {
      boost += 0.05;
      hits.push("region");
    }

    return Math.min(0.45, boost);
  }
}
