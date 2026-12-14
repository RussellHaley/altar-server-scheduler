CREATE TABLE "SchedulerChat" (
    "accountId" TEXT NOT NULL,
    "includeUnpublished" BOOLEAN NOT NULL DEFAULT false,
    "version" INTEGER NOT NULL DEFAULT 0,
    "turns" JSONB NOT NULL DEFAULT '[]',
    "context" JSONB,

    CONSTRAINT "SchedulerChat_pkey" PRIMARY KEY ("accountId")
);

ALTER TABLE "SchedulerChat"
ADD CONSTRAINT "SchedulerChat_accountId_fkey"
FOREIGN KEY ("accountId") REFERENCES "UserAccount"("id") ON DELETE CASCADE ON UPDATE CASCADE;
