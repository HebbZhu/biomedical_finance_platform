import prisma from "../../db/prisma";
import { DataQualityScore, EntityDataQualityReport } from "./types";

export class DataQualityAssessor {
  private static readonly ASSESSMENT_VERSION = "1.0.0";

  static assessCompany(company: any): DataQualityScore {
    const issues: string[] = [];
    const recommendations: string[] = [];

    const completeness = this.calculateCompanyCompleteness(
      company,
      issues,
      recommendations,
    );
    const consistency = this.calculateCompanyConsistency(
      company,
      issues,
      recommendations,
    );
    const accuracy = this.calculateCompanyAccuracy(
      company,
      issues,
      recommendations,
    );
    const timeliness = this.calculateCompanyTimeliness(
      company,
      issues,
      recommendations,
    );
    const uniqueness = this.calculateCompanyUniqueness(issues, recommendations);

    const overallScore =
      completeness * 0.3 +
      consistency * 0.25 +
      accuracy * 0.2 +
      timeliness * 0.1 +
      uniqueness * 0.15;

    return {
      completeness,
      consistency,
      accuracy,
      timeliness,
      uniqueness,
      overallScore,
      issues,
      recommendations,
    };
  }

  static assessDrug(drug: any): DataQualityScore {
    const issues: string[] = [];
    const recommendations: string[] = [];

    const completeness = this.calculateDrugCompleteness(
      drug,
      issues,
      recommendations,
    );
    const consistency = this.calculateDrugConsistency(
      drug,
      issues,
      recommendations,
    );
    const accuracy = this.calculateDrugAccuracy(drug, issues, recommendations);
    const timeliness = this.calculateDrugTimeliness(
      drug,
      issues,
      recommendations,
    );
    const uniqueness = this.calculateDrugUniqueness(issues, recommendations);

    const overallScore =
      completeness * 0.3 +
      consistency * 0.25 +
      accuracy * 0.2 +
      timeliness * 0.1 +
      uniqueness * 0.15;

    return {
      completeness,
      consistency,
      accuracy,
      timeliness,
      uniqueness,
      overallScore,
      issues,
      recommendations,
    };
  }

  static assessClinicalTrial(trial: any): DataQualityScore {
    const issues: string[] = [];
    const recommendations: string[] = [];

    const completeness = this.calculateTrialCompleteness(
      trial,
      issues,
      recommendations,
    );
    const consistency = this.calculateTrialConsistency(
      trial,
      issues,
      recommendations,
    );
    const accuracy = this.calculateTrialAccuracy(
      trial,
      issues,
      recommendations,
    );
    const timeliness = this.calculateTrialTimeliness(
      trial,
      issues,
      recommendations,
    );
    const uniqueness = this.calculateTrialUniqueness(issues, recommendations);

    const overallScore =
      completeness * 0.3 +
      consistency * 0.25 +
      accuracy * 0.2 +
      timeliness * 0.1 +
      uniqueness * 0.15;

    return {
      completeness,
      consistency,
      accuracy,
      timeliness,
      uniqueness,
      overallScore,
      issues,
      recommendations,
    };
  }

  static async generateCompanyReport(
    companyId: string,
    tenantId: string,
  ): Promise<EntityDataQualityReport> {
    const company = await prisma.company.findUnique({
      where: { id: companyId, tenantId },
    });

    if (!company) {
      throw new Error("Company not found");
    }

    const qualityScore = this.assessCompany(company);

    return {
      entityId: companyId,
      entityType: "company",
      qualityScore,
      lastAssessedAt: new Date(),
      assessmentVersion: this.ASSESSMENT_VERSION,
    };
  }

  static async generateDrugReport(
    drugId: string,
    tenantId: string,
  ): Promise<EntityDataQualityReport> {
    const drug = await prisma.drug.findUnique({
      where: { id: drugId, tenantId },
      include: { company: true },
    });

    if (!drug) {
      throw new Error("Drug not found");
    }

    const qualityScore = this.assessDrug(drug);

    return {
      entityId: drugId,
      entityType: "drug",
      qualityScore,
      lastAssessedAt: new Date(),
      assessmentVersion: this.ASSESSMENT_VERSION,
    };
  }

