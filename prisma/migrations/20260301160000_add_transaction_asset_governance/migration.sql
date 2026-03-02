-- CreateEnum
CREATE TYPE "TransactionAssetKind" AS ENUM ('DRUG', 'PLATFORM', 'TECHNOLOGY', 'PACKAGE', 'OTHER');

-- CreateEnum
CREATE TYPE "TransactionAssetResolutionStatus" AS ENUM ('PENDING', 'RESOLVED', 'BLOCKED', 'IGNORED');

-- CreateEnum
CREATE TYPE "AliasReviewStatus" AS ENUM ('PENDING', 'APPROVED', 'BLOCKED');

-- CreateTable
CREATE TABLE "TransactionAssetCandidate" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "transactionId" TEXT,
    "sourceRow" TEXT NOT NULL DEFAULT '',
    "sourceFile" TEXT,
    "dealName" TEXT,
    "assetRawName" TEXT NOT NULL,
    "normalizedAssetName" TEXT NOT NULL,
    "assetKind" "TransactionAssetKind" NOT NULL,
    "resolutionStatus" "TransactionAssetResolutionStatus" NOT NULL DEFAULT 'PENDING',
    "resolvedDrugId" TEXT,
    "matchedBy" TEXT,
    "confidence" DOUBLE PRECISION,
    "suggestions" JSONB,
    "qualityMeta" JSONB,
    "metadata" JSONB,
    "lastSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TransactionAssetCandidate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TransactionAssetAliasReview" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "aliasRaw" TEXT NOT NULL,
    "normalizedAlias" TEXT NOT NULL,
    "assetKind" "TransactionAssetKind",
    "status" "AliasReviewStatus" NOT NULL DEFAULT 'PENDING',
    "canonicalDrugId" TEXT,
    "canonicalDrugName" TEXT,
    "source" TEXT,
    "confidence" DOUBLE PRECISION,
    "usage" INTEGER NOT NULL DEFAULT 0,
    "notes" TEXT,
    "lastSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reviewedBy" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TransactionAssetAliasReview_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "TransactionAssetCandidate_tenantId_sourceRow_normalizedAssetName_key" ON "TransactionAssetCandidate"("tenantId", "sourceRow", "normalizedAssetName");

-- CreateIndex
CREATE INDEX "TransactionAssetCandidate_tenantId_resolutionStatus_assetKind_idx" ON "TransactionAssetCandidate"("tenantId", "resolutionStatus", "assetKind");

-- CreateIndex
CREATE INDEX "TransactionAssetCandidate_tenantId_transactionId_idx" ON "TransactionAssetCandidate"("tenantId", "transactionId");

-- CreateIndex
CREATE INDEX "TransactionAssetCandidate_tenantId_resolvedDrugId_idx" ON "TransactionAssetCandidate"("tenantId", "resolvedDrugId");

-- CreateIndex
CREATE INDEX "TransactionAssetCandidate_tenantId_normalizedAssetName_idx" ON "TransactionAssetCandidate"("tenantId", "normalizedAssetName");

-- CreateIndex
CREATE UNIQUE INDEX "TransactionAssetAliasReview_tenantId_normalizedAlias_key" ON "TransactionAssetAliasReview"("tenantId", "normalizedAlias");

-- CreateIndex
CREATE INDEX "TransactionAssetAliasReview_tenantId_status_updatedAt_idx" ON "TransactionAssetAliasReview"("tenantId", "status", "updatedAt");

-- CreateIndex
CREATE INDEX "TransactionAssetAliasReview_tenantId_canonicalDrugId_idx" ON "TransactionAssetAliasReview"("tenantId", "canonicalDrugId");

-- AddForeignKey
ALTER TABLE "TransactionAssetCandidate" ADD CONSTRAINT "TransactionAssetCandidate_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TransactionAssetCandidate" ADD CONSTRAINT "TransactionAssetCandidate_transactionId_fkey" FOREIGN KEY ("transactionId") REFERENCES "Transaction"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TransactionAssetCandidate" ADD CONSTRAINT "TransactionAssetCandidate_resolvedDrugId_fkey" FOREIGN KEY ("resolvedDrugId") REFERENCES "Drug"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TransactionAssetAliasReview" ADD CONSTRAINT "TransactionAssetAliasReview_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TransactionAssetAliasReview" ADD CONSTRAINT "TransactionAssetAliasReview_canonicalDrugId_fkey" FOREIGN KEY ("canonicalDrugId") REFERENCES "Drug"("id") ON DELETE SET NULL ON UPDATE CASCADE;
