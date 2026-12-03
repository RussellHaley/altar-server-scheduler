import { prisma } from "./prisma";
import { positionLabel } from "./role-label";

// The calendar supplies already-authorized Mass IDs; personal markers only belong to the signed-in adult.
export async function ownCalendarRoles(accountId: string | undefined, serviceIds: string[]) {
  if (!accountId || serviceIds.length === 0) return new Map<string, string>();
  const assignments = await prisma.assignment.findMany({
    where: { profile: { kind: "ADULT", accountId }, slot: { state: "ASSIGNED", serviceId: { in: serviceIds } } },
    select: { slot: { select: { serviceId: true, slotNumber: true, requirement: { select: { requiredCount: true, role: { select: { name: true, abbreviation: true } } } } } } },
  });
  return new Map(assignments.map(({ slot }) => [slot.serviceId, positionLabel(slot)]));
}


export async function ownCalendarUndos(accountId: string | undefined, serviceIds: string[]) {
  const byMass = new Map<string, { id: string; role: string }>();
  if (!accountId || serviceIds.length === 0) return byMass;
  const withdrawals = await prisma.assignmentWithdrawal.findMany({
    where: { closedAt: null, profile: { accountId, kind: "ADULT" }, slot: { serviceId: { in: serviceIds }, state: "OPEN", assignment: null, service: { cancelledAt: null, startsAt: { gt: new Date() }, rota: { state: "PUBLISHED" } } } },
    include: { slot: { include: { requirement: { include: { role: true } } } } }, orderBy: [{ createdAt: "desc" }, { id: "desc" }],
  });
  for (const withdrawal of withdrawals) if (!byMass.has(withdrawal.slot.serviceId)) byMass.set(withdrawal.slot.serviceId, { id: withdrawal.id, role: positionLabel(withdrawal.slot) });
  return byMass;
}

// Managed minors are visible only to their managing account; personal withdrawal controls remain adult-only.
export async function householdCalendarRoles(accountId: string | undefined, serviceIds: string[]) {
  const byMass = new Map<string, { name: string; role: string }[]>();
  if (!accountId || serviceIds.length === 0) return byMass;
  const assignments = await prisma.assignment.findMany({
    where: { profile: { kind: "MINOR", managerId: accountId }, slot: { state: "ASSIGNED", serviceId: { in: serviceIds } } },
    select: { profile: { select: { firstName: true, lastName: true } }, slot: { select: { serviceId: true, slotNumber: true, requirement: { select: { requiredCount: true, role: { select: { name: true, abbreviation: true } } } } } } },
    orderBy: [{ profile: { firstName: "asc" } }, { profile: { lastName: "asc" } }, { id: "asc" }],
  });
  for (const { profile, slot } of assignments) {
    const roles = byMass.get(slot.serviceId) ?? [];
    roles.push({ name: `${profile.firstName} ${profile.lastName.slice(0, 1)}.`, role: positionLabel(slot) });
    byMass.set(slot.serviceId, roles);
  }
  return byMass;
}
