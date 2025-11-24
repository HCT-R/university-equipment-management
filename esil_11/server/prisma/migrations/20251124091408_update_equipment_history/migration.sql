/*
  Warnings:

  - You are about to drop the column `description` on the `equipment_history` table. All the data in the column will be lost.
  - You are about to drop the column `performedBy` on the `equipment_history` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "equipment_history" DROP COLUMN "description",
DROP COLUMN "performedBy",
ADD COLUMN     "actId" TEXT,
ADD COLUMN     "date" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "notes" TEXT,
ADD COLUMN     "performedById" TEXT;
