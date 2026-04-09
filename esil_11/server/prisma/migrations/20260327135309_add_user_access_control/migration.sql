-- AlterTable
ALTER TABLE "users" ADD COLUMN     "allowed_act_types" TEXT,
ADD COLUMN     "allowed_departments" TEXT,
ADD COLUMN     "can_delete_acts" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "can_edit_acts" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "can_export_acts" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "is_active" BOOLEAN NOT NULL DEFAULT true;
