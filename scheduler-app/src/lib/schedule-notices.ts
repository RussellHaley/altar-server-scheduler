import { deliveryScope } from "./delivery-scope";
import { randomUUID } from "node:crypto";
import type { Prisma } from "@prisma/client";
type Db = Prisma.TransactionClient;
type Mass = { location?: string | null; id: string; rotaId: string; name: string; startsAt: Date };
type Scope = { profileIds?: string[]; admins?: boolean; previousStart?: Date; previousLocation?: string | null; key?: string; directContacts?: string[] };
export const noticeMessage: Record<string, string> = {
  cancelled: "A Mass on your schedule was cancelled.", rescheduled: "A Mass on your schedule was rescheduled.",
  relocated: "A Mass on your schedule has a location change.",
  published: "A new serving rota has been published.", assignment: "A serving assignment has changed.",
  withdrawal: "A serving withdrawal needs review.", volunteer: "A volunteer has taken a serving position.",
  reminder: "You have an upcoming serving assignment.", cover: "A serving position needs cover.",
};

async function record(tx: Db, kind: string, mass: Mass, profiles: { id: string; accountId: string }[], scope: Scope) {
  const accounts = await tx.userAccount.findMany({ where: { disabledAt: null,
    OR: [{ id: { in: profiles.map(p => p.accountId) } }, ...(scope.admins ? [{ isAdministrator: true }] : [])],
    ...(kind === "reminder" ? { servingReminders: true } : {}), ...(kind === "cover" ? { coverRequests: true } : {}),
  }, include: { pushDevices: { select: { id: true } } } });
  const limit = (name: string, fallback: number) => { const n = Number(process.env[name] ?? fallback); return Number.isSafeInteger(n) && n > 0 ? n : fallback; };
  const held = accounts.length > limit("SCHEDULER_NOTICE_MAX_ACCOUNTS", 150) ||
    accounts.reduce((n, a) => n + a.pushDevices.length, 0) > limit("SCHEDULER_NOTICE_MAX_DEVICES", 400);
  const status = held ? "held" : "queued";
  return tx.scheduleNotice.create({ data: { eventKey: scope.key ?? randomUUID(), serviceId: kind === "published" ? null : mass.id,
    rotaId: mass.rotaId, deliveryScope: deliveryScope(), directContacts: scope.directContacts ?? [], kind, location: mass.location, previousLocation: scope.previousLocation, massName: mass.name, startsAt: mass.startsAt, previousStart: scope.previousStart,
    recipients: { create: accounts.map(a => ({ accountId: a.id, profileIds: scope.admins && a.isAdministrator ? [] : profiles.filter(p => p.accountId === a.id).map(p => p.id), smsSnapshot: a.smsConsentAt ? a.smsNumber : null,
      deliveries: { create: [
        ...(a.emailNotices && a.verifiedEmail === a.email ? [{ channel: "email", destination: a.email, status }] : []),
        ...a.pushDevices.map(d => ({ channel: "push", destination: d.id, status })),
      ] },
    })) },
  } });
}

async function households(tx: Db, where: Prisma.ServerProfileWhereInput) {
  const profiles = await tx.serverProfile.findMany({ where, select: { id: true, kind: true, accountId: true, managerId: true } });
  return profiles.flatMap(p => { const id = p.kind === "MINOR" ? p.managerId : p.accountId; return id ? [{ accountId: id, id: p.id }] : []; });
}

export async function recordMassNotice(tx: Db, serviceId: string, kind: string, scope: Scope = {}) {
  const mass = await tx.service.findUniqueOrThrow({ where: { id: serviceId }, include: { rota: { select: { state: true } } } });
  if (mass.rota.state !== "PUBLISHED" || (mass.cancelledAt && kind !== "cancelled")) return;
  if (["cancelled", "rescheduled", "relocated"].includes(kind)) await tx.scheduleNotice.updateMany({
    where: { serviceId, withdrawnAt: null, kind: { in: ["reminder", "rescheduled", "relocated", "cover"] } }, data: { withdrawnAt: new Date() },
  });
  const ids = await households(tx, scope.profileIds ? { id: { in: scope.profileIds } } : { assignments: { some: { slot: { serviceId } } } });
  if (["cancelled", "rescheduled", "relocated"].includes(kind)) {
    const missing = await tx.serverProfile.findMany({ where: { assignments: { some: { slot: { serviceId } } }, OR: [
      { kind: "ADULT", OR: [{ accountId: null }, { account: { disabledAt: { not: null } } }] },
      { kind: "MINOR", OR: [{ managerId: null }, { manager: { disabledAt: { not: null } } }] },
    ] }, select: { firstName: true, lastName: true } });
    scope = { ...scope, directContacts: missing.map(p => p.firstName + " " + p.lastName) };
  }
  return record(tx, kind, mass, ids, scope);
}

export function recordCancellationNotice(tx: Db, mass: Mass) {
  return recordMassNotice(tx, mass.id, "cancelled", { key: "cancel/" + mass.id });
}

export async function recordPublicationNotice(tx: Db, rotaId: string) {
  const rota = await tx.rota.findUniqueOrThrow({ where: { id: rotaId } });
  const ids = await households(tx, { assignments: { some: { slot: { service: { rotaId, cancelledAt: null } } } } });
  return record(tx, "published", { id: rotaId, rotaId, name: rota.name, startsAt: new Date(+rota.endDate + 86400000) }, ids, {});
}
