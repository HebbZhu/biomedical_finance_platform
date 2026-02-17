-- CreateTable
CREATE TABLE "Tenant" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'active',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Tenant_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ApiKey" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "keyHash" TEXT NOT NULL,
    "role" TEXT NOT NULL,
    "lastUsedAt" TIMESTAMP(3),
    "revokedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ApiKey_pkey" PRIMARY KEY ("id")
);

-- Add defaults tenant for migration backfill
INSERT INTO "Tenant" ("id", "name", "status", "createdAt", "updatedAt")
SELECT 'tenant-default', 'Default Tenant', 'active', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM "Tenant");

-- AlterTable
ALTER TABLE "ValuationTask"
  ADD COLUMN "tenantId" TEXT,
  ADD COLUMN "progress" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "errorMessage" TEXT,
  ADD COLUMN "startedAt" TIMESTAMP(3),
  ADD COLUMN "completedAt" TIMESTAMP(3);

ALTER TABLE "AnalysisTask"
  ADD COLUMN "tenantId" TEXT,
  ADD COLUMN "errorMessage" TEXT,
  ADD COLUMN "startedAt" TIMESTAMP(3),
  ADD COLUMN "completedAt" TIMESTAMP(3);

ALTER TABLE "Document"
  ADD COLUMN "tenantId" TEXT;

ALTER TABLE "DocumentSnippet"
  ADD COLUMN "tenantId" TEXT;

ALTER TABLE "ReferenceParam"
  ADD COLUMN "tenantId" TEXT;

-- Backfill tenant ids
UPDATE "ValuationTask" SET "tenantId" = (SELECT "id" FROM "Tenant" ORDER BY "createdAt" ASC LIMIT 1) WHERE "tenantId" IS NULL;
UPDATE "AnalysisTask" SET "tenantId" = (SELECT "id" FROM "Tenant" ORDER BY "createdAt" ASC LIMIT 1) WHERE "tenantId" IS NULL;
UPDATE "Document" SET "tenantId" = (SELECT "id" FROM "Tenant" ORDER BY "createdAt" ASC LIMIT 1) WHERE "tenantId" IS NULL;
UPDATE "DocumentSnippet" SET "tenantId" = (SELECT "id" FROM "Tenant" ORDER BY "createdAt" ASC LIMIT 1) WHERE "tenantId" IS NULL;
UPDATE "ReferenceParam" SET "tenantId" = (SELECT "id" FROM "Tenant" ORDER BY "createdAt" ASC LIMIT 1) WHERE "tenantId" IS NULL;

-- Enforce not-null after backfill
ALTER TABLE "ValuationTask" ALTER COLUMN "tenantId" SET NOT NULL;
ALTER TABLE "AnalysisTask" ALTER COLUMN "tenantId" SET NOT NULL;
ALTER TABLE "Document" ALTER COLUMN "tenantId" SET NOT NULL;
ALTER TABLE "DocumentSnippet" ALTER COLUMN "tenantId" SET NOT NULL;
ALTER TABLE "ReferenceParam" ALTER COLUMN "tenantId" SET NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "Tenant_name_key" ON "Tenant"("name");
CREATE UNIQUE INDEX "ApiKey_keyHash_key" ON "ApiKey"("keyHash");
CREATE INDEX "ApiKey_tenantId_role_idx" ON "ApiKey"("tenantId", "role");
CREATE INDEX "ValuationTask_tenantId_createdAt_idx" ON "ValuationTask"("tenantId", "createdAt");
CREATE INDEX "AnalysisTask_tenantId_createdAt_idx" ON "AnalysisTask"("tenantId", "createdAt");
CREATE INDEX "Document_tenantId_createdAt_idx" ON "Document"("tenantId", "createdAt");
CREATE INDEX "DocumentSnippet_tenantId_createdAt_idx" ON "DocumentSnippet"("tenantId", "createdAt");
CREATE INDEX "ReferenceParam_tenantId_createdAt_idx" ON "ReferenceParam"("tenantId", "createdAt");

-- AddForeignKey
ALTER TABLE "ApiKey" ADD CONSTRAINT "ApiKey_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "ValuationTask" ADD CONSTRAINT "ValuationTask_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "AnalysisTask" ADD CONSTRAINT "AnalysisTask_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Document" ADD CONSTRAINT "Document_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "DocumentSnippet" ADD CONSTRAINT "DocumentSnippet_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "ReferenceParam" ADD CONSTRAINT "ReferenceParam_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
