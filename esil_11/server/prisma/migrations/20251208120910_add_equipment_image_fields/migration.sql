-- AlterTable
ALTER TABLE "equipment" ADD COLUMN     "imageUrl" TEXT,
ADD COLUMN     "repairCost" DOUBLE PRECISION,
ADD COLUMN     "warrantyExpiry" TIMESTAMP(3);