  static async batchAssessCompanies(
    tenantId: string,
  ): Promise<EntityDataQualityReport[]> {
    const companies = await prisma.company.findMany({
      where: { tenantId },
    });

    const reports: EntityDataQualityReport[] = [];

    for (const company of companies) {
      const qualityScore = this.assessCompany(company);
      reports.push({
        entityId: company.id,
        entityType: "company",
        qualityScore,
        lastAssessedAt: new Date(),
        assessmentVersion: this.ASSESSMENT_VERSION,
      });
    }

    return reports;
  }

  static async batchAssessDrugs(
    tenantId: string,
  ): Promise<EntityDataQualityReport[]> {
    const drugs = await prisma.drug.findMany({
      where: { tenantId },
    });

    const reports: EntityDataQualityReport[] = [];

    for (const drug of drugs) {
      const qualityScore = this.assessDrug(drug);
      reports.push({
        entityId: drug.id,
        entityType: "drug",
        qualityScore,
        lastAssessedAt: new Date(),
        assessmentVersion: this.ASSESSMENT_VERSION,
      });
    }

    return reports;
  }

  private static calculateCompanyCompleteness(
    company: any,
    issues: string[],
    recommendations: string[],
  ): number {
    let score = 0;
    const fields = [
      { key: "name", weight: 0.2 },
      { key: "normalizedName", weight: 0.1 },
      { key: "stockCode", weight: 0.15 },
      { key: "unifiedCode", weight: 0.1 },
      { key: "region", weight: 0.1 },
      { key: "industry", weight: 0.1 },
      { key: "establishmentDate", weight: 0.1 },
      { key: "businessScope", weight: 0.15 },
    ];

    for (const field of fields) {
      if (company[field.key]) {
        score += field.weight;
      } else {
        issues.push(`Missing required field: ${field.key}`);
        recommendations.push(`Add ${field.key} information`);
      }
    }

    return score;
  }

  private static calculateCompanyConsistency(
    company: any,
    issues: string[],
    recommendations: string[],
  ): number {
    let score = 1.0;

    if (company.name && company.normalizedName) {
      const nameContainsNormalized = company.name
        .toLowerCase()
        .includes(company.normalizedName.toLowerCase());
      if (!nameContainsNormalized) {
        score -= 0.2;
        issues.push("Name and normalizedName are inconsistent");
        recommendations.push(
          "Ensure normalizedName is a normalized version of name",
        );
      }
    }

    if (company.stockCode && !company.stockExchange) {
      score -= 0.1;
      issues.push("stockCode provided but stockExchange missing");
      recommendations.push("Add stockExchange when stockCode is provided");
    }

    return Math.max(score, 0);
  }

  private static calculateCompanyAccuracy(
    company: any,
    issues: string[],
    recommendations: string[],
  ): number {
    let score = 1.0;

    if (company.unifiedCode) {
      const unifiedCodeRegex =
        /^[0-9A-HJ-NPQRTUWXY]{2}\d{6}[0-9A-HJ-NPQRTUWXY]{10}$/;
      if (!unifiedCodeRegex.test(company.unifiedCode)) {
        score -= 0.3;
        issues.push("unifiedCode format is invalid");
        recommendations.push("Verify and correct unifiedCode format");
      }
    }

    if (company.establishmentDate) {
      const establishDate = new Date(company.establishmentDate);
      const now = new Date();
      if (establishDate > now) {
        score -= 0.2;
        issues.push("establishmentDate is in the future");
        recommendations.push("Correct establishmentDate to a past date");
      }
    }

    return Math.max(score, 0);
  }

  private static calculateCompanyTimeliness(
    company: any,
    issues: string[],
    recommendations: string[],
  ): number {
    let score = 0.8;

    const updatedAt = new Date(company.updatedAt);
    const now = new Date();
    const daysSinceUpdate =
      (now.getTime() - updatedAt.getTime()) / (1000 * 60 * 60 * 24);

    if (daysSinceUpdate > 365) {
      score -= 0.3;
      issues.push("Company data hasn't been updated in over a year");
      recommendations.push("Review and update company information");
    } else if (daysSinceUpdate > 180) {
      score -= 0.1;
      issues.push("Company data is older than 6 months");
      recommendations.push("Consider updating company information");
    }

    return Math.max(score, 0);
  }

