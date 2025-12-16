-- AlterTable
ALTER TABLE "equipment_history" ADD COLUMN     "employeeId" TEXT,
ADD COLUMN     "fromLocation" TEXT,
ADD COLUMN     "toLocation" TEXT;

-- AddForeignKey
ALTER TABLE "equipment_history" ADD CONSTRAINT "equipment_history_actId_fkey" FOREIGN KEY ("actId") REFERENCES "acts"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "equipment_history" ADD CONSTRAINT "equipment_history_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "employees"("id") ON DELETE SET NULL ON UPDATE CASCADE;
