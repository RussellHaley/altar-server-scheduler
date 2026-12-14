-- AlterTable
ALTER TABLE "UserAccount" ADD COLUMN     "adminPasswordHash" TEXT,
ADD COLUMN     "disabledAt" TIMESTAMP(3),
ADD COLUMN     "passwordApprovalExpiresAt" TIMESTAMP(3),
ADD COLUMN     "passwordApprovedBy" TEXT,
ADD COLUMN     "passwordAttempts" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "passwordWindow" TIMESTAMP(3),
ADD COLUMN     "verifiedEmail" TEXT;

-- CreateTable
CREATE TABLE "DeviceSession" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "childProfileId" TEXT,
    "browserHash" TEXT,

    CONSTRAINT "DeviceSession_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SignInGrant" (
    "id" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "issuerId" TEXT,
    "childProfileId" TEXT,
    "claimHash" TEXT,
    "approvalHash" TEXT,
    "approvedAt" TIMESTAMP(3),
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "purpose" TEXT NOT NULL,
    "email" TEXT,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SignInGrant_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ScheduleNotice" (
    "id" TEXT NOT NULL,
    "eventKey" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "massName" TEXT NOT NULL,
    "startsAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ScheduleNotice_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HouseholdNotice" (
    "id" TEXT NOT NULL,
    "eventId" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "readAt" TIMESTAMP(3),

    CONSTRAINT "HouseholdNotice_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "NoticeDelivery" (
    "id" TEXT NOT NULL,
    "noticeId" TEXT NOT NULL,
    "channel" TEXT NOT NULL,
    "destination" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'queued',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "nextAttemptAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "NoticeDelivery_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "DeviceSession_accountId_idx" ON "DeviceSession"("accountId");

-- CreateIndex
CREATE UNIQUE INDEX "SignInGrant_tokenHash_key" ON "SignInGrant"("tokenHash");

-- CreateIndex
CREATE INDEX "SignInGrant_accountId_purpose_createdAt_idx" ON "SignInGrant"("accountId", "purpose", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "ScheduleNotice_eventKey_key" ON "ScheduleNotice"("eventKey");

-- CreateIndex
CREATE INDEX "HouseholdNotice_accountId_readAt_idx" ON "HouseholdNotice"("accountId", "readAt");

-- CreateIndex
CREATE UNIQUE INDEX "HouseholdNotice_eventId_accountId_key" ON "HouseholdNotice"("eventId", "accountId");

-- CreateIndex
CREATE INDEX "NoticeDelivery_status_nextAttemptAt_idx" ON "NoticeDelivery"("status", "nextAttemptAt");

-- CreateIndex
CREATE UNIQUE INDEX "NoticeDelivery_noticeId_channel_destination_key" ON "NoticeDelivery"("noticeId", "channel", "destination");

-- AddForeignKey
ALTER TABLE "DeviceSession" ADD CONSTRAINT "DeviceSession_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "UserAccount"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SignInGrant" ADD CONSTRAINT "SignInGrant_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "UserAccount"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SignInGrant" ADD CONSTRAINT "SignInGrant_issuerId_fkey" FOREIGN KEY ("issuerId") REFERENCES "DeviceSession"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HouseholdNotice" ADD CONSTRAINT "HouseholdNotice_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "ScheduleNotice"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HouseholdNotice" ADD CONSTRAINT "HouseholdNotice_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "UserAccount"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NoticeDelivery" ADD CONSTRAINT "NoticeDelivery_noticeId_fkey" FOREIGN KEY ("noticeId") REFERENCES "HouseholdNotice"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Retire grants even when a child returns to their previous guardian later.
CREATE FUNCTION retire_child_access() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  DELETE FROM "SignInGrant" WHERE "childProfileId" = OLD.id;
  DELETE FROM "DeviceSession" WHERE "childProfileId" = OLD.id;
  RETURN OLD;
END;
$$;
CREATE TRIGGER guardian_change AFTER UPDATE OF "managerId", "kind", "status" ON "ServerProfile"
FOR EACH ROW WHEN (OLD."managerId" IS DISTINCT FROM NEW."managerId" OR OLD.kind <> NEW.kind OR OLD.status <> NEW.status)
EXECUTE FUNCTION retire_child_access();
CREATE TRIGGER child_removal AFTER DELETE ON "ServerProfile"
FOR EACH ROW EXECUTE FUNCTION retire_child_access();
