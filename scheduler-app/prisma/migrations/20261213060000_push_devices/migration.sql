ALTER TABLE "UserAccount" ADD COLUMN "lastPushTestAt" TIMESTAMP(3);

CREATE TABLE "PushDevice" (
    "id" UUID NOT NULL,
    "browserTokenHash" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "endpoint" TEXT NOT NULL,
    "p256dh" TEXT NOT NULL,
    "auth" TEXT NOT NULL,
    "publicKey" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PushDevice_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "PushDevice_endpoint_key" ON "PushDevice"("endpoint");
CREATE UNIQUE INDEX "PushDevice_browserTokenHash_key" ON "PushDevice"("browserTokenHash");
CREATE INDEX "PushDevice_accountId_idx" ON "PushDevice"("accountId");
ALTER TABLE "PushDevice" ADD CONSTRAINT "PushDevice_accountId_fkey"
  FOREIGN KEY ("accountId") REFERENCES "UserAccount"("id") ON DELETE CASCADE ON UPDATE CASCADE;
