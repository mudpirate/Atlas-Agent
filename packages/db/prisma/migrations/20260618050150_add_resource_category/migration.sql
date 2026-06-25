-- CreateEnum
CREATE TYPE "ResourceCategory" AS ENUM ('GENERAL', 'BILLING', 'DOCS', 'SALES');

-- AlterTable
ALTER TABLE "Resource" ADD COLUMN     "category" "ResourceCategory" NOT NULL DEFAULT 'GENERAL';
