-- CreateTable
CREATE TABLE IF NOT EXISTS "Document" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "originalName" TEXT NOT NULL,
    "fileName" TEXT NOT NULL,
    "contentType" TEXT NOT NULL,
    "sizeBytes" INTEGER NOT NULL,
    "sha256" TEXT NOT NULL,
    "storagePath" TEXT NOT NULL,
    "sourceType" TEXT NOT NULL,
    "sourceRef" TEXT,
    "publishedYear" INTEGER,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Document_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ReferenceParam" (
    "id" TEXT NOT NULL,
    "scopeLevel" TEXT NOT NULL,
    "region" TEXT NOT NULL,
    "therapeuticArea" TEXT,
    "indicationKey" TEXT,
    "modality" TEXT,
    "projectId" TEXT,
    "assetKey" TEXT,
    "paramKey" TEXT NOT NULL,
    "valueNumber" DOUBLE PRECISION,
    "valueJson" JSONB,
    "unit" TEXT NOT NULL,
    "version" TEXT NOT NULL,
    "effectiveDate" TIMESTAMP(3) NOT NULL,
    "sourceType" TEXT NOT NULL,
    "sourceRef" TEXT,
    "confidence" DOUBLE PRECISION NOT NULL,
    "notes" TEXT,
    "evidenceDocumentId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ReferenceParam_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ReferenceParam_paramKey_scopeLevel_region_idx" ON "ReferenceParam"("paramKey", "scopeLevel", "region");

-- CreateIndex
CREATE INDEX "ReferenceParam_indicationKey_region_idx" ON "ReferenceParam"("indicationKey", "region");

-- CreateIndex
CREATE INDEX "ReferenceParam_projectId_paramKey_idx" ON "ReferenceParam"("projectId", "paramKey");

-- CreateIndex
CREATE INDEX "ReferenceParam_effectiveDate_idx" ON "ReferenceParam"("effectiveDate");

-- AddForeignKey
ALTER TABLE "ReferenceParam" ADD CONSTRAINT "ReferenceParam_evidenceDocumentId_fkey" FOREIGN KEY ("evidenceDocumentId") REFERENCES "Document"("id") ON DELETE SET NULL ON UPDATE CASCADE;