  private static calculateCompanyUniqueness(
    issues: string[],
    recommendations: string[],
  ): number {
    return 1.0;
  }

  private static calculateDrugCompleteness(
    drug: any,
    issues: string[],
    recommendations: string[],
  ): number {
    let score = 0;
    const fields = [
      { key: "standardName", weight: 0.25 },
      { key: "drugType", weight: 0.2 },
      { key: "companyId", weight: 0.2 },
      { key: "targets", weight: 0.15 },
      { key: "indications", weight: 0.15 },
      { key: "description", weight: 0.05 },
    ];

    for (const field of fields) {
      const value = drug[field.key];
      if (value && (Array.isArray(value) ? value.length > 0 : true)) {
        score += field.weight;
      } else {
        issues.push(`Missing required field: ${field.key}`);
        recommendations.push(`Add ${field.key} information`);
      }
    }

    return score;
  }

  private static calculateDrugConsistency(
    drug: any,
    issues: string[],
    recommendations: string[],
  ): number {
    let score = 1.0;

    if (drug.targets && !Array.isArray(drug.targets)) {
      score -= 0.2;
      issues.push("targets should be an array");
      recommendations.push("Ensure targets is stored as an array");
    }

    if (drug.indications && !Array.isArray(drug.indications)) {
      score -= 0.2;
      issues.push("indications should be an array");
      recommendations.push("Ensure indications is stored as an array");
    }

    return Math.max(score, 0);
  }

  private static calculateDrugAccuracy(
    drug: any,
    issues: string[],
    recommendations: string[],
  ): number {
    return 1.0;
  }

  private static calculateDrugTimeliness(
    drug: any,
    issues: string[],
    recommendations: string[],
  ): number {
    let score = 0.8;

    const updatedAt = new Date(drug.updatedAt);
    const now = new Date();
    const daysSinceUpdate =
      (now.getTime() - updatedAt.getTime()) / (1000 * 60 * 60 * 24);

    if (daysSinceUpdate > 365) {
      score -= 0.3;
      issues.push("Drug data hasn't been updated in over a year");
      recommendations.push("Review and update drug information");
    }

    return Math.max(score, 0);
  }

  private static calculateDrugUniqueness(
    issues: string[],
    recommendations: string[],
  ): number {
    return 1.0;
  }

  private static calculateTrialCompleteness(
    trial: any,
    issues: string[],
    recommendations: string[],
  ): number {
    let score = 0;
    const fields = [
      { key: "phase", weight: 0.2 },
      { key: "indication", weight: 0.2 },
      { key: "status", weight: 0.2 },
      { key: "region", weight: 0.1 },
      { key: "sponsorId", weight: 0.15 },
      { key: "drugId", weight: 0.15 },
    ];

    for (const field of fields) {
      if (trial[field.key]) {
        score += field.weight;
      } else {
        issues.push(`Missing required field: ${field.key}`);
        recommendations.push(`Add ${field.key} information`);
      }
    }

    return score;
  }

  private static calculateTrialConsistency(
    trial: any,
    issues: string[],
    recommendations: string[],
  ): number {
    let score = 1.0;

    if (trial.startDate && trial.completionDate) {
      const startDate = new Date(trial.startDate);
      const completionDate = new Date(trial.completionDate);
      if (completionDate < startDate) {
        score -= 0.3;
        issues.push("completionDate is before startDate");
        recommendations.push("Ensure completionDate is after startDate");
      }
    }

    if (trial.enrolledPatients && trial.targetPatients) {
      if (trial.enrolledPatients > trial.targetPatients) {
        score -= 0.1;
        issues.push("enrolledPatients exceeds targetPatients");
        recommendations.push("Verify patient counts");
      }
    }

    return Math.max(score, 0);
  }

  private static calculateTrialAccuracy(
    trial: any,
    issues: string[],
    recommendations: string[],
  ): number {
    return 1.0;
  }

  private static calculateTrialTimeliness(
    trial: any,
    issues: string[],
    recommendations: string[],
  ): number {
    return 0.9;
  }

  private static calculateTrialUniqueness(
    issues: string[],
    recommendations: string[],
  ): number {
    return 1.0;
  }
}
