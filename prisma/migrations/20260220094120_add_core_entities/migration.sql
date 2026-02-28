-- CreateEnum
CREATE TYPE "LicenseType" AS ENUM ('EXCLUSIVE', 'NON_EXCLUSIVE', 'CO_DEVELOPMENT', 'ACQUISITION', 'MERGER');

-- CreateEnum
CREATE TYPE "ClinicalPhase" AS ENUM ('PRECLINICAL', 'PHASE_I', 'PHASE_Ia', 'PHASE_Ib', 'PHASE_II', 'PHASE_IIa', 'PHASE_IIb', 'PHASE_III', 'PHASE_IV', 'NDA_BLA', 'APPROVED');

-- CreateEnum
CREATE TYPE "TrialStatus" AS ENUM ('NOT_YET_RECRUITING', 'RECRUITING', 'ACTIVE', 'COMPLETED', 'TERMINATED', 'SUSPENDED', 'WITHDRAWN');

-- CreateEnum
CREATE TYPE "TransactionType" AS ENUM ('LICENSE_OUT', 'LICENSE_IN', 'ACQUISITION', 'MERGER', 'COLLABORATION', 'INVESTMENT');

-- AlterTable
ALTER TABLE "Company" ADD COLUMN     "aliases" TEXT[],
ADD COLUMN     "externalIds" JSONB,
ADD COLUMN     "standardName" TEXT,
ADD COLUMN     "unifiedCode" TEXT;

-- CreateTable
CREATE TABLE "Drug" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "standardName" TEXT NOT NULL,
    "aliases" TEXT[],
    "drugType" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "targets" TEXT[],
    "indications" TEXT[],
    "description" TEXT,
    "externalIds" JSONB,
    "createdBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Drug_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DrugLicense" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "drugId" TEXT NOT NULL,
    "licensorId" TEXT NOT NULL,
    "licenseeId" TEXT NOT NULL,
    "licenseType" "LicenseType" NOT NULL,
    "upfrontPayment" DOUBLE PRECISION,
    "milestonePayment" DOUBLE PRECISION,
    "royaltyRate" DOUBLE PRECISION,
    "totalValue" DOUBLE PRECISION,
    "territory" TEXT[],
    "rights" TEXT[],
    "announcedDate" TIMESTAMP(3) NOT NULL,
    "effectiveDate" TIMESTAMP(3),
    "description" TEXT,
    "sourceUrl" TEXT,
    "sourceType" TEXT,
    "properties" JSONB,
    "createdBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DrugLicense_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ClinicalTrial" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "drugId" TEXT NOT NULL,
    "sponsorId" TEXT NOT NULL,
    "phase" "ClinicalPhase" NOT NULL,
    "region" TEXT NOT NULL,
    "countries" TEXT[],
    "trialNumbers" JSONB NOT NULL,
    "indication" TEXT NOT NULL,
    "status" "TrialStatus" NOT NULL,
    "startDate" TIMESTAMP(3),
    "completionDate" TIMESTAMP(3),
    "enrolledPatients" INTEGER,
    "targetPatients" INTEGER,
    "primaryEndpoint" TEXT,
    "results" JSONB,
    "sourceUrl" TEXT,
    "sourceType" TEXT,
    "createdBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ClinicalTrial_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Transaction" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "transactionType" "TransactionType" NOT NULL,
    "buyerId" TEXT,
    "sellerId" TEXT,
    "drugId" TEXT,
    "amount" DOUBLE PRECISION,
    "currency" TEXT NOT NULL DEFAULT 'USD',
    "description" TEXT,
    "terms" JSONB,
    "announcedDate" TIMESTAMP(3) NOT NULL,
    "closedDate" TIMESTAMP(3),
    "sourceUrl" TEXT,
    "sourceType" TEXT,
    "createdBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Transaction_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Drug_tenantId_standardName_idx" ON "Drug"("tenantId", "standardName");

-- CreateIndex
CREATE INDEX "Drug_tenantId_drugType_idx" ON "Drug"("tenantId", "drugType");

