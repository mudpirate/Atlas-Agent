-- CreateEnum
CREATE TYPE "GapType" AS ENUM ('SEARCH_MISS', 'ESCALATION');

-- CreateEnum
CREATE TYPE "CandidateStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

-- CreateEnum
CREATE TYPE "CandidateSource" AS ENUM ('GAP_SYNTHESIS', 'HUMAN_REPLY');

-- AlterEnum
ALTER TYPE "ResourceSourceType" ADD VALUE 'LEARNED';

-- CreateTable
CREATE TABLE "KnowledgeGap" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "conversationId" TEXT,
    "question" TEXT NOT NULL,
    "normalized" TEXT NOT NULL,
    "category" "ResourceCategory" NOT NULL DEFAULT 'GENERAL',
    "type" "GapType" NOT NULL,
    "occurrences" INTEGER NOT NULL DEFAULT 1,
    "status" TEXT NOT NULL DEFAULT 'open',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "KnowledgeGap_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "KnowledgeCandidate" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "gapId" TEXT,
    "conversationId" TEXT,
    "source" "CandidateSource" NOT NULL,
    "question" TEXT NOT NULL,
    "draftAnswer" TEXT NOT NULL,
    "category" "ResourceCategory" NOT NULL DEFAULT 'GENERAL',
    "confidence" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "status" "CandidateStatus" NOT NULL DEFAULT 'PENDING',
    "resourceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reviewedAt" TIMESTAMP(3),

    CONSTRAINT "KnowledgeCandidate_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "KnowledgeGap_workspaceId_status_idx" ON "KnowledgeGap"("workspaceId", "status");

-- CreateIndex
CREATE INDEX "KnowledgeGap_workspaceId_normalized_idx" ON "KnowledgeGap"("workspaceId", "normalized");

-- CreateIndex
CREATE INDEX "KnowledgeCandidate_workspaceId_status_idx" ON "KnowledgeCandidate"("workspaceId", "status");

-- AddForeignKey
ALTER TABLE "KnowledgeGap" ADD CONSTRAINT "KnowledgeGap_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "KnowledgeCandidate" ADD CONSTRAINT "KnowledgeCandidate_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
