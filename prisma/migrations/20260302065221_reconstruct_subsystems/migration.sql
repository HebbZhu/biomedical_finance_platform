-- CreateTable
CREATE TABLE "IndustryHotspot" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "score" DOUBLE PRECISION NOT NULL,
    "trend" TEXT NOT NULL,
    "eventDate" TIMESTAMP(3) NOT NULL,
    "summary" TEXT,
    "details" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "IndustryHotspot_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CompanyScoringRule" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "config" JSONB NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "description" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CompanyScoringRule_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CompanyScore" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "ruleId" TEXT,
    "totalScore" DOUBLE PRECISION NOT NULL,
    "dimensionScores" JSONB NOT NULL DEFAULT '{}',
    "rank" INTEGER,
    "percentile" DOUBLE PRECISION,
    "generatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CompanyScore_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TechTrack" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "popularity" DOUBLE PRECISION NOT NULL,
    "stage" TEXT NOT NULL,
    "description" TEXT,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TechTrack_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CapitalFlowEvent" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "eventName" TEXT NOT NULL,
    "investor" TEXT,
    "companyId" TEXT NOT NULL,
    "amount" DOUBLE PRECISION NOT NULL,
    "currency" TEXT NOT NULL,
    "round" TEXT,
    "eventDate" TIMESTAMP(3) NOT NULL,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CapitalFlowEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "GraphNode" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "properties" JSONB NOT NULL DEFAULT '{}',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "GraphNode_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "GraphEdge" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "sourceId" TEXT NOT NULL,
    "targetId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "properties" JSONB NOT NULL DEFAULT '{}',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "GraphEdge_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MonitoredCompany" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'active',
    "config" JSONB NOT NULL DEFAULT '{}',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MonitoredCompany_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AlertRule" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "conditions" JSONB NOT NULL,
    "severity" TEXT NOT NULL DEFAULT 'medium',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AlertRule_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Alert" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "monitoredCompanyId" TEXT NOT NULL,
    "ruleId" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'open',
    "triggeredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "resolvedAt" TIMESTAMP(3),
    "payload" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Alert_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RiskEvent" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "monitoredCompanyId" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "severity" TEXT NOT NULL DEFAULT 'medium',
    "description" TEXT,
    "occurredAt" TIMESTAMP(3) NOT NULL,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RiskEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MonitoringReport" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "monitoredCompanyId" TEXT NOT NULL,
    "reportType" TEXT NOT NULL DEFAULT 'summary',
    "status" TEXT NOT NULL DEFAULT 'pending',
    "content" JSONB,
    "fileUrl" TEXT,
    "generatedAt" TIMESTAMP(3),
    "createdBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MonitoringReport_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InvestmentProfile" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "criteria" JSONB NOT NULL,
    "weights" JSONB NOT NULL,
    "createdBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "InvestmentProfile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InvestmentProject" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "profileId" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'potential',
    "managerId" TEXT NOT NULL,
    "notes" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "InvestmentProject_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "IndustryHotspot_tenantId_eventDate_idx" ON "IndustryHotspot"("tenantId", "eventDate");

-- CreateIndex
CREATE INDEX "IndustryHotspot_tenantId_type_idx" ON "IndustryHotspot"("tenantId", "type");

-- CreateIndex
CREATE INDEX "IndustryHotspot_tenantId_score_idx" ON "IndustryHotspot"("tenantId", "score");

-- CreateIndex
CREATE INDEX "CompanyScoringRule_tenantId_isActive_idx" ON "CompanyScoringRule"("tenantId", "isActive");

-- CreateIndex
CREATE UNIQUE INDEX "CompanyScoringRule_tenantId_name_version_key" ON "CompanyScoringRule"("tenantId", "name", "version");

-- CreateIndex
CREATE INDEX "CompanyScore_tenantId_companyId_generatedAt_idx" ON "CompanyScore"("tenantId", "companyId", "generatedAt");

-- CreateIndex
CREATE INDEX "CompanyScore_tenantId_totalScore_idx" ON "CompanyScore"("tenantId", "totalScore");

