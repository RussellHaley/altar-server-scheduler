import { isoDateFormat } from "@/lib/calendar-date";
import { assertTorchbearerCount } from "../../prisma/staffing-rules";
import { zonedLocalDateTimeToUtc } from "../../prisma/zoned-time";
import { Prisma, PrismaClient, RotaState } from "@prisma/client";
import { z } from "zod";
import { monthBounds } from "./monthly-schedule";
import { monthLabel } from "./calendar-month";
import { createPositionSlots } from "./service-management";

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const LOCAL_DATETIME = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})$/;

const calendarServiceSchema = z.object({
  id: z.string().min(1),
  date: z.iso.date(),
  weekday: z.string().min(1),
  local_time: z.string().regex(TIME),
  local_datetime: z.string().regex(LOCAL_DATETIME),
  time_zone: z.string().min(1),
  title: z.string().min(1),
  form: z.string().min(1),
  template_key: z.string().min(1),
  liturgical_title: z.string().nullable().optional(),
  liturgical_symbol: z.string().nullable().optional(),
  rank: z.string().nullable().optional(),
  rank_description: z.string().nullable().optional(),
  colour: z.string().nullable().optional(),
  colour_name: z.string().nullable().optional(),
  cotta_style: z.string().nullable().optional(),
  source_rule: z.string().min(1),
  source_schedule: z.string().min(1),
  applied_overrides: z.array(z.string()),
  notes: z.array(z.string()),
});

export const calendarSchema = z.object({
  schema_version: z.literal(1),
  schedule: z.object({
    id: z.string().min(1),
    name: z.string().min(1),
    time_zone: z.string().min(1),
    layers: z.array(z.string()),
    source_files: z.array(z.string()),
  }).passthrough(),
  ordo: z.object({
    source: z.literal("calendarium-anglicum"),
    profile_id: z.string().min(1),
    profile_name: z.string().min(1),
    liturgical_year: z.number().int(),
    from: z.iso.date(),
    to: z.iso.date(),
  }),
  from: z.iso.date(),
  to: z.iso.date(),
  services: z.array(calendarServiceSchema).min(1),
});

export type CalendarDocument = z.infer<typeof calendarSchema>;
export type CalendarService = z.infer<typeof calendarServiceSchema>;

export function sourceMetadata(document: CalendarDocument): Prisma.InputJsonValue {
  return {
    calendarSource: document.ordo.source,
    schemaVersion: document.schema_version,
    schedule: document.schedule as Prisma.InputJsonValue,
    ordo: document.ordo,
  };
}

function serviceMetadata(service: CalendarService): Prisma.InputJsonValue {
  return {
    timeZone: service.time_zone,
    templateKey: service.template_key,
    sourceRule: service.source_rule,
    sourceSchedule: service.source_schedule,
    appliedOverrides: service.applied_overrides,
    notes: service.notes,
  };
}

function calendarDate(value: string): Date {
  return new Date(`${value}T00:00:00.000Z`);
}

function serviceName(service: CalendarService) {
  return service.liturgical_title ? `${service.liturgical_title} — ${service.title}` : service.title;
}

function serviceDescription(service: CalendarService) {
  const parts = [service.rank_description, service.cotta_style ? `Cotta: ${service.cotta_style}` : undefined];
  if (service.applied_overrides.length) parts.push(`Overrides: ${service.applied_overrides.join(", ")}`);
  if (service.notes.length) parts.push(`Notes: ${service.notes.join("; ")}`);
  return parts.filter(Boolean).join(" · ") || null;
}

export function calendarServiceData(source: CalendarService, templateId: string) {
  return {
    startsAt: zonedLocalDateTimeToUtc(source.local_datetime, source.time_zone),
    name: serviceName(source), description: serviceDescription(source),
    liturgicalColor: source.colour ?? null, liturgicalTitle: source.liturgical_title ?? null,
    liturgicalSymbol: source.liturgical_symbol ?? null, liturgicalRank: source.rank ?? null,
    cottaStyle: source.cotta_style ?? null, serviceForm: source.form, sourceId: source.id,
    sourceMetadata: serviceMetadata(source), templateId,
  };
}

function validateDocument(document: CalendarDocument) {
  if (document.from !== document.ordo.from || document.to !== document.ordo.to) {
    throw new Error("Calendar document and Ordo date ranges do not agree");
  }

  if (document.from > document.to) throw new Error("The calendar date range is reversed.");
  const serviceIds = new Set<string>();
  const dateTimes = new Set<string>();
  for (const service of document.services) {
    if (service.date < document.from || service.date > document.to) throw new Error(`Mass ${service.id} falls outside the calendar date range.`);
    if (serviceIds.has(service.id)) throw new Error(`Duplicate calendar service id ${service.id}`);
    serviceIds.add(service.id);
    const dateTime = `${service.date}T${service.local_time}`;
    if (dateTimes.has(dateTime)) throw new Error(`More than one calendar service occurs at ${dateTime}`);
    dateTimes.add(dateTime);
    if (service.local_datetime !== `${dateTime}:00`) {
      throw new Error(`Service ${service.id} has inconsistent date, time, and local_datetime`);
    }
    if (service.time_zone !== document.schedule.time_zone) {
      throw new Error(`Service ${service.id} has time zone ${service.time_zone}, expected ${document.schedule.time_zone}`);
    }
    zonedLocalDateTimeToUtc(service.local_datetime, service.time_zone);
  }
}

