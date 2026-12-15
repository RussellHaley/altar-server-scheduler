ALTER TABLE "EnrollmentInvitation"
  ADD COLUMN "encryptedToken" TEXT,
  ADD COLUMN "displayName" TEXT,
  ADD COLUMN "phone" TEXT,
  ADD COLUMN "newProfile" JSONB;
