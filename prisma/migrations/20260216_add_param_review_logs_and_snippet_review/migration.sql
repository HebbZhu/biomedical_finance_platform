-- Document snippet AI extraction + human review fields
ALTER TABLE "DocumentSnippet"
  ADD COLUMN IF NOT EXISTS "extractionModel" TEXT,
  ADD COLUMN IF NOT EXISTS "extractionConfidence" DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS "reviewStatus" TEXT NOT NULL DEFAULT 'pending',
  ADD COLUMN IF NOT EXISTS "reviewedBy" TEXT,
  ADD COLUMN IF NOT EXISTS "reviewedAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "reviewComment" TEXT;

-- Parameter approval history records
CREATE TABLE IF NOT EXISTS "ReferenceParamReviewLog" (
  "id" TEXT NOT NULL,
  "tenantId" TEXT NOT NULL,
  "referenceParamId" TEXT NOT NULL,
  "action" TEXT NOT NULL,
  "actor" TEXT NOT NULL,
  "comment" TEXT,
  "meta" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ReferenceParamReviewLog_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "ReferenceParamReviewLog_referenceParamId_createdAt_idx"
  ON "ReferenceParamReviewLog"("referenceParamId", "createdAt");

CREATE INDEX IF NOT EXISTS "ReferenceParamReviewLog_tenantId_createdAt_idx"
  ON "ReferenceParamReviewLog"("tenantId", "createdAt");

ALTER TABLE "ReferenceParamReviewLog"
  ADD CONSTRAINT "ReferenceParamReviewLog_tenantId_fkey"
  FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "ReferenceParamReviewLog"
  ADD CONSTRAINT "ReferenceParamReviewLog_referenceParamId_fkey"
  FOREIGN KEY ("referenceParamId") REFERENCES "ReferenceParam"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;
