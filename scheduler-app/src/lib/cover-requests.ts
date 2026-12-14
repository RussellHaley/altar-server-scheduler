import { randomUUID } from "node:crypto";
import type { Prisma } from "@prisma/client";
import { assignmentUnavailable, massAvailabilityInclude } from "./mass-availability";
import { recordMassNotice } from "./schedule-notices";
import { clergyRoles } from "../../prisma/staffing-rules";

export async function requestCover(tx: Prisma.TransactionClient, id: string, actorId: string) {
  const pos = await tx.positionSlot.findUniqueOrThrow({ where: { id } });
  await tx.$queryRaw`SELECT id FROM "Service" WHERE id = ${pos.serviceId} FOR UPDATE`;
  const slot = await tx.positionSlot.findUniqueOrThrow({ where: { id }, include: { assignment: true, requirement: { include: { role: true } }, service: { include: { rota: true } } } });
  const mass = slot.service;
  if (slot.assignment || slot.state !== "OPEN" || mass.cancelledAt || mass.startsAt <= new Date() || mass.rota.state !== "PUBLISHED" ||
    !slot.requirement.role.isActive || clergyRoles.includes(slot.requirement.role.abbreviation)) throw new Error("Only open serving positions on upcoming published Masses can request cover.");
  const profiles = await tx.serverProfile.findMany({ where: { kind: "ADULT", status: "ACTIVE", account: { coverRequests: true, disabledAt: null },
    qualifications: { some: { roleId: slot.requirement.roleId } }, assignments: { none: { slot: { state: "ASSIGNED", service: { startsAt: mass.startsAt, cancelledAt: null, rota: { state: { notIn: ["CANCELLED", "REPLACED"] } } } } } } },
    include: massAvailabilityInclude(mass.id) });
  const prefix = "cover/" + id + "/";
  if (await tx.scheduleNotice.count({ where: { eventKey: { startsWith: prefix }, withdrawnAt: null } })) return;
  await recordMassNotice(tx, mass.id, "cover", { key: prefix + randomUUID(), profileIds: profiles.filter(p => !assignmentUnavailable(p, mass.id, mass.startsAt)).map(p => p.id) });
  await tx.auditEvent.create({ data: { actorId, entityType: "PositionSlot", entityId: id, action: "request-cover", summary: "Requested available, opted-in volunteers" } });
}
