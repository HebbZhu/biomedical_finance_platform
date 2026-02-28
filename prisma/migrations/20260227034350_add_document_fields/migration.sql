-- AlterTable
ALTER TABLE "Document" ADD COLUMN     "documentType" TEXT,
ADD COLUMN     "projectId" TEXT,
ADD COLUMN     "status" TEXT NOT NULL DEFAULT 'pending',
ALTER COLUMN "sha256" DROP NOT NULL;

-- CreateTable
CREATE TABLE "Feedback" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "userId" TEXT,
    "sessionId" TEXT,
    "source" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "score" TEXT,
    "status" TEXT NOT NULL DEFAULT 'submitted',
    "query" TEXT,
    "queryType" TEXT,
    "resultIds" TEXT[],
    "relevantResults" TEXT[],
    "irrelevantResults" TEXT[],
    "resultId" TEXT,
    "resultType" TEXT,
    "queryId" TEXT,
    "relevance" BOOLEAN,
    "accuracy" DOUBLE PRECISION,
    "completeness" DOUBLE PRECISION,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Feedback_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FeedbackAnalysis" (
    "id" TEXT NOT NULL,
    "feedbackId" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "sentiment" TEXT NOT NULL,
    "topics" TEXT[],
    "severity" TEXT,
    "actionRequired" BOOLEAN NOT NULL,
    "actionSuggestion" TEXT,
    "analyzedAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FeedbackAnalysis_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ModelOptimizationSuggestion" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "feedbackIds" TEXT[],
    "modelType" TEXT NOT NULL,
    "optimizationType" TEXT NOT NULL,
    "suggestion" TEXT NOT NULL,
    "priority" TEXT NOT NULL,
    "implemented" BOOLEAN NOT NULL DEFAULT false,
    "implementedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ModelOptimizationSuggestion_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Feedback_tenantId_type_idx" ON "Feedback"("tenantId", "type");

-- CreateIndex
CREATE INDEX "Feedback_tenantId_status_idx" ON "Feedback"("tenantId", "status");

-- CreateIndex
CREATE INDEX "Feedback_tenantId_userId_idx" ON "Feedback"("tenantId", "userId");

-- CreateIndex
CREATE INDEX "Feedback_tenantId_sessionId_idx" ON "Feedback"("tenantId", "sessionId");

-- CreateIndex
CREATE INDEX "Feedback_tenantId_createdAt_idx" ON "Feedback"("tenantId", "createdAt");

-- CreateIndex
CREATE INDEX "FeedbackAnalysis_tenantId_feedbackId_idx" ON "FeedbackAnalysis"("tenantId", "feedbackId");

-- CreateIndex
CREATE INDEX "FeedbackAnalysis_tenantId_sentiment_idx" ON "FeedbackAnalysis"("tenantId", "sentiment");

-- CreateIndex
CREATE INDEX "FeedbackAnalysis_tenantId_analyzedAt_idx" ON "FeedbackAnalysis"("tenantId", "analyzedAt");

-- CreateIndex
CREATE INDEX "ModelOptimizationSuggestion_tenantId_modelType_idx" ON "ModelOptimizationSuggestion"("tenantId", "modelType");

-- CreateIndex
CREATE INDEX "ModelOptimizationSuggestion_tenantId_priority_idx" ON "ModelOptimizationSuggestion"("tenantId", "priority");

-- CreateIndex
CREATE INDEX "ModelOptimizationSuggestion_tenantId_implemented_idx" ON "ModelOptimizationSuggestion"("tenantId", "implemented");

-- CreateIndex
CREATE INDEX "ModelOptimizationSuggestion_tenantId_createdAt_idx" ON "ModelOptimizationSuggestion"("tenantId", "createdAt");

-- CreateIndex
CREATE INDEX "Document_tenantId_status_idx" ON "Document"("tenantId", "status");

-- CreateIndex
CREATE INDEX "Document_tenantId_projectId_idx" ON "Document"("tenantId", "projectId");

-- AddForeignKey
ALTER TABLE "Feedback" ADD CONSTRAINT "Feedback_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FeedbackAnalysis" ADD CONSTRAINT "FeedbackAnalysis_feedbackId_fkey" FOREIGN KEY ("feedbackId") REFERENCES "Feedback"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FeedbackAnalysis" ADD CONSTRAINT "FeedbackAnalysis_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ModelOptimizationSuggestion" ADD CONSTRAINT "ModelOptimizationSuggestion_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
