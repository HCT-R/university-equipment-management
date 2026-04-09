-- AlterTable
ALTER TABLE "users" ADD COLUMN     "can_add_employee" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "can_add_equipment" BOOLEAN NOT NULL DEFAULT false;
