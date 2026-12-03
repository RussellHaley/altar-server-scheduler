import type { Prisma } from "@prisma/client";
import { buildCalendarImportPlan, calendarServiceData, sourceMetadata } from "../calendar-import";
import { parishDateKey, parishTimeKey, parishTimeZone } from "../parish-time";
import { createPositionSlots, usableTemplate } from "../service-management";
import { utcDateKey } from "../calendar-date";
import { issue, plan, result, type Row } from "./plan-types";
import { liveRotaStates } from "./schedule";

export async function planOrdo(db: Prisma.TransactionClient, input: unknown) {
  const { document, months } = buildCalendarImportPlan(input);
  if (months.length > 14 || document.services.length > 1000 || Buffer.byteLength(JSON.stringify(input)) > 4 * 1024 * 1024) {
    throw new Error("Choose a calendar export of at most 14 months, 1000 Masses and 4 MiB.");
  }
  if (document.schedule.time_zone !== parishTimeZone) throw new Error("Choose a calendar export in the parish time zone.");
  const preview = plan();
  const sources = document.services.map(({ id }) => id);
  const templates = new Map<string, Awaited<ReturnType<typeof usableTemplate>>>();
  for (const key of new Set(document.services.map(({ template_key }) => template_key))) {
    const form = await db.serviceTemplate.findUnique({ where: { key }, select: { id: true, isActive: true } });
    if (!form?.isActive) { issue(preview, "INVALID_TEMPLATE", `No active Mass form matches ${key}.`); continue; }
    templates.set(key, await usableTemplate(db, form.id));
  }
  type Candidate = { data: ReturnType<typeof calendarServiceData>; template: Awaited<ReturnType<typeof usableTemplate>> };
  const pending: { month: typeof months[number]; own?: { id: string }; startDate: Date; endDate: Date; additions: Candidate[] }[] = [];
  const templateRevision = [...templates.values()].map(({ id, requirements }) => ({
    id, requirements: requirements.map(({ roleId, abbreviation, requiredCount, displayOrder }) => ({ roleId, abbreviation, requiredCount, displayOrder })),
  }));
  const existingBySource = new Map((await db.service.findMany({ where: { sourceId: { in: sources } } })).map((mass) => [mass.sourceId, mass]));
  for (const month of months) {
    const startDate = new Date(month.start);
    const endDate = new Date(month.end);
    const rotas = await db.rota.findMany({ where: { OR: [
      { sourceId: month.sourceId },
      { state: { in: [...liveRotaStates] }, startDate: { lte: endDate }, endDate: { gte: startDate } },
    ] } });
    const own = rotas.find((rota) => rota.sourceId === month.sourceId);
    if (rotas.some((rota) => rota.id !== own?.id) || (own && (!["DRAFT", "GENERATED", "UNDER_REVIEW"].includes(own.state) ||
        utcDateKey(own.startDate) !== month.start || utcDateKey(own.endDate) !== month.end))) {
      issue(preview, "ROTA_CONFLICT", `Review the existing rota overlapping ${month.name} before importing.`, month.month);
      continue;
    }
    const candidates = month.services.flatMap((source) => {
      const template = templates.get(source.template_key);
      return template ? [{ data: calendarServiceData(source, template.id), template }] : [];
    });
    const sameTime = await db.service.findMany({ where: { startsAt: { in: candidates.map(({ data }) => data.startsAt) },
      cancelledAt: null, rota: { state: { in: [...liveRotaStates] } } }, select: { id: true, startsAt: true } });
    const additions = [];
    for (const candidate of candidates) {
      const { data, template } = candidate;
      const current = existingBySource.get(data.sourceId);
      const description = { rowId: data.sourceId, rotaId: own?.id ?? null, month: month.month, mass: data.name,
        date: parishDateKey(data.startsAt), time: parishTimeKey(data.startsAt), templateKey: template.key,
        positions: template.requirements.map((r) => `${r.requiredCount} ${r.abbreviation}`).join(", ") };
      if (current) {
        const { sourceMetadata: _metadata, ...expected } = data;
        const equal = Object.entries(expected).every(([key, value]) => {
          const actual = current[key as keyof typeof current];
          return value instanceof Date ? actual instanceof Date && value.getTime() === actual.getTime() : actual === value;
        });
        if (!equal || current.rotaId !== own?.id || current.cancelledAt) issue(preview, "MASS_CONFLICT", "The saved source Mass differs from this record.", data.sourceId);
        else preview.unchanged.push({ ...description, massId: current.id });
      } else if (sameTime.some((mass) => mass.startsAt.getTime() === data.startsAt.getTime())) {
        issue(preview, "MASS_CONFLICT", "An active Mass already starts at this date and time.", data.sourceId);
      } else {
        preview.changes.push(description);
        additions.push(candidate);
      }
    }
    if (additions.length) pending.push({ month, own, startDate, endDate, additions });
  }
  preview.revision = templateRevision;
  return result(preview, async (tx, actorId) => {
    const receipts: Row[] = [];
    for (const { month, own, startDate, endDate, additions } of pending) {
      const rota = own ?? await tx.rota.create({ data: {
        name: month.name, sourceId: month.sourceId, startDate, endDate, state: "GENERATED",
        sourceMetadata: { ...sourceMetadata(document) as Prisma.InputJsonObject, importMonth: month.month },
      } });
      for (const { data, template } of additions) {
        const mass = await tx.service.create({ data: { ...data, rotaId: rota.id } });
        await createPositionSlots(tx, mass.id, template.requirements);
        receipts.push({ rotaId: rota.id, massId: mass.id, sourceId: data.sourceId });
      }
      await tx.auditEvent.create({ data: { actorId, entityType: "Rota", entityId: rota.id, action: "calendar_import",
        summary: `Inserted ${additions.length} Masses from the reviewed Ordo export` } });
    }
    return receipts;
  });
}
