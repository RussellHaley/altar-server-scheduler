import { z } from "zod";
import { cottaStyleValues, liturgicalColourValues } from "../mass-appearance-options";

export const id = z.string().trim().min(1).max(160);
export const date = z.iso.date();
export const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
export const dateRange = { from: date, to: date };
export const page = { cursor: z.string().regex(/^\d+$/).max(5).optional(), limit: z.number().int().min(1).max(150).optional() };
const roleCode = z.string().trim().min(1).max(20);
const slotIdTarget = z.strictObject({ slotId: id });
const readableSlotTarget = z.strictObject({ date, time, roleCode, number: z.number().int().min(1).max(100), massName: z.string().trim().min(1).max(160).optional() });
const assignmentTarget = z.union([slotIdTarget, readableSlotTarget]);
export const serverImport = z.strictObject({
  schemaVersion: z.literal(1),
  profiles: z.array(z.strictObject({
    rowId: id, firstName: z.string().trim().min(1).max(80), lastName: z.string().trim().min(1).max(80),
    kind: z.enum(["ADULT", "MINOR"]), dateOfBirth: date.optional(), managerId: id.optional(),
  })).max(200),
  qualifications: z.array(z.strictObject({
    rowId: id, roleCode, profileId: id.optional(), profileRowId: id.optional(),
  }).refine((row) => Boolean(row.profileId) !== Boolean(row.profileRowId), {
    message: "Specify exactly one profileId or profileRowId.",
  })).max(1000),
});

export const rotaImport = z.strictObject({
  schemaVersion: z.literal(1), rotaId: id,
  assignments: z.array(z.union([
    z.strictObject({ rowId: id, slotId: id, profileId: id }),
    z.strictObject({ rowId: id, slotId: z.never().optional(), target: assignmentTarget, profileId: id }),
  ])).max(600),
});
export const assignmentChanges = z.strictObject({
  rotaId: id,
  changes: z.array(z.union([
    z.strictObject({ slotId: id, expectedAssignmentId: id.nullable(), expectedProfileId: id.nullable(), profileId: id.nullable() }),
    z.strictObject({ slotId: z.never().optional(), rowId: id.optional(), target: assignmentTarget, expectedAssignmentId: id.nullable(), expectedProfileId: id.nullable(), profileId: id.nullable() }),
  ])).min(1).max(200),
});
const localTime = { date, time };
const expectedMass = z.strictObject({ ...localTime, state: z.enum(["SCHEDULED", "CANCELLED"]) });
export const massChanges = z.strictObject({
  changes: z.array(z.discriminatedUnion("operation", [
    z.strictObject({
      operation: z.literal("add"), rotaId: id, name: z.string().trim().min(1).max(160), templateKey: id, ...localTime,
      cottaStyle: z.enum(cottaStyleValues).optional(), liturgicalColor: z.enum(liturgicalColourValues).optional(),
    }),
    z.strictObject({ operation: z.literal("cancel"), massId: id, expected: expectedMass }),
    z.strictObject({ operation: z.literal("reschedule"), massId: id, expected: expectedMass, ...localTime }),
  ])).min(1).max(200),
});

export const absence = z.strictObject({ profileId: id, ...dateRange });
export const deactivation = z.strictObject({ profileId: id });
export const publication = z.strictObject({ rotaId: id });
export const fill = z.strictObject({ rotaId: id, ...dateRange, includeClergy: z.boolean().optional() });
export type Operation = "servers" | "ordo" | "rota" | "assignment" | "fill" | "absence" | "deactivate" | "mass" | "publish";