-- CreateIndex
CREATE INDEX "CompanyScore_tenantId_generatedAt_idx" ON "CompanyScore"("tenantId", "generatedAt");

-- CreateIndex
CREATE INDEX "TechTrack_tenantId_stage_idx" ON "TechTrack"("tenantId", "stage");

-- CreateIndex
CREATE INDEX "TechTrack_tenantId_popularity_idx" ON "TechTrack"("tenantId", "popularity");

-- CreateIndex
CREATE UNIQUE INDEX "TechTrack_tenantId_name_key" ON "TechTrack"("tenantId", "name");

-- CreateIndex
CREATE INDEX "CapitalFlowEvent_tenantId_companyId_eventDate_idx" ON "CapitalFlowEvent"("tenantId", "companyId", "eventDate");

-- CreateIndex
CREATE INDEX "CapitalFlowEvent_tenantId_eventDate_idx" ON "CapitalFlowEvent"("tenantId", "eventDate");

-- CreateIndex
CREATE INDEX "GraphNode_tenantId_type_idx" ON "GraphNode"("tenantId", "type");

-- CreateIndex
CREATE INDEX "GraphNode_tenantId_name_idx" ON "GraphNode"("tenantId", "name");

-- CreateIndex
CREATE UNIQUE INDEX "GraphNode_tenantId_type_name_key" ON "GraphNode"("tenantId", "type", "name");

-- CreateIndex
CREATE INDEX "GraphEdge_tenantId_sourceId_idx" ON "GraphEdge"("tenantId", "sourceId");

-- CreateIndex
CREATE INDEX "GraphEdge_tenantId_targetId_idx" ON "GraphEdge"("tenantId", "targetId");

-- CreateIndex
CREATE INDEX "GraphEdge_tenantId_type_idx" ON "GraphEdge"("tenantId", "type");

-- CreateIndex
CREATE UNIQUE INDEX "GraphEdge_tenantId_sourceId_targetId_type_key" ON "GraphEdge"("tenantId", "sourceId", "targetId", "type");

-- CreateIndex
CREATE UNIQUE INDEX "MonitoredCompany_companyId_key" ON "MonitoredCompany"("companyId");

-- CreateIndex
CREATE INDEX "MonitoredCompany_tenantId_status_idx" ON "MonitoredCompany"("tenantId", "status");

-- CreateIndex
CREATE INDEX "AlertRule_tenantId_isActive_idx" ON "AlertRule"("tenantId", "isActive");

-- CreateIndex
CREATE INDEX "AlertRule_tenantId_severity_idx" ON "AlertRule"("tenantId", "severity");

-- CreateIndex
CREATE INDEX "Alert_tenantId_status_triggeredAt_idx" ON "Alert"("tenantId", "status", "triggeredAt");

-- CreateIndex
CREATE INDEX "Alert_tenantId_monitoredCompanyId_idx" ON "Alert"("tenantId", "monitoredCompanyId");

-- CreateIndex
CREATE INDEX "Alert_tenantId_ruleId_idx" ON "Alert"("tenantId", "ruleId");

-- CreateIndex
CREATE INDEX "RiskEvent_tenantId_monitoredCompanyId_occurredAt_idx" ON "RiskEvent"("tenantId", "monitoredCompanyId", "occurredAt");

-- CreateIndex
CREATE INDEX "RiskEvent_tenantId_companyId_occurredAt_idx" ON "RiskEvent"("tenantId", "companyId", "occurredAt");

-- CreateIndex
CREATE INDEX "RiskEvent_tenantId_severity_idx" ON "RiskEvent"("tenantId", "severity");

-- CreateIndex
CREATE INDEX "MonitoringReport_tenantId_monitoredCompanyId_createdAt_idx" ON "MonitoringReport"("tenantId", "monitoredCompanyId", "createdAt");

-- CreateIndex
CREATE INDEX "MonitoringReport_tenantId_status_idx" ON "MonitoringReport"("tenantId", "status");

