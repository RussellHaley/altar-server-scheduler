ALTER TABLE "Service" ADD COLUMN "cancelledAt" TIMESTAMP(3);

CREATE TABLE "SchedulingBatch" (
    "id" TEXT NOT NULL,
    "actorId" TEXT NOT NULL,
    "environment" TEXT NOT NULL,
    "operation" TEXT NOT NULL,
    "input" JSONB NOT NULL,
    "preview" JSONB NOT NULL,
    "fingerprint" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "approvedAt" TIMESTAMP(3),
    "appliedAt" TIMESTAMP(3),
    "idempotencyKey" TEXT,
    "receipt" JSONB,
    CONSTRAINT "SchedulingBatch_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "SchedulingBatch_actorId_environment_idempotencyKey_key" ON "SchedulingBatch"("actorId", "environment", "idempotencyKey");
CREATE INDEX "SchedulingBatch_expiresAt_idx" ON "SchedulingBatch"("expiresAt");

CREATE TABLE "RotaPublication" (
    "id" TEXT NOT NULL,
    "rotaId" TEXT NOT NULL,
    "publishedAt" TIMESTAMP(3) NOT NULL,
    "snapshot" JSONB NOT NULL,
    CONSTRAINT "RotaPublication_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "RotaPublication_rotaId_publishedAt_key" ON "RotaPublication"("rotaId", "publishedAt");
ALTER TABLE "RotaPublication" ADD CONSTRAINT "RotaPublication_rotaId_fkey"
    FOREIGN KEY ("rotaId") REFERENCES "Rota"("id") ON DELETE CASCADE ON UPDATE CASCADE;
