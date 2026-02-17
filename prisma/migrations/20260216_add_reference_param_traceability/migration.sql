ALTER TABLE "ReferenceParam"
  ADD COLUMN IF NOT EXISTS "indicationName" TEXT,
  ADD COLUMN IF NOT EXISTS "relationType" TEXT NOT NULL DEFAULT 'company',
  ADD COLUMN IF NOT EXISTS "pipelineName" TEXT,
  ADD COLUMN IF NOT EXISTS "logicType" TEXT,
  ADD COLUMN IF NOT EXISTS "logicSummary" TEXT,
  ADD COLUMN IF NOT EXISTS "formulaExpression" TEXT,
  ADD COLUMN IF NOT EXISTS "formulaInputs" JSONB;

UPDATE "ReferenceParam"
SET "relationType" = CASE
  WHEN COALESCE("indicationKey", '') <> ''
    OR COALESCE("indicationName", '') <> ''
    OR COALESCE("assetKey", '') <> ''
    OR COALESCE("therapeuticArea", '') <> ''
    OR COALESCE("modality", '') <> ''
  THEN 'pipeline'
  ELSE 'company'
END
WHERE "relationType" IS NULL OR "relationType" = '';

CREATE INDEX IF NOT EXISTS "ReferenceParam_tenantId_relationType_createdAt_idx"
  ON "ReferenceParam"("tenantId", "relationType", "createdAt");
