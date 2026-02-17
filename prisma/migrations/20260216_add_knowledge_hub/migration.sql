-- Knowledge item lifecycle: candidate -> confirmed -> published
CREATE TABLE "KnowledgeItem" (
  "id" TEXT NOT NULL,
  "tenantId" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "content" TEXT NOT NULL,
  "summary" TEXT,
  "status" TEXT NOT NULL,
  "projectId" TEXT,
  "sourceType" TEXT NOT NULL,
  "sourceRef" TEXT,
  "tags" JSONB,
  "documentId" TEXT,
  "documentSnippetId" TEXT,
  "contributorName" TEXT NOT NULL,
  "createdBy" TEXT,
  "confirmedBy" TEXT,
  "confirmedAt" TIMESTAMP(3),
  "publishedBy" TEXT,
  "publishedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "KnowledgeItem_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "KnowledgeChatSession" (
  "id" TEXT NOT NULL,
  "tenantId" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "createdBy" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "KnowledgeChatSession_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "KnowledgeChatMessage" (
  "id" TEXT NOT NULL,
  "tenantId" TEXT NOT NULL,
  "sessionId" TEXT NOT NULL,
  "role" TEXT NOT NULL,
  "content" TEXT NOT NULL,
  "citations" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "KnowledgeChatMessage_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "KnowledgeItem_tenantId_status_createdAt_idx"
  ON "KnowledgeItem"("tenantId", "status", "createdAt");
CREATE INDEX "KnowledgeItem_tenantId_projectId_createdAt_idx"
  ON "KnowledgeItem"("tenantId", "projectId", "createdAt");
CREATE INDEX "KnowledgeChatSession_tenantId_createdAt_idx"
  ON "KnowledgeChatSession"("tenantId", "createdAt");
CREATE INDEX "KnowledgeChatMessage_sessionId_createdAt_idx"
  ON "KnowledgeChatMessage"("sessionId", "createdAt");
CREATE INDEX "KnowledgeChatMessage_tenantId_createdAt_idx"
  ON "KnowledgeChatMessage"("tenantId", "createdAt");

ALTER TABLE "KnowledgeItem"
  ADD CONSTRAINT "KnowledgeItem_tenantId_fkey"
  FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "KnowledgeItem"
  ADD CONSTRAINT "KnowledgeItem_documentId_fkey"
  FOREIGN KEY ("documentId") REFERENCES "Document"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "KnowledgeItem"
  ADD CONSTRAINT "KnowledgeItem_documentSnippetId_fkey"
  FOREIGN KEY ("documentSnippetId") REFERENCES "DocumentSnippet"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "KnowledgeChatSession"
  ADD CONSTRAINT "KnowledgeChatSession_tenantId_fkey"
  FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "KnowledgeChatMessage"
  ADD CONSTRAINT "KnowledgeChatMessage_tenantId_fkey"
  FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "KnowledgeChatMessage"
  ADD CONSTRAINT "KnowledgeChatMessage_sessionId_fkey"
  FOREIGN KEY ("sessionId") REFERENCES "KnowledgeChatSession"("id") ON DELETE CASCADE ON UPDATE CASCADE;
