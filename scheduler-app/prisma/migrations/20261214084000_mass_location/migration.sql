-- AlterTable
ALTER TABLE "Service" ADD COLUMN     "location" TEXT;

-- AlterTable
ALTER TABLE "ScheduleNotice" ADD COLUMN     "location" TEXT,
ADD COLUMN     "previousLocation" TEXT;
