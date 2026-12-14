-- AlterTable
ALTER TABLE "HouseholdNotice" ADD COLUMN     "profileIds" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "withheldAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "NoticeSettings" ADD COLUMN     "checkedAt" TIMESTAMP(3);

CREATE FUNCTION suppress_former_household() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  UPDATE "HouseholdNotice" h SET "withheldAt" = CURRENT_TIMESTAMP
   WHERE OLD.id = ANY(h."profileIds") AND h."withheldAt" IS NULL
     AND NOT EXISTS (SELECT FROM "ServerProfile" p WHERE p.id = ANY(h."profileIds")
       AND CASE WHEN p.kind = 'MINOR' THEN p."managerId" ELSE p."accountId" END = h."accountId");
  RETURN OLD;
END;
$$;
CREATE TRIGGER notice_household_change AFTER UPDATE OF "managerId", "accountId", kind ON "ServerProfile"
FOR EACH ROW EXECUTE FUNCTION suppress_former_household();
CREATE TRIGGER notice_profile_removal AFTER DELETE ON "ServerProfile"
FOR EACH ROW EXECUTE FUNCTION suppress_former_household();
