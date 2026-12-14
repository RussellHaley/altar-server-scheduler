import { queueReviewedTexts } from "./urgent-texts";
import { recordMassNotice } from "./schedule-notices";
import { utcDateKey } from "@/lib/calendar-date";
import { assertTorchbearerCount } from "../../prisma/staffing-rules";
import type { Prisma } from "@prisma/client";
import { parishDateKey } from "./parish-time";
import { readMonthlyConfiguration } from "./monthly-schedule";
import { massAppearanceSchema, type MassAppearance } from "./mass-appearance";

export function assertRotaEditable(state: string) {
  if (["ARCHIVED", "CANCELLED", "REPLACED"].includes(state)) throw new Error("This rota is closed and cannot be edited.");
}

async function lockRota(tx: Prisma.TransactionClient, rotaId: string) {
  // Check duplicates and editable state under the same parent lock used by deletion and imports.
  await tx.$queryRaw`SELECT id FROM "Rota" WHERE id = ${rotaId} FOR UPDATE`;
  const rota = await tx.rota.findUniqueOrThrow({ where: { id: rotaId } });
  assertRotaEditable(rota.state);
  return rota;
}

export async function lockMass(tx: Prisma.TransactionClient, serviceId: string) {
  const service = await tx.service.findUniqueOrThrow({ where: { id: serviceId }, select: { rotaId: true } });
  await lockRota(tx, service.rotaId);
  await tx.$queryRaw`SELECT id FROM "Service" WHERE id = ${serviceId} FOR UPDATE`;
}

export async function usableTemplate(tx: Prisma.TransactionClient, id: string) {
  const template = await tx.serviceTemplate.findUnique({ where: { id }, include: { requirements: { orderBy: { displayOrder: "asc" } } } });
  if (!template?.isActive || !template.requirements.length) throw new Error("Choose an active Mass form with configured roles.");
  return template;
}

export async function createPositionSlots(tx: Prisma.TransactionClient, serviceId: string, requirements: Awaited<ReturnType<typeof usableTemplate>>["requirements"]) {
  for (const requirement of requirements) {
    if (requirement.abbreviation === "TB") assertTorchbearerCount(requirement.requiredCount);
    const saved = await tx.positionRequirement.create({ data: { serviceId, roleId: requirement.roleId, requiredCount: requirement.requiredCount, displayOrder: requirement.displayOrder } });
    await tx.positionSlot.createMany({ data: Array.from({ length: requirement.requiredCount }, (_, index) => ({ serviceId, requirementId: saved.id, slotNumber: index + 1 })) });
  }
}

export async function createServiceWithSlots(tx: Prisma.TransactionClient, input: { rotaId: string; name: string; location?: string; startsAt: Date; templateId: string; sourceId?: string; sourceMetadata?: Prisma.InputJsonValue } & MassAppearance) {
  const appearance = massAppearanceSchema.parse(input);
  const rota = await lockRota(tx, input.rotaId);
  const date = parishDateKey(input.startsAt);
  if (date < utcDateKey(rota.startDate) || date > utcDateKey(rota.endDate)) throw new Error("The Mass date must be within the rota’s date range.");
  const template = await usableTemplate(tx, input.templateId);
  const duplicate = await tx.service.findFirst({ where: { rotaId: input.rotaId, cancelledAt: null, startsAt: input.startsAt, name: input.name, templateId: input.templateId } });
  if (duplicate) throw new Error("This Mass already exists at that date and time.");
  const service = await tx.service.create({ data: { ...input, ...appearance } });
  await createPositionSlots(tx, service.id, template.requirements);
  return service;
}

