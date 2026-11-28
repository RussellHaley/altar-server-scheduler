import { utcDateKey, utcMonthKey, isoDateFormat } from "@/lib/calendar-date";
import { inputLimits, monthlyLimits } from "./input-limits";
import { z } from "zod";
import { massAppearanceSchema } from "./mass-appearance";
import { additionalHolyDayMasses } from "./holy-days";
import { parishTimeZone } from "./parish-time";
import { serviceInstant } from "./zoned-time";

export const weekdays = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"] as const;
export const timeSchema = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use a time such as 14:30.");
export const dateSchema = z.iso.date();
const keySchema = z.string().regex(/^[a-z0-9][a-z0-9_-]*$/).max(monthlyLimits.key);
const templateSchema = z.string().min(1).max(monthlyLimits.templateKey);
const serviceFields = { name: z.string().trim().min(1).max(inputLimits.massName), time: timeSchema, templateKey: templateSchema };
const ruleSchema = z.object({
  id: keySchema, name: serviceFields.name, weekdays: z.array(z.enum(weekdays)).min(1).max(weekdays.length), time: timeSchema.nullable(), templateKey: templateSchema.nullable(),
  templateChoices: z.array(templateSchema).min(1).optional(),
  ordinalOverrides: z.array(z.object({ weekday: z.enum(weekdays), occurrence: z.number().int().min(1).max(monthlyLimits.maximumWeekdayOccurrences), time: timeSchema.optional(), templateKey: templateSchema.optional() })).default([]),
});
export const monthlyConfigurationSchema = z.object({
  version: z.literal(1), month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/), timeZone: z.literal(parishTimeZone),
  rules: z.array(ruleSchema).min(1).max(monthlyLimits.rules),
  exceptions: z.array(z.object({ ...massAppearanceSchema.shape, date: dateSchema, ruleId: keySchema, time: timeSchema.optional(), name: serviceFields.name.optional(), templateKey: templateSchema.optional(), cancelled: z.boolean().optional() })).max(monthlyLimits.exceptions).default([]),
  additionalServices: z.array(z.object({ ...massAppearanceSchema.shape, id: keySchema, date: dateSchema, ...serviceFields })).max(monthlyLimits.additionalMasses).default([]),
});
export type MonthlyConfiguration = z.infer<typeof monthlyConfigurationSchema>;
export type PlannedMass = z.infer<typeof plannedMassSchema>;
export const plannedMassSchema = z.object({ ...massAppearanceSchema.shape, key: z.string().min(1).max(monthlyLimits.plannedKey), date: dateSchema, ...serviceFields, ruleId: z.string().optional(), explanation: z.string().optional() });

export function monthBounds(month: string) {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month) || Number(month.slice(0, isoDateFormat.yearDigits)) < monthlyLimits.minimumYear) throw new Error("Choose a valid month.");
  const [year, number] = month.split("-").map(Number);
  return { start: `${month}-01`, end: utcDateKey(new Date(Date.UTC(year, number, 0))) };
}

export function nextMonth(month: string) {
  monthBounds(month);
  const date = new Date(`${month}-01T00:00:00Z`); date.setUTCMonth(date.getUTCMonth() + 1);
  return utcMonthKey(date);
}

export function configurationForMonth(configuration: MonthlyConfiguration, month: string): MonthlyConfiguration {
  monthBounds(month);
  return configuration.month === month ? configuration : newMonthConfiguration(configuration, month);
}

export function newMonthConfiguration(configuration: MonthlyConfiguration, month: string): MonthlyConfiguration {
  monthBounds(month);
  return { ...configuration, month, exceptions: [], additionalServices: additionalHolyDayMasses(month) };
}

export function readMonthlyConfiguration(metadata: unknown): MonthlyConfiguration | null {
  if (!metadata || typeof metadata !== "object" || !("monthlyConfiguration" in metadata)) return null;
  const parsed = monthlyConfigurationSchema.safeParse(metadata.monthlyConfiguration);
  return parsed.success ? parsed.data : null;
}

export function ruleDefaults(rule: MonthlyConfiguration["rules"][number], date: string) {
  const day = new Date(`${date}T00:00:00Z`);
  const weekday = weekdays[day.getUTCDay()];
  const occurrence = Math.floor((day.getUTCDate() - 1) / 7) + 1;
  const override = rule.ordinalOverrides.find((item) => item.weekday === weekday && item.occurrence === occurrence);
  const ordinal = ["First", "Second", "Third", "Fourth", "Fifth"][occurrence - 1];
  return { time: override?.time ?? rule.time, templateKey: override?.templateKey ?? rule.templateKey, explanation: override ? `${ordinal} ${weekday[0].toUpperCase()}${weekday.slice(1)}: adjusted default time` : undefined };
}

