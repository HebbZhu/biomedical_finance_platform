import prisma from "../../db/prisma";
import { z } from "zod";

export const ScoreInputSchema = z.object({
  companyId: z.string().optional(),
  companyIds: z.array(z.string()).optional(),
  tenantId: z.string(),
});

export type ScoreInput = z.infer<typeof ScoreInputSchema>;

export interface ScoreDimension {
  name: string;
  score: number;
  weight: number;
  details: string;
  evidence: Record<string, any>;
}

export interface CompanyScore {
  companyId: string;
  companyName: string;
  totalScore: number;
  dimensions: ScoreDimension[];
  rank?: number;
  percentile?: number;
  generatedAt: Date;
}

export interface ScoringResult {
  scores: CompanyScore[];
  summary: {
    totalCompanies: number;
    averageScore: number;
    scoreDistribution: {
      A: number;
      B: number;
      C: number;
      D: number;
    };
  };
}

const DIMENSION_WEIGHTS = {
  drugPipeline: 0.25,
  transactions: 0.20,
  clinicalTrials: 0.20,
  technology: 0.20,
  market: 0.15,
};

export class OpportunityScoreEngine {
  private tenantId: string;

  constructor(tenantId: string) {
    this.tenantId = tenantId;
  }

  async calculateScore(companyId: string): Promise<CompanyScore> {
    const company = await prisma.company.findUnique({
      where: { id: companyId, tenantId: this.tenantId },
      include: {
        drugs: true,
        transactionsAsBuyer: true,
        transactionsAsSeller: true,
        clinicalTrials: true,
      },
    });

    if (!company) {
      throw new Error(`Company not found: ${companyId}`);
    }

    const dimensions: ScoreDimension[] = [];

    const drugPipelineScore = this.calculateDrugPipelineScore(company.drugs);
    dimensions.push(drugPipelineScore);

    const transactionsScore = this.calculateTransactionsScore(
      company.transactionsAsBuyer,
      company.transactionsAsSeller,
    );
    dimensions.push(transactionsScore);

    const clinicalTrialsScore = this.calculateClinicalTrialsScore(
      company.clinicalTrials,
    );
    dimensions.push(clinicalTrialsScore);

    const technologyScore = this.calculateTechnologyScore(company);
    dimensions.push(technologyScore);

    const marketScore = this.calculateMarketScore(company);
    dimensions.push(marketScore);

    const totalScore = dimensions.reduce(
      (sum, dim) => sum + dim.score * dim.weight,
      0,
    );

    return {
      companyId: company.id,
      companyName: company.name,
      totalScore: Math.round(totalScore * 100) / 100,
      dimensions,
      generatedAt: new Date(),
    };
  }

  async calculateBatchScores(companyIds: string[]): Promise<ScoringResult> {
    const scores: CompanyScore[] = [];

    for (const companyId of companyIds) {
      try {
        const score = await this.calculateScore(companyId);
        scores.push(score);
      } catch (error) {
        console.error(`Error calculating score for ${companyId}:`, error);
      }
    }

    scores.sort((a, b) => b.totalScore - a.totalScore);

    const rankedScores = scores.map((score, index) => ({
      ...score,
      rank: index + 1,
      percentile: Math.round(((scores.length - index) / scores.length) * 100),
    }));

    const averageScore =
      scores.length > 0
        ? scores.reduce((sum, s) => sum + s.totalScore, 0) / scores.length
        : 0;

    const scoreDistribution = {
      A: scores.filter((s) => s.totalScore >= 80).length,
      B: scores.filter((s) => s.totalScore >= 60 && s.totalScore < 80).length,
      C: scores.filter((s) => s.totalScore >= 40 && s.totalScore < 60).length,
      D: scores.filter((s) => s.totalScore < 40).length,
    };

    return {
      scores: rankedScores,
      summary: {
        totalCompanies: scores.length,
        averageScore: Math.round(averageScore * 100) / 100,
        scoreDistribution,
      },
    };
  }

  async getTopOpportunities(
    limit: number = 10,
    minScore?: number,
  ): Promise<CompanyScore[]> {
    const companies = await prisma.company.findMany({
      where: { tenantId: this.tenantId },
      select: { id: true },
    });

    const allScores = await this.calculateBatchScores(
      companies.map((c) => c.id),
    );

    let filteredScores = allScores.scores;

    if (minScore !== undefined) {
      filteredScores = filteredScores.filter(
        (s) => s.totalScore >= minScore,
      );
    }

    return filteredScores.slice(0, limit);
  }

