/*
  Warnings:

  - You are about to drop the `WeChatAccount` table. If the table is not empty, all the data it contains will be lost.

*/
-- DropForeignKey
ALTER TABLE "WeChatAccount" DROP CONSTRAINT "WeChatAccount_groupId_fkey";

-- DropForeignKey
ALTER TABLE "WeChatAccount" DROP CONSTRAINT "WeChatAccount_tenantId_fkey";

-- AlterTable
ALTER TABLE "WeChatGroup" ADD COLUMN     "ghids" TEXT[];

-- DropTable
DROP TABLE "WeChatAccount";

-- CreateTable
CREATE TABLE "WeChatArticle" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "groupId" TEXT,
    "ghid" TEXT NOT NULL,
    "biz" TEXT,
    "title" TEXT NOT NULL,
    "digest" TEXT,
    "contentUrl" TEXT NOT NULL,
    "coverImageUrl" TEXT,
    "author" TEXT,
    "publishTime" TIMESTAMP(3),
    "isOriginal" BOOLEAN NOT NULL DEFAULT false,
    "isPaid" BOOLEAN NOT NULL DEFAULT false,
    "sourceUrl" TEXT,
    "fullText" TEXT,
    "sections" JSONB,
    "images" JSONB,
    "createTime" INTEGER,
    "itemIndex" INTEGER,
    "commentTopicId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "WeChatArticle_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "WeChatArticle_tenantId_ghid_idx" ON "WeChatArticle"("tenantId", "ghid");

-- CreateIndex
CREATE INDEX "WeChatArticle_tenantId_groupId_idx" ON "WeChatArticle"("tenantId", "groupId");

-- CreateIndex
CREATE INDEX "WeChatArticle_tenantId_publishTime_idx" ON "WeChatArticle"("tenantId", "publishTime");

-- CreateIndex
CREATE UNIQUE INDEX "WeChatArticle_tenantId_contentUrl_key" ON "WeChatArticle"("tenantId", "contentUrl");

-- AddForeignKey
ALTER TABLE "WeChatArticle" ADD CONSTRAINT "WeChatArticle_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WeChatArticle" ADD CONSTRAINT "WeChatArticle_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "WeChatGroup"("id") ON DELETE SET NULL ON UPDATE CASCADE;