-- CreateIndex
CREATE INDEX "InvestmentProfile_tenantId_createdAt_idx" ON "InvestmentProfile"("tenantId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "InvestmentProfile_tenantId_name_key" ON "InvestmentProfile"("tenantId", "name");

-- CreateIndex
CREATE INDEX "InvestmentProject_tenantId_status_idx" ON "InvestmentProject"("tenantId", "status");

-- CreateIndex
CREATE INDEX "InvestmentProject_tenantId_profileId_idx" ON "InvestmentProject"("tenantId", "profileId");

-- CreateIndex
CREATE INDEX "InvestmentProject_tenantId_managerId_idx" ON "InvestmentProject"("tenantId", "managerId");

-- CreateIndex
CREATE INDEX "InvestmentProject_tenantId_companyId_idx" ON "InvestmentProject"("tenantId", "companyId");

-- AddForeignKey
ALTER TABLE "IndustryHotspot" ADD CONSTRAINT "IndustryHotspot_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CompanyScoringRule" ADD CONSTRAINT "CompanyScoringRule_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CompanyScore" ADD CONSTRAINT "CompanyScore_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CompanyScore" ADD CONSTRAINT "CompanyScore_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CompanyScore" ADD CONSTRAINT "CompanyScore_ruleId_fkey" FOREIGN KEY ("ruleId") REFERENCES "CompanyScoringRule"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TechTrack" ADD CONSTRAINT "TechTrack_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CapitalFlowEvent" ADD CONSTRAINT "CapitalFlowEvent_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CapitalFlowEvent" ADD CONSTRAINT "CapitalFlowEvent_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GraphNode" ADD CONSTRAINT "GraphNode_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GraphEdge" ADD CONSTRAINT "GraphEdge_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GraphEdge" ADD CONSTRAINT "GraphEdge_sourceId_fkey" FOREIGN KEY ("sourceId") REFERENCES "GraphNode"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GraphEdge" ADD CONSTRAINT "GraphEdge_targetId_fkey" FOREIGN KEY ("targetId") REFERENCES "GraphNode"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MonitoredCompany" ADD CONSTRAINT "MonitoredCompany_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MonitoredCompany" ADD CONSTRAINT "MonitoredCompany_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AlertRule" ADD CONSTRAINT "AlertRule_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Alert" ADD CONSTRAINT "Alert_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Alert" ADD CONSTRAINT "Alert_monitoredCompanyId_fkey" FOREIGN KEY ("monitoredCompanyId") REFERENCES "MonitoredCompany"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Alert" ADD CONSTRAINT "Alert_ruleId_fkey" FOREIGN KEY ("ruleId") REFERENCES "AlertRule"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RiskEvent" ADD CONSTRAINT "RiskEvent_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RiskEvent" ADD CONSTRAINT "RiskEvent_monitoredCompanyId_fkey" FOREIGN KEY ("monitoredCompanyId") REFERENCES "MonitoredCompany"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RiskEvent" ADD CONSTRAINT "RiskEvent_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MonitoringReport" ADD CONSTRAINT "MonitoringReport_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MonitoringReport" ADD CONSTRAINT "MonitoringReport_monitoredCompanyId_fkey" FOREIGN KEY ("monitoredCompanyId") REFERENCES "MonitoredCompany"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InvestmentProfile" ADD CONSTRAINT "InvestmentProfile_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InvestmentProject" ADD CONSTRAINT "InvestmentProject_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InvestmentProject" ADD CONSTRAINT "InvestmentProject_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InvestmentProject" ADD CONSTRAINT "InvestmentProject_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "InvestmentProfile"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- RenameIndex
ALTER INDEX "TransactionAssetCandidate_tenantId_resolutionStatus_assetKind_i" RENAME TO "TransactionAssetCandidate_tenantId_resolutionStatus_assetKi_idx";

-- RenameIndex
ALTER INDEX "TransactionAssetCandidate_tenantId_sourceRow_normalizedAssetNam" RENAME TO "TransactionAssetCandidate_tenantId_sourceRow_normalizedAsse_key";