export function buildMonthPlan(input: unknown): { configuration: MonthlyConfiguration; services: PlannedMass[] } {
  const configuration = monthlyConfigurationSchema.parse(input);
  const { start, end } = monthBounds(configuration.month);
  const ids = new Set<string>();
  for (const rule of configuration.rules) {
    if (ids.has(rule.id)) throw new Error(`Duplicate pattern: ${rule.id}.`); ids.add(rule.id);
    if (new Set(rule.weekdays).size !== rule.weekdays.length) throw new Error(`Repeated weekday in ${rule.name}.`);
    if (!rule.time || !rule.templateKey) throw new Error(`Set the usual time and Mass form for ${rule.name}.`);
    if (rule.templateChoices && !rule.templateChoices.includes(rule.templateKey)) throw new Error(`Choose an allowed Mass form for ${rule.name}.`);
    const overrides = new Set<string>();
    for (const override of rule.ordinalOverrides) {
      const key = `${override.weekday}-${override.occurrence}`;
      if (!rule.weekdays.includes(override.weekday) || overrides.has(key)) throw new Error(`Invalid repeated-date override in ${rule.name}.`);
      if (override.templateKey && rule.templateChoices && !rule.templateChoices.includes(override.templateKey)) throw new Error(`Choose an allowed Mass form for ${rule.name}.`);
      overrides.add(key);
    }
  }
  const exceptions = new Map<string, MonthlyConfiguration["exceptions"][number]>();
  for (const exception of configuration.exceptions) {
    const key = `${exception.ruleId}:${exception.date}`;
    if (exception.date < start || exception.date > end || !ids.has(exception.ruleId) || exceptions.has(key)) throw new Error("Each date exception must identify one pattern and date in this month.");
    exceptions.set(key, exception);
  }
  const services: PlannedMass[] = [];
  const usedExceptions = new Set<string>();
  for (let date = new Date(`${start}T00:00:00Z`); utcDateKey(date) <= end; date.setUTCDate(date.getUTCDate() + 1)) {
    const dateKey = utcDateKey(date);
    for (const rule of configuration.rules) {
      if (!rule.weekdays.includes(weekdays[date.getUTCDay()])) continue;
      const exceptionKey = `${rule.id}:${dateKey}`;
      const exception = exceptions.get(exceptionKey);
      if (exception) usedExceptions.add(exceptionKey);
      if (exception?.cancelled) continue;
      const defaults = ruleDefaults(rule, dateKey);
      const templateKey = exception?.templateKey ?? defaults.templateKey!;
      if (rule.templateChoices && !rule.templateChoices.includes(templateKey)) throw new Error(`Choose an allowed Mass form for ${rule.name}.`);
      services.push({ ...massAppearanceSchema.parse(exception ?? {}), key: `rule:${rule.id}:${dateKey}`, ruleId: rule.id, date: dateKey, time: exception?.time ?? defaults.time!, name: exception?.name ?? rule.name, templateKey, explanation: exception ? "Date-specific exception" : defaults.explanation });
    }
  }
  if (usedExceptions.size !== exceptions.size) throw new Error("A date exception refers to a day when its pattern does not run.");
  const extraIds = new Set<string>();
  for (const extra of configuration.additionalServices) {
    if (extraIds.has(extra.id)) throw new Error("Each extra Mass needs a unique ID."); extraIds.add(extra.id);
    services.push({ ...extra, key: `extra:${extra.id}`, explanation: "Additional Mass" });
  }
  validatePlan(services, configuration.month);
  services.sort((a, b) => `${a.date}T${a.time}`.localeCompare(`${b.date}T${b.time}`));
  return { configuration, services };
}

export function validatePlan(services: PlannedMass[], month: string) {
  const { start, end } = monthBounds(month);
  const keys = new Set<string>(), times = new Set<string>();
  for (const input of services) {
    const service = plannedMassSchema.parse(input);
    if (service.date < start || service.date > end) throw new Error("Every Mass must fall within the selected month.");
    if (keys.has(service.key)) throw new Error("The same Mass appears more than once."); keys.add(service.key);
    const slot = `${service.date}T${service.time}`;
    if (times.has(slot)) throw new Error(`Two Masses are set for ${service.date} at ${service.time}. Choose different times.`); times.add(slot);
    serviceInstant(service.date, service.time);
  }
}

// Persist row edits as month-specific exceptions, keeping the recurring pattern reusable.
export function configurationFromRows(input: MonthlyConfiguration, rows: PlannedMass[]): MonthlyConfiguration {
  validatePlan(rows, input.month);
  const base = buildMonthPlan({ ...input, exceptions: [], additionalServices: [] }).services;
  const exceptions: MonthlyConfiguration["exceptions"] = [];
  const additionalServices: MonthlyConfiguration["additionalServices"] = [];
  const used = new Set<string>();
  for (const mass of base) {
    const row = rows.find((candidate) => candidate.key === mass.key);
    used.add(mass.key);
    if (!row || row.date !== mass.date) {
      exceptions.push({ ruleId: mass.ruleId!, date: mass.date, cancelled: true });
      if (row) additionalServices.push({ id: `moved-${mass.ruleId}-${mass.date}`, date: row.date, time: row.time, name: row.name, templateKey: row.templateKey, ...massAppearanceSchema.parse(row) });
    } else if (row.time !== mass.time || row.name !== mass.name || row.templateKey !== mass.templateKey || (row.liturgicalColor ?? null) !== (mass.liturgicalColor ?? null) || (row.cottaStyle ?? null) !== (mass.cottaStyle ?? null)) {
      exceptions.push({ ruleId: mass.ruleId!, date: mass.date, time: row.time, name: row.name, templateKey: row.templateKey, ...massAppearanceSchema.parse(row) });
    }
  }
  for (const row of rows.filter((candidate) => !used.has(candidate.key))) {
    if (!row.key.startsWith("extra:")) throw new Error("A Mass has an invalid pattern identifier.");
    additionalServices.push({ id: row.key.slice("extra:".length), date: row.date, time: row.time, name: row.name, templateKey: row.templateKey, ...massAppearanceSchema.parse(row) });
  }
  return buildMonthPlan({ ...input, exceptions, additionalServices }).configuration;
}
