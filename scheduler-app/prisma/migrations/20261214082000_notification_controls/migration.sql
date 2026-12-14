-- AlterTable
ALTER TABLE "ScheduleNotice" ADD COLUMN     "deliveryScope" TEXT NOT NULL DEFAULT 'offline',
ADD COLUMN     "directContacts" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- CreateTable
CREATE TABLE "NoticeSettings" (
    "id" TEXT NOT NULL,
    "paused" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "NoticeSettings_pkey" PRIMARY KEY ("id")
);
