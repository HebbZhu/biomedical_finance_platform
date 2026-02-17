-- Create analytics event table for page-view / test-action observability
CREATE TABLE "AnalyticsEvent" (
  "id" TEXT NOT NULL,
  "tenantId" TEXT NOT NULL,
  "eventType" TEXT NOT NULL,
  "actorName" TEXT,
  "actorApiKeyId" TEXT,
  "sessionId" TEXT,
  "clientId" TEXT,
  "requestPath" TEXT,
  "requestMethod" TEXT,
  "pagePath" TEXT,
  "ipAddress" TEXT,
  "userAgent" TEXT,
  "referrer" TEXT,
  "metadata" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "AnalyticsEvent_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "AnalyticsEvent"
  ADD CONSTRAINT "AnalyticsEvent_tenantId_fkey"
  FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE INDEX "AnalyticsEvent_tenantId_createdAt_idx" ON "AnalyticsEvent"("tenantId", "createdAt");
CREATE INDEX "AnalyticsEvent_tenantId_eventType_createdAt_idx" ON "AnalyticsEvent"("tenantId", "eventType", "createdAt");
CREATE INDEX "AnalyticsEvent_tenantId_actorName_createdAt_idx" ON "AnalyticsEvent"("tenantId", "actorName", "createdAt");
CREATE INDEX "AnalyticsEvent_tenantId_sessionId_createdAt_idx" ON "AnalyticsEvent"("tenantId", "sessionId", "createdAt");
