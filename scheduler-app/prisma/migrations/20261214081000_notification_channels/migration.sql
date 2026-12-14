-- AlterTable
ALTER TABLE "UserAccount" ADD COLUMN     "coverRequests" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "emailNotices" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "servingReminders" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "smsConsentAt" TIMESTAMP(3),
ADD COLUMN     "smsConsentText" TEXT,
ADD COLUMN     "smsNumber" TEXT,
ADD COLUMN     "smsVerificationAt" TIMESTAMP(3),
ADD COLUMN     "smsWithdrawnAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "ScheduleNotice" ADD COLUMN     "previousStart" TIMESTAMP(3),
ADD COLUMN     "rotaId" TEXT,
ADD COLUMN     "serviceId" TEXT,
ADD COLUMN     "withdrawnAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "HouseholdNotice" ADD COLUMN     "callerId" TEXT,
ADD COLUMN     "confirmedAt" TIMESTAMP(3),
ADD COLUMN     "smsSnapshot" TEXT;

-- AlterTable
ALTER TABLE "NoticeDelivery" ADD COLUMN     "providerId" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "NoticeDelivery_providerId_key" ON "NoticeDelivery"("providerId");