  private calculateDrugPipelineScore(drugs: any[]): ScoreDimension {
    const total = drugs.length;
    const byType: Record<string, number> = {};

    for (const drug of drugs) {
      const type = drug.drugType || "Unknown";
      byType[type] = (byType[type] || 0) + 1;
    }

    const baseScore = Math.min(total * 8, 50);
    const varietyBonus = Math.min(Object.keys(byType).length * 5, 20);
    const score = Math.min(baseScore + varietyBonus, 70);

    return {
      name: "Drug Pipeline",
      score,
      weight: DIMENSION_WEIGHTS.drugPipeline,
      details: `${total} drugs, ${Object.keys(byType).length} categories`,
      evidence: { total, byType },
    };
  }

  private calculateTransactionsScore(
    buyerTransactions: any[],
    sellerTransactions: any[],
  ): ScoreDimension {
    const allTransactions = [...buyerTransactions, ...sellerTransactions];
    const total = allTransactions.length;

    let totalValue = 0;
    for (const tx of allTransactions) {
      if (tx.totalValue) {
        totalValue += tx.totalValue;
      }
    }

    const countScore = Math.min(total * 5, 30);
    const valueScore = Math.min(Math.log10(totalValue + 1) * 5, 40);
    const score = Math.min(countScore + valueScore, 70);

    return {
      name: "Transactions",
      score,
      weight: DIMENSION_WEIGHTS.transactions,
      details: `${total} transactions, total value: $${Math.round(totalValue / 1000000)}M`,
      evidence: { total, totalValue, buyerCount: buyerTransactions.length, sellerCount: sellerTransactions.length },
    };
  }

  private calculateClinicalTrialsScore(trials: any[]): ScoreDimension {
    const total = trials.length;
    
    const phaseCounts = { Phase1: 0, Phase2: 0, Phase3: 0, Phase4: 0 };
    for (const trial of trials) {
      const phase = trial.phase || "Unknown";
      if (phase in phaseCounts) {
        phaseCounts[phase as keyof typeof phaseCounts]++;
      }
    }

    const earlyScore = (phaseCounts.Phase1 + phaseCounts.Phase2) * 4;
    const lateScore = phaseCounts.Phase3 * 6;
    const score = Math.min(earlyScore + lateScore, 70);

    return {
      name: "Clinical Trials",
      score,
      weight: DIMENSION_WEIGHTS.clinicalTrials,
      details: `${total} trials`,
      evidence: { total, phases: phaseCounts },
    };
  }

  private calculateTechnologyScore(company: any): ScoreDimension {
    let score = 0;

    if (company.industry) {
      const highValueIndustries = [
        "biotechnology",
        "pharmaceutical",
        "biopharma",
        "innovation",
      ];
      const industryLower = company.industry.toLowerCase();
      if (highValueIndustries.some((i) => industryLower.includes(i))) {
        score += 20;
      }
    }

    if (company.businessScope) {
      score += 15;
    }

    if (company.parentCompanyName || company.topShareholderName) {
      score += 15;
    }

    if (company.companyStatus === "存续" || company.companyStatus === "在业") {
      score += 20;
    }

    return {
      name: "Technology",
      score: Math.min(score, 70),
      weight: DIMENSION_WEIGHTS.technology,
      details: `Industry: ${company.industry || "Unknown"}, Status: ${company.companyStatus || "Unknown"}`,
      evidence: {
        industry: company.industry,
        hasParentCompany: !!company.parentCompanyName,
        status: company.companyStatus,
      },
    };
  }

  private calculateMarketScore(company: any): ScoreDimension {
    let score = 0;

    if (company.region) {
      const tier1Regions = ["北京", "上海", "广东", "江苏", "浙江"];
      if (tier1Regions.some((r) => company.region.includes(r))) {
        score += 25;
      } else {
        score += 10;
      }
    }

    if (company.stockCode || company.unifiedCode) {
      score += 25;
    }

    if (company.registeredCapital) {
      const capital = parseFloat(company.registeredCapital);
      if (!isNaN(capital)) {
        if (capital >= 100000000) {
          score += 20;
        } else if (capital >= 10000000) {
          score += 10;
        }
      }
    }

    return {
      name: "Market",
      score: Math.min(score, 70),
      weight: DIMENSION_WEIGHTS.market,
      details: `Region: ${company.region || "Unknown"}, Listed: ${!!company.stockCode}`,
      evidence: {
        region: company.region,
        listed: !!company.stockCode,
        capital: company.registeredCapital,
      },
    };
  }
}

export const opportunityScoreEngine = {
  create: (tenantId: string) => new OpportunityScoreEngine(tenantId),
};
