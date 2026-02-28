-- CreateTable
CREATE TABLE "WeChatGroup" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "createdBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "WeChatGroup_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WeChatAccount" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "groupId" TEXT NOT NULL,
    "ghid" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "status" TEXT NOT NULL DEFAULT 'active',
    "lastFetchedAt" TIMESTAMP(3),
    "articleCount" INTEGER NOT NULL DEFAULT 0,
    "createdBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "WeChatAccount_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "WeChatGroup_tenantId_enabled_idx" ON "WeChatGroup"("tenantId", "enabled");

-- CreateIndex
CREATE UNIQUE INDEX "WeChatGroup_tenantId_name_key" ON "WeChatGroup"("tenantId", "name");

-- CreateIndex
CREATE INDEX "WeChatAccount_tenantId_groupId_idx" ON "WeChatAccount"("tenantId", "groupId");

-- CreateIndex
CREATE INDEX "WeChatAccount_tenantId_status_idx" ON "WeChatAccount"("tenantId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "WeChatAccount_tenantId_ghid_key" ON "WeChatAccount"("tenantId", "ghid");

-- AddForeignKey
ALTER TABLE "WeChatGroup" ADD CONSTRAINT "WeChatGroup_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WeChatAccount" ADD CONSTRAINT "WeChatAccount_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WeChatAccount" ADD CONSTRAINT "WeChatAccount_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "WeChatGroup"("id") ON DELETE CASCADE ON UPDATE CASCADE;
