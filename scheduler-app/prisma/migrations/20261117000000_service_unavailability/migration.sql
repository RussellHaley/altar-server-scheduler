CREATE TABLE "ServiceUnavailability" (
    "id" TEXT NOT NULL,
    "profileId" TEXT NOT NULL,
    "serviceId" TEXT NOT NULL,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ServiceUnavailability_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "ServiceUnavailability_profileId_serviceId_key" ON "ServiceUnavailability"("profileId", "serviceId");
CREATE INDEX "ServiceUnavailability_serviceId_idx" ON "ServiceUnavailability"("serviceId");
ALTER TABLE "ServiceUnavailability" ADD CONSTRAINT "ServiceUnavailability_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "ServerProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ServiceUnavailability" ADD CONSTRAINT "ServiceUnavailability_serviceId_fkey" FOREIGN KEY ("serviceId") REFERENCES "Service"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ServiceUnavailability" ADD CONSTRAINT "ServiceUnavailability_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "UserAccount"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