export async function updateServiceDetails(tx: Prisma.TransactionClient, input: { id: string; name: string; location?: string; startsAt: Date; templateId: string } & MassAppearance, actorId: string, smsRevision?: string) {
  const appearance = massAppearanceSchema.parse(input);
  await lockMass(tx, input.id);
  const existing = await tx.service.findUniqueOrThrow({ where: { id: input.id }, include: { rota: true, slots: { select: { assignment: { select: { id: true } } } } } });
  assertRotaEditable(existing.rota.state);
  if (existing.cancelledAt) throw new Error("This Mass has been cancelled.");
  const date = parishDateKey(input.startsAt);
  if (date < utcDateKey(existing.rota.startDate) || date > utcDateKey(existing.rota.endDate)) throw new Error("The Mass date must be within the rota’s date range.");
  const template = await usableTemplate(tx, input.templateId);
  const configuration = readMonthlyConfiguration(existing.rota.sourceMetadata);
  const metadata = existing.sourceMetadata;
  const ruleId = metadata && typeof metadata === "object" && !Array.isArray(metadata) && typeof metadata.ruleId === "string" ? metadata.ruleId : undefined;
  const choices = configuration?.rules.find((rule) => rule.id === ruleId)?.templateChoices;
  if (choices && (!template.key || !choices.includes(template.key))) throw new Error("Choose Sung, Solemn or Solemn High Mass for this Sunday afternoon Mass.");
  if (existing.templateId !== input.templateId) {
    if (existing.slots.some((slot) => slot.assignment)) throw new Error("This Mass has assigned servers. Clear its assignments before changing the Mass form. You can still edit its date and time.");
    await tx.positionRequirement.deleteMany({ where: { serviceId: existing.id } });
    await createPositionSlots(tx, existing.id, template.requirements);
  }
  const duplicate = await tx.service.findFirst({ where: { rotaId: existing.rotaId, id: { not: existing.id }, cancelledAt: null, startsAt: input.startsAt, name: input.name, templateId: input.templateId } });
  if (duplicate) throw new Error("Another Mass already has that name, date, time and Mass form.");
  const saved = await tx.service.update({ where: { id: existing.id }, data: { name: input.name, ...(input.location !== undefined ? { location: input.location || null } : {}), startsAt: input.startsAt, templateId: input.templateId, ...appearance } });
  const kind = +existing.startsAt !== +saved.startsAt ? "rescheduled" : existing.location !== saved.location ? "relocated" : null;
  const notice = kind && await recordMassNotice(tx, saved.id, kind, { previousStart: existing.startsAt, previousLocation: existing.location });
  if (smsRevision) {
    if (!notice) throw new Error("The Mass has changed. Review the urgent text again.");
    await queueReviewedTexts(tx, notice.id, smsRevision);
  }
  await tx.auditEvent.create({ data: { actorId, entityType: "Service", entityId: saved.id, action: "update", summary: `Updated ${saved.name}`, metadata: { previousStartsAt: existing.startsAt.toISOString(), startsAt: saved.startsAt.toISOString(), previousTemplateId: existing.templateId, templateId: saved.templateId, previousLiturgicalColor: existing.liturgicalColor, liturgicalColor: saved.liturgicalColor, previousCottaStyle: existing.cottaStyle, cottaStyle: saved.cottaStyle } } });
  return saved;
}

export async function updateServiceAppearance(tx: Prisma.TransactionClient, input: { id: string } & MassAppearance, actorId: string) {
  const appearance = massAppearanceSchema.required().parse(input);
  await lockMass(tx, input.id);
  const existing = await tx.service.findUniqueOrThrow({ where: { id: input.id }, include: { rota: { select: { state: true } } } });
  assertRotaEditable(existing.rota.state);
  if (existing.cancelledAt) throw new Error("This Mass has been cancelled.");
  if (existing.cancelledAt) throw new Error("This Mass has been cancelled.");
  // Update only appearance so unrelated date, form and assignment edits cannot be overwritten.
  const saved = await tx.service.update({ where: { id: existing.id }, data: appearance });
  await tx.auditEvent.create({ data: {
    actorId, entityType: "Service", entityId: saved.id, action: "update",
    summary: `Updated liturgical details for ${saved.name}`,
    metadata: { previousLiturgicalColor: existing.liturgicalColor, liturgicalColor: saved.liturgicalColor, previousCottaStyle: existing.cottaStyle, cottaStyle: saved.cottaStyle },
  } });
  return saved;
}
