CREATE TABLE "WeekdayPreference" (
    "id" TEXT NOT NULL,
    "profileId" TEXT NOT NULL,
    "dayOfWeek" INTEGER NOT NULL,
    "preferredFromMinutes" INTEGER,
    "preferredUntilMinutes" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "WeekdayPreference_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "WeekdayPreference_profileId_dayOfWeek_key" ON "WeekdayPreference"("profileId", "dayOfWeek");
CREATE INDEX "WeekdayPreference_profileId_idx" ON "WeekdayPreference"("profileId");

ALTER TABLE "WeekdayPreference" ADD CONSTRAINT "WeekdayPreference_profileId_fkey"
    FOREIGN KEY ("profileId") REFERENCES "ServerProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
