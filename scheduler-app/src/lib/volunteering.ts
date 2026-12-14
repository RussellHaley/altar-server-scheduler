import { recordMassNotice } from "./schedule-notices";
import { isoDateFormat } from "@/lib/calendar-date";
import { Prisma } from "@prisma/client";
import { clergyRoles } from "../../prisma/staffing-rules";
import { assignmentUnavailable, massAvailabilityInclude } from "./mass-availability";
import { massDate, massTime, parishDateKey } from "./parish-time";
import { positionLabel } from "./role-label";
import { AssignmentValidationError, savePositionAssignment } from "./assignment-management";

type VolunteerMassDetails = {
  startsAt: Date;
  liturgicalColor: string | null;
  cottaStyle: string | null;
  liturgicalTitle: string | null;
  liturgicalRank: string | null;
  servers: { id: string; role: string; name: string }[];
};

export type VolunteerOptions = { name: string; when: string; message: string; calendarMonth?: string; massDetails?: VolunteerMassDetails; choices: { id: string; label: string }[] };
export async function volunteerOptions(db: Prisma.TransactionClient, accountId: string, serviceId: string): Promise<VolunteerOptions> {
  const empty = { name: "Volunteer for a Mass", when: "", choices: [] };
  if (!accountId) throw new AssignmentValidationError("Sign in before volunteering.");
  const mass = await db.service.findFirst({ where: { id: serviceId, cancelledAt: null, rota: { state: "PUBLISHED" } }, include: { slots: { include: { assignment: { include: { profile: { select: { firstName: true, lastName: true, kind: true } } } }, requirement: { include: { role: true } } }, orderBy: [{ requirement: { displayOrder: "asc" } }, { slotNumber: "asc" }] } } });
  if (!mass) return { ...empty, message: "Volunteering is available for published Masses only." };
  const massDetails: VolunteerMassDetails = {
    startsAt: mass.startsAt,
    liturgicalColor: mass.liturgicalColor, cottaStyle: mass.cottaStyle,
    liturgicalTitle: mass.liturgicalTitle, liturgicalRank: mass.liturgicalRank,
    servers: mass.slots.filter((slot) => slot.state !== "CANCELLED" && slot.assignment).map((slot) => {
      const assignment = slot.assignment!;
      const person = assignment.profile;
      const name = person.kind === "MINOR" ? `${person.firstName} ${person.lastName.slice(0, 1)}.` : `${person.firstName} ${person.lastName}`;
      return { id: assignment.id, role: positionLabel(slot), name };
    }),
  };
  const context = { massDetails, calendarMonth: parishDateKey(mass.startsAt).slice(0, isoDateFormat.monthLength), name: mass.name, when: `${massDate(mass.startsAt)} · ${massTime(mass.startsAt)}`, choices: [] };
  if (mass.startsAt <= new Date()) return { ...context, message: "This Mass has already started. Choose an upcoming Mass." };
  const profile = await db.serverProfile.findFirst({ where: { accountId, kind: "ADULT" }, include: { qualifications: true, ...massAvailabilityInclude(serviceId) } });
  if (!profile) return { ...context, message: "Link your adult server profile in My Household before volunteering." };
  if (profile.status !== "ACTIVE") return { ...context, message: "Your server profile is inactive. Ask the scheduler to activate it before volunteering." };
  if (mass.slots.some((slot) => slot.assignment?.profileId === profile.id)) return { ...context, message: "You are already assigned to this Mass. Each server can hold one serving position." };
  if (assignmentUnavailable(profile, serviceId, mass.startsAt)) return { ...context, message: "You have marked this Mass or date unavailable. Update your availability before volunteering." };
  if (await db.assignment.findFirst({ where: { profileId: profile.id, slot: { state: "ASSIGNED", service: {
    id: { not: serviceId }, startsAt: mass.startsAt, cancelledAt: null, rota: { state: { notIn: ["CANCELLED", "REPLACED"] } },
  } } }, select: { id: true } })) return { ...context, message: "You are assigned to another Mass at the same time." };
  const qualified = new Set(profile.qualifications.map((qualification) => qualification.roleId));
  const choices = mass.slots.filter((slot) => slot.state === "OPEN" && !slot.assignment && slot.requirement.role.isActive && !clergyRoles.includes(slot.requirement.role.abbreviation) && qualified.has(slot.requirement.roleId)).map((slot) => ({ id: slot.id, label: positionLabel(slot) }));
  return { ...context, choices, message: choices.length ? "Choose a position. Confirming adds it to your serving schedule immediately." : "No unfilled serving positions match your qualifications at this Mass." };
}

export async function volunteerForPosition(tx: Prisma.TransactionClient, accountId: string, serviceId: string, slotId: string) {
  // Use the same Mass lock as scheduler edits so volunteers cannot overwrite each other or an administrator.
  await tx.$queryRaw(Prisma.sql`SELECT id FROM "Service" WHERE id = ${serviceId} FOR UPDATE`);
  const options = await volunteerOptions(tx, accountId, serviceId);
  const choice = options.choices.find((candidate) => candidate.id === slotId);
  if (!choice) throw new AssignmentValidationError(options.choices.length ? "That position is no longer available. Choose another position." : options.message, serviceId);
  const profile = await tx.serverProfile.findFirstOrThrow({ where: { accountId, kind: "ADULT", status: "ACTIVE" } });
  await recordMassNotice(tx, serviceId, "volunteer", { admins: true, profileIds: [] });
  const result = await savePositionAssignment(tx, slotId, profile.id, accountId);
  await tx.auditEvent.create({ data: { actorId: accountId, entityType: "Assignment", entityId: result.assignment.id, action: "volunteer", summary: `Volunteered as ${choice.label}`, metadata: { serviceId, profileId: profile.id, slotId } } });
  return { ...result, role: choice.label, profileId: profile.id };
}