-- CreateIndex
CREATE INDEX "Drug_tenantId_companyId_idx" ON "Drug"("tenantId", "companyId");

-- CreateIndex
CREATE INDEX "DrugLicense_tenantId_drugId_idx" ON "DrugLicense"("tenantId", "drugId");

-- CreateIndex
CREATE INDEX "DrugLicense_tenantId_licensorId_idx" ON "DrugLicense"("tenantId", "licensorId");

-- CreateIndex
CREATE INDEX "DrugLicense_tenantId_licenseeId_idx" ON "DrugLicense"("tenantId", "licenseeId");

-- CreateIndex
CREATE INDEX "DrugLicense_tenantId_announcedDate_idx" ON "DrugLicense"("tenantId", "announcedDate");

-- CreateIndex
CREATE INDEX "ClinicalTrial_tenantId_drugId_idx" ON "ClinicalTrial"("tenantId", "drugId");

-- CreateIndex
CREATE INDEX "ClinicalTrial_tenantId_sponsorId_idx" ON "ClinicalTrial"("tenantId", "sponsorId");

-- CreateIndex
CREATE INDEX "ClinicalTrial_tenantId_phase_idx" ON "ClinicalTrial"("tenantId", "phase");

-- CreateIndex
CREATE INDEX "ClinicalTrial_tenantId_region_idx" ON "ClinicalTrial"("tenantId", "region");

-- CreateIndex
CREATE INDEX "ClinicalTrial_tenantId_status_idx" ON "ClinicalTrial"("tenantId", "status");

-- CreateIndex
CREATE INDEX "Transaction_tenantId_transactionType_idx" ON "Transaction"("tenantId", "transactionType");

-- CreateIndex
CREATE INDEX "Transaction_tenantId_buyerId_idx" ON "Transaction"("tenantId", "buyerId");

-- CreateIndex
CREATE INDEX "Transaction_tenantId_sellerId_idx" ON "Transaction"("tenantId", "sellerId");

-- CreateIndex
CREATE INDEX "Transaction_tenantId_drugId_idx" ON "Transaction"("tenantId", "drugId");

-- CreateIndex
CREATE INDEX "Transaction_tenantId_announcedDate_idx" ON "Transaction"("tenantId", "announcedDate");

-- CreateIndex
CREATE INDEX "Company_tenantId_standardName_idx" ON "Company"("tenantId", "standardName");

-- CreateIndex
CREATE INDEX "Company_tenantId_unifiedCode_idx" ON "Company"("tenantId", "unifiedCode");

-- AddForeignKey
ALTER TABLE "Drug" ADD CONSTRAINT "Drug_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Drug" ADD CONSTRAINT "Drug_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DrugLicense" ADD CONSTRAINT "DrugLicense_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DrugLicense" ADD CONSTRAINT "DrugLicense_drugId_fkey" FOREIGN KEY ("drugId") REFERENCES "Drug"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DrugLicense" ADD CONSTRAINT "DrugLicense_licensorId_fkey" FOREIGN KEY ("licensorId") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DrugLicense" ADD CONSTRAINT "DrugLicense_licenseeId_fkey" FOREIGN KEY ("licenseeId") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClinicalTrial" ADD CONSTRAINT "ClinicalTrial_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClinicalTrial" ADD CONSTRAINT "ClinicalTrial_drugId_fkey" FOREIGN KEY ("drugId") REFERENCES "Drug"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClinicalTrial" ADD CONSTRAINT "ClinicalTrial_sponsorId_fkey" FOREIGN KEY ("sponsorId") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Transaction" ADD CONSTRAINT "Transaction_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Transaction" ADD CONSTRAINT "Transaction_buyerId_fkey" FOREIGN KEY ("buyerId") REFERENCES "Company"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Transaction" ADD CONSTRAINT "Transaction_sellerId_fkey" FOREIGN KEY ("sellerId") REFERENCES "Company"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Transaction" ADD CONSTRAINT "Transaction_drugId_fkey" FOREIGN KEY ("drugId") REFERENCES "Drug"("id") ON DELETE SET NULL ON UPDATE CASCADE;
