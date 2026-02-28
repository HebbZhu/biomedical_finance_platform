-- CreateTable
CREATE TABLE "TemporalVersion" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "entityType" TEXT NOT NULL,
    "entityId" TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "validFrom" TIMESTAMP(3) NOT NULL,
    "validTo" TIMESTAMP(3),
    "isCurrent" BOOLEAN NOT NULL DEFAULT true,
    "changes" JSONB NOT NULL,
    "source" TEXT,
    "sourceRef" TEXT,
    "createdBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TemporalVersion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TemporalRelation" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "relationType" TEXT NOT NULL,
    "sourceType" TEXT NOT NULL,
    "sourceId" TEXT NOT NULL,
    "targetType" TEXT NOT NULL,
    "targetId" TEXT NOT NULL,
    "validFrom" TIMESTAMP(3) NOT NULL,
    "validTo" TIMESTAMP(3),
    "isCurrent" BOOLEAN NOT NULL DEFAULT true,
    "properties" JSONB,
    "version" INTEGER NOT NULL,
    "source" TEXT,
    "sourceRef" TEXT,
    "createdBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TemporalRelation_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "TemporalVersion_tenantId_entityType_entityId_validFrom_idx" ON "TemporalVersion"("tenantId", "entityType", "entityId", "validFrom");

-- CreateIndex
CREATE INDEX "TemporalVersion_tenantId_entityType_entityId_isCurrent_idx" ON "TemporalVersion"("tenantId", "entityType", "entityId", "isCurrent");

-- CreateIndex
CREATE UNIQUE INDEX "TemporalVersion_entityType_entityId_version_key" ON "TemporalVersion"("entityType", "entityId", "version");

-- CreateIndex
CREATE INDEX "TemporalRelation_tenantId_relationType_validFrom_idx" ON "TemporalRelation"("tenantId", "relationType", "validFrom");

-- CreateIndex
CREATE INDEX "TemporalRelation_tenantId_sourceType_sourceId_idx" ON "TemporalRelation"("tenantId", "sourceType", "sourceId");

-- CreateIndex
CREATE INDEX "TemporalRelation_tenantId_targetType_targetId_idx" ON "TemporalRelation"("tenantId", "targetType", "targetId");

-- CreateIndex
CREATE INDEX "TemporalRelation_tenantId_isCurrent_idx" ON "TemporalRelation"("tenantId", "isCurrent");

-- CreateIndex
CREATE UNIQUE INDEX "TemporalRelation_relationType_sourceType_sourceId_targetTyp_key" ON "TemporalRelation"("relationType", "sourceType", "sourceId", "targetType", "targetId", "version");

-- AddForeignKey
ALTER TABLE "TemporalVersion" ADD CONSTRAINT "TemporalVersion_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TemporalRelation" ADD CONSTRAINT "TemporalRelation_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
