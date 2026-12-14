CREATE FUNCTION retire_rota_notices() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  UPDATE "ScheduleNotice" SET "withdrawnAt" = CURRENT_TIMESTAMP
  WHERE "rotaId" = OLD.id AND "withdrawnAt" IS NULL;
  RETURN OLD;
END;
$$;
CREATE TRIGGER retire_closed_rota_notices AFTER UPDATE OF state ON "Rota"
FOR EACH ROW WHEN (OLD.state = 'PUBLISHED' AND NEW.state <> 'PUBLISHED') EXECUTE FUNCTION retire_rota_notices();
CREATE TRIGGER retire_deleted_rota_notices AFTER DELETE ON "Rota"
FOR EACH ROW EXECUTE FUNCTION retire_rota_notices();

CREATE FUNCTION retire_deleted_mass_notices() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  UPDATE "ScheduleNotice" SET "withdrawnAt" = CURRENT_TIMESTAMP
  WHERE "serviceId" = OLD.id AND kind <> 'cancelled' AND "withdrawnAt" IS NULL;
  RETURN OLD;
END;
$$;
CREATE TRIGGER retire_deleted_mass_notices AFTER DELETE ON "Service"
FOR EACH ROW EXECUTE FUNCTION retire_deleted_mass_notices();

CREATE FUNCTION retire_withdrawn_reminder() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  UPDATE "HouseholdNotice" h SET "withheldAt" = CURRENT_TIMESTAMP
  FROM "ScheduleNotice" n JOIN "PositionSlot" s ON s."serviceId" = n."serviceId"
  WHERE n.id = h."eventId" AND n.kind = 'reminder' AND s.id = OLD."slotId"
    AND h."withheldAt" IS NULL AND OLD."profileId" = ANY(h."profileIds")
    AND NOT EXISTS (
      SELECT 1 FROM "Assignment" a JOIN "PositionSlot" slot ON slot.id = a."slotId"
      JOIN "ServerProfile" p ON p.id = a."profileId"
      WHERE slot."serviceId" = n."serviceId" AND slot.state = 'ASSIGNED'
        AND CASE WHEN p.kind = 'MINOR' THEN p."managerId" ELSE p."accountId" END = h."accountId"
    );
  RETURN OLD;
END;
$$;
CREATE TRIGGER retire_removed_assignment_reminder AFTER DELETE ON "Assignment"
FOR EACH ROW EXECUTE FUNCTION retire_withdrawn_reminder();
CREATE TRIGGER retire_replaced_assignment_reminder AFTER UPDATE OF "profileId" ON "Assignment"
FOR EACH ROW WHEN (NEW."profileId" <> OLD."profileId") EXECUTE FUNCTION retire_withdrawn_reminder();
