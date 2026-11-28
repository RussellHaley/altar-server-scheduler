CREATE TABLE "AssignmentWithdrawal" (
    "id" TEXT NOT NULL,
    "profileId" TEXT NOT NULL,
    "slotId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "closedAt" TIMESTAMP(3),
    CONSTRAINT "AssignmentWithdrawal_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "AssignmentWithdrawal_profileId_closedAt_idx" ON "AssignmentWithdrawal"("profileId", "closedAt");
CREATE INDEX "AssignmentWithdrawal_slotId_closedAt_idx" ON "AssignmentWithdrawal"("slotId", "closedAt");
ALTER TABLE "AssignmentWithdrawal" ADD CONSTRAINT "AssignmentWithdrawal_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "ServerProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "AssignmentWithdrawal" ADD CONSTRAINT "AssignmentWithdrawal_slotId_fkey" FOREIGN KEY ("slotId") REFERENCES "PositionSlot"("id") ON DELETE CASCADE ON UPDATE CASCADE;