export function buildCalendarImportPlan(input: unknown) {
  const document = calendarSchema.parse(input);
  validateDocument(document);
  const grouped = new Map<string, CalendarService[]>();
  for (const service of document.services) {
    const month = service.date.slice(0, isoDateFormat.monthLength);
    grouped.set(month, [...(grouped.get(month) ?? []), service]);
  }
  const months = [...grouped].sort(([a], [b]) => a.localeCompare(b)).map(([month, services]) => ({
    month, name: monthLabel(month), sourceId: `${document.schedule.id}:${month}`,
    ...monthBounds(month), services,
  }));
  return { document, months };
}

const calendarImportTimeoutMs = 120_000;
export async function importCalendar(db: PrismaClient, input: unknown, dryRun = false, actorId?: string) {
  const { document, months } = buildCalendarImportPlan(input);
  return db.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`calendar-import:${document.schedule.id}`}))`;
    const legacy = await tx.rota.findUnique({ where: { sourceId: document.schedule.id } });
    if (legacy) throw new Error(`Existing rota ${legacy.name} uses the former whole-file import. It has been kept intact; resolve that rota before importing this source as monthly rotas.`);

    const sourceIds = months.map((month) => month.sourceId);
    // Publication and assignment changes must finish before re-import eligibility is checked.
    await tx.$queryRaw(Prisma.sql`SELECT id FROM "Rota" WHERE "sourceId" IN (${Prisma.join(sourceIds)}) ORDER BY id FOR UPDATE`);
    await tx.$queryRaw(Prisma.sql`SELECT s.id FROM "Service" s JOIN "Rota" r ON r.id = s."rotaId" WHERE r."sourceId" IN (${Prisma.join(sourceIds)}) ORDER BY s.id FOR UPDATE OF s`);
    const existing = await tx.rota.findMany({ where: { sourceId: { in: sourceIds } }, include: { services: { include: { slots: { include: { assignment: true } } } } } });
    const bySource = new Map(existing.map((rota) => [rota.sourceId, rota]));
    for (const rota of existing) {
      if (rota.state !== RotaState.DRAFT && rota.state !== RotaState.GENERATED) throw new Error(`Rota ${rota.name} is ${rota.state}; imports may only replace DRAFT or GENERATED rotas. No months were imported.`);
      if (rota.services.some((service) => service.sourceId && service.cancelledAt)) throw new Error(`The imported Masses in ${rota.name} include a cancellation. No months were imported.`);
      if (rota.services.some((service) => service.sourceId && service.slots.some((slot) => slot.assignment))) throw new Error(`The imported Masses in ${rota.name} have assignments. No months were imported.`);
    }
    const templateKeys = [...new Set(document.services.map((service) => service.template_key))];
    const templates = await tx.serviceTemplate.findMany({ where: { key: { in: templateKeys }, isActive: true }, include: { requirements: { orderBy: { displayOrder: "asc" } } } });
    const byTemplate = new Map(templates.map((template) => [template.key, template]));
    for (const key of templateKeys) if (!byTemplate.has(key)) throw new Error(`Missing active Mass form: ${key}. Load Mass forms first.`);
    for (const template of templates) {
      if (!template.requirements.length) throw new Error(`Mass form ${template.name} has no configured roles.`);
      for (const requirement of template.requirements) if (requirement.abbreviation === "TB") assertTorchbearerCount(requirement.requiredCount);
    }
    const owned = new Set(existing.map((rota) => rota.id));
    const collisions = await tx.service.findMany({ where: { sourceId: { in: document.services.map((service) => service.id) } }, select: { rotaId: true } });
    if (collisions.some((service) => !owned.has(service.rotaId))) throw new Error("A source Mass already belongs to another rota. No months were imported.");
    const summary = months.map((month) => ({ month: month.month, name: month.name, startDate: month.start, endDate: month.end, massCount: month.services.length, reimport: bySource.has(month.sourceId), id: bySource.get(month.sourceId)?.id ?? null }));
    if (dryRun) return { massCount: document.services.length, months: summary };

    // Delete all eligible imported rows before recreating them, including Masses moved between months.
    for (const rota of existing) await tx.service.deleteMany({ where: { rotaId: rota.id, sourceId: { not: null } } });
    for (const [index, month] of months.entries()) {
      const previous = bySource.get(month.sourceId);
      const data = { name: month.name, startDate: calendarDate(month.start), endDate: calendarDate(month.end), state: RotaState.GENERATED, sourceId: month.sourceId, sourceMetadata: { ...sourceMetadata(document) as Prisma.InputJsonObject, importMonth: month.month } };
      const rota = previous ? await tx.rota.update({ where: { id: previous.id }, data }) : await tx.rota.create({ data });
      summary[index].id = rota.id;
      for (const source of month.services) {
        const template = byTemplate.get(source.template_key)!;
        const service = await tx.service.create({ data: { ...calendarServiceData(source, template.id), rotaId: rota.id } });
        await createPositionSlots(tx, service.id, template.requirements);
      }
      await tx.auditEvent.create({ data: { actorId, entityType: "Rota", entityId: rota.id, action: previous ? "calendar_reimport" : "calendar_import", summary: `Imported ${month.services.length} Masses for ${month.name}`, metadata: data.sourceMetadata } });
    }
    return { massCount: document.services.length, months: summary };
  }, { timeout: calendarImportTimeoutMs });
}

