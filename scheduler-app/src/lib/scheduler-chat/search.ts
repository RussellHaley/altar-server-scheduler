import { z } from "zod";
import { cottaStyleOption, cottaStyleValues, liturgicalColourOptions, liturgicalColourValues } from "../mass-appearance-options";
import { dateRange, time } from "../mcp/input";
import { eligibleServers, getServingCoverage, listRoles, listRotas, listStaffingGaps, massRange } from "../mcp/reads";
import { liveRotaStates, loadMasses, massSummary, slotSummary } from "../mcp/schedule";
import { availabilityDate, massDate, massTime, parishDateKey, parishTimeKey } from "../parish-time";
import { prisma } from "../prisma";
import { rotaStateInfo } from "../rota-state";
import type { ChatReport, SchedulerChatReply } from "../scheduler-chat";
import type { SchedulerInference } from "./inference";

const date = z.iso.date();
const weekdays = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"] as const;
const formLabels = { "daily-mass": "Daily Mass", "low-mass": "Low Mass", "solemn-mass": "Solemn Mass" };
const searchText = z.string().trim().min(1).max(100);
const queries = {
  list_masses: {
    description: "List or count Masses in a date range, optionally by cotta, colour, form, weekday, time, Mass or liturgical title, or cancellation.",
    input: z.strictObject({
      ...dateRange, cottaStyle: z.enum(cottaStyleValues).optional(), colour: z.enum(liturgicalColourValues).optional(),
      form: z.enum(["daily-mass", "low-mass", "solemn-mass"]).optional(), weekday: z.enum(weekdays).optional(),
      time: time.optional(), title: searchText.optional().describe("Explicit Mass or feast title fragment, never a person's assignment"),
      status: z.enum(["scheduled", "cancelled", "all"]).optional().describe("Defaults to scheduled"), countOnly: z.boolean().optional(),
    }),
  },
  list_staffing_gaps: {
    description: "Find upcoming Masses with open positions, assignments needing cover, or staffing shortages.",
    input: z.strictObject({ ...dateRange, requiredOnly: z.boolean().optional().describe("Only Masses below required altar-server staffing, excluding preferred-only shortages") }),
  },
  list_assignments: {
    description: "Show the recorded serving team and each role at one Mass. Time is optional when one Mass matches.",
    input: z.strictObject({ date, time: time.optional(), title: searchText.optional() }),
  },
  find_eligible_servers: {
    description: "Find qualified available candidates for one role at an upcoming Mass, accounting for conflicting bookings. Specify slot number only if given.",
    input: z.strictObject({ date, time: time.optional(), title: searchText.optional(), role: searchText, position: z.number().int().min(1).max(50).optional() }),
  },
  get_serving_coverage: {
    description: "Report recorded serving and upcoming assignments by active server or clergy, including eligible servers with no recorded assignment.",
    input: z.strictObject({
      ...dateRange, roleScope: z.enum(["servers", "clergy"]).optional(),
      filter: z.enum(["eligible_unassigned", "assigned", "upcoming_assigned"]).optional(),
      order: z.enum(["most_recorded", "most_upcoming"]).optional(),
    }),
  },
  list_rotas: {
    description: "List rotas that overlap the date range and show their status. For draft or unpublished rotas, set unpublishedOnly.",
    input: z.strictObject({ ...dateRange, unpublishedOnly: z.boolean().optional(), state: z.enum(liveRotaStates).optional() }),
  },
  list_roles: {
    description: "List active scheduling roles and their abbreviations.",
    input: z.strictObject({}),
  },
} as const;

const tools = Object.entries(queries).map(([name, { description, input }]) => {
  const { $schema, ...parameters } = z.toJSONSchema(input, { target: "draft-7" });
  return { name, description, parameters };
});
const categories = {
  list_masses: "mass_dates", list_staffing_gaps: "staffing_gaps", list_assignments: "assignments",
  find_eligible_servers: "cover_candidates", get_serving_coverage: "serving_coverage",
  list_rotas: "rotas", list_roles: "roles",
} as const;
const lookupLabels = {
  list_masses: "Mass date lookup", list_staffing_gaps: "Staffing gap lookup", list_assignments: "Assignment lookup",
  find_eligible_servers: "Cover candidate lookup", get_serving_coverage: "Serving coverage report",
  list_rotas: "Rota lookup", list_roles: "Role list",
} as const;
type QueryName = keyof typeof queries;
export type SchedulerSearchMetrics = {
  category: (typeof categories)[QueryName] | "unclassified" | "cotta_style";
  requestSummary?: string;
  inferenceCalls: number;
  schedulerCalls: number;
  inputTokens: number | null;
  outputTokens: number | null;
};

const clarify = (message: string): SchedulerChatReply => ({ kind: "clarify", message });
const report = (answer: ChatReport): SchedulerChatReply => ({ kind: "report", answer });
const limit = 25;
const maxRangeDays = 93;

function displayDate(value: string) {
  return availabilityDate(new Date(value));
}

function displayRange(from: string, to: string) {
  return from === to ? displayDate(from) : `${displayDate(from)} – ${displayDate(to)}`;
}

function massLink(id: string) {
  return `/admin/services/${encodeURIComponent(id)}`;
}

function massLabel(mass: { name: string; startsAt: string }) {
  const starts = new Date(mass.startsAt);
  return `${mass.name} · ${massDate(starts)} · ${massTime(starts)}`;
}

type Slot = ReturnType<typeof slotSummary>;
function slotLabel(slot: Slot) {
  return `${slot.roleName} ${slot.number}`;
}

export async function answerSchedulerQuestion({ inference, question, includeUnpublished, signal, metrics, now = new Date() }: {
  inference: SchedulerInference;
  question: string;
  includeUnpublished: boolean;
  signal: AbortSignal;
  metrics: SchedulerSearchMetrics;
  now?: Date;
}): Promise<SchedulerChatReply> {
  const instructions = `Today is ${parishDateKey(now)} in America/Vancouver. Convert the question into one supported read-only lookup.
Use inclusive parish dates and Monday-to-Sunday weeks, with a maximum range of ${maxRangeDays} days. Resolve relative dates from today.
If a required date, Mass, or role is missing, or the lookup cannot represent the request, make no call. Do not silently drop requested filters.
For "who is serving" at a specific Mass use list_assignments. For who can fill or cover a position use find_eligible_servers.
For who has served the most or who hasn't had a chance, use get_serving_coverage. Individual names are not lookup filters.
Include only filters explicitly requested or inherent in the question. Use 24-hour local times. Do not use web search or perform changes.`;
  signal.throwIfAborted();
  metrics.inferenceCalls++;
  metrics.inputTokens = null;
  metrics.outputTokens = null;
  const call = await inference.toolCall({ instructions, question, tools, signal,
    onTokenUsage: ({ inputTokens, outputTokens }) => {
      metrics.inputTokens = inputTokens;
      metrics.outputTokens = outputTokens;
    },
  });
  signal.throwIfAborted();
  if (!call) return clarify("Ask about Masses, staffing gaps, assignments at one Mass, cover for a specific position, serving coverage, rota status, or roles. Include a date or range for schedule questions.");
  if (!Object.hasOwn(queries, call.name)) throw new Error("Unexpected inference tool");

  // Count each scheduler operation when it starts, including operations that fail.
  async function lookup<T>(read: () => Promise<T>) {
    signal.throwIfAborted();
    metrics.schedulerCalls++;
    const result = await read();
    signal.throwIfAborted();
    return result;
  }

  const name = call.name as QueryName;
  const raw: unknown = JSON.parse(call.arguments);
  const selected = queries[name].input.safeParse(raw);
  if (!selected.success) return clarify("Include a date or date range and any specific Mass time or position needed for the lookup.");
  const args = selected.data;
  const bounds = "from" in args && typeof args.from === "string" && "to" in args && typeof args.to === "string"
    ? { from: args.from, to: args.to }
    : "date" in args && typeof args.date === "string" ? { from: args.date, to: args.date } : null;
  const days = bounds ? (Date.parse(bounds.to) - Date.parse(bounds.from)) / 86_400_000 + 1 : null;
  if (days !== null && (days < 1 || days > maxRangeDays)) {
    return clarify(`Choose an ordered date range of at most ${maxRangeDays} days.`);
  }

  const cotta = "cottaStyle" in args ? cottaStyleOption(args.cottaStyle)?.label : undefined;
  metrics.category = cotta ? "cotta_style" : categories[name];
  const scope = includeUnpublished ? "Published and unpublished rotas" : "Published rotas";
  const size = days === 1 ? "one-day range" : days !== null && days <= 7 ? "up to one week"
    : days !== null && days <= 31 ? "up to 31 days" : "up to 93 days";
  const lookupLabel = cotta ? `${cotta} cotta lookup` : lookupLabels[name];
  metrics.requestSummary = bounds ? `${lookupLabel} · ${size} · ${scope.toLowerCase()}` : lookupLabel;

  if (name === "list_roles") {
    const { items } = await lookup(listRoles);
    return report({ summary: "Active scheduling roles", total: items.length,
      rows: items.slice(0, limit).map(({ code, name }) => ({ key: code, label: name, details: [code] })) });
  }
  if (!bounds) throw new Error("Missing search dates");
  const range = { ...bounds, includeUnpublished, limit };
  const formattedRange = displayRange(range.from, range.to);
  const context = `${formattedRange} · ${scope}`;

  switch (name) {
    case "list_masses": {
      const filters = queries.list_masses.input.parse(raw);
      const colour = liturgicalColourOptions.find((option) => option.value === filters.colour)?.label;
      const masses = await lookup(() => loadMasses(prisma, {
        ...massRange(range),
        cottaStyle: filters.cottaStyle,
        liturgicalColor: filters.colour,
        cancelledAt: filters.status === "all" ? undefined : filters.status === "cancelled" ? { not: null } : null,
        ...(filters.title ? { OR: [
          { name: { contains: filters.title, mode: "insensitive" } },
          { liturgicalTitle: { contains: filters.title, mode: "insensitive" } },
        ] } : {}),
      }));
      const matching = masses.map((source) => ({
        ...massSummary(source),
        colourLabel: liturgicalColourOptions.find(({ value }) => value === source.liturgicalColor)?.label,
      })).filter((mass) =>
        (!filters.time || mass.time === filters.time) && (!filters.form || mass.form === filters.form) &&
        (!filters.weekday || weekdays[new Date(mass.date).getUTCDay()] === filters.weekday));
      const details = [cotta && `${cotta} cotta`, colour, filters.form && formLabels[filters.form], filters.weekday,
        filters.time, filters.title, filters.status === "cancelled" && "Cancelled only", filters.status === "all" && "Includes cancelled"]
        .filter((label): label is string => Boolean(label));
      if (filters.countOnly) {
        const total = matching.length;
        return report({ summary: `${total} matching ${total === 1 ? "Mass" : "Masses"}`, context,
          note: details.join(" · ") || undefined, total: 0, rows: [] });
      }
      return { kind: "masses", answer: {
        total: matching.length, range: formattedRange, includesUnpublished: includeUnpublished, filters: details,
        masses: matching.slice(0, limit).map((mass) => {
          const starts = new Date(mass.startsAt);
          const cottaLabel = cottaStyleOption(mass.cottaStyle)?.label;
          const formLabel = Object.entries(formLabels).find(([key]) => key === mass.form)?.[1];
          return { name: mass.name, date: massDate(starts), time: massTime(starts), href: massLink(mass.id),
            details: [rotaStateInfo(mass.rotaState).label, formLabel, mass.colourLabel, cottaLabel && `${cottaLabel} cotta`,
              mass.cancelled && "Cancelled Mass"].filter((detail): detail is string => Boolean(detail)) };
        }),
      } };
    }
    case "list_staffing_gaps": {
      const { requiredOnly } = queries.list_staffing_gaps.input.parse(raw);
      const { items, total } = await lookup(() => listStaffingGaps({ ...range, requiredOnly, now }));
      return report({ context, total,
        summary: total ? `${total} upcoming ${total === 1 ? "Mass needs" : "Masses need"} staffing attention` : "No matching staffing gaps",
        note: requiredOnly ? "Only Masses below required altar-server staffing." : "Includes preferred positions and assignments that need cover.",
        rows: items.map((mass) => ({
          key: mass.id, label: massLabel(mass), href: massLink(mass.id),
          details: [
            rotaStateInfo(mass.rotaState).label, mass.staffing.detail,
            ...(mass.open.length ? [`Open positions · ${mass.open.map(slotLabel).join(", ")}`] : []),
            ...(mass.needsCover.length ? [`Cover needed · ${mass.needsCover.map(slotLabel).join(", ")}`] : []),
            ...(mass.clergy.filled < mass.clergy.total ? [`Clergy positions filled · ${mass.clergy.filled} of ${mass.clergy.total}`] : []),
          ],
        })),
      });
    }
    case "list_assignments":
    case "find_eligible_servers": {
      const cover = name === "find_eligible_servers" ? queries.find_eligible_servers.input.parse(raw) : null;
      const input = cover ?? queries.list_assignments.input.parse(raw);
      const masses = await lookup(() => loadMasses(prisma, {
        ...massRange(range), cancelledAt: null,
        ...(name === "find_eligible_servers" ? { AND: [{ startsAt: { gt: now } }] } : {}),
        ...(input.title ? { OR: [
          { name: { contains: input.title, mode: "insensitive" } },
          { liturgicalTitle: { contains: input.title, mode: "insensitive" } },
        ] } : {}),
      }));
      const matching = masses.filter((mass) => !input.time || parishTimeKey(mass.startsAt) === input.time);
      if (!matching.length) return report({ summary: "No matching Mass", context, total: 0, rows: [] });
      if (matching.length > 1) return report({
        summary: "More than one Mass matches. Ask again with the Mass time or name.", context, total: matching.length,
        rows: matching.slice(0, limit).map(massSummary).map((mass) => ({ key: mass.id, label: massLabel(mass), href: massLink(mass.id) })),
      });
      const [mass] = matching;
      const label = massLabel(massSummary(mass));
      const slots = mass.slots.filter((slot) => slot.state !== "CANCELLED").map(slotSummary);
      if (!cover) {
        return report({ summary: "Recorded Mass assignments", context: label, total: slots.length,
          note: slots.length ? "See the Mass page for current availability and staffing." : "No active positions are configured.",
          rows: slots.slice(0, limit).map((slot) => ({
            key: slot.id, label: slotLabel(slot), href: massLink(mass.id), details: [slot.server ?? "Unassigned"],
          })) });
      }
      const role = cover.role.toLowerCase();
      const positions = slots.filter((slot) => [slot.role, slot.roleName].some((value) => value.toLowerCase() === role)
        && (!cover.position || slot.number === cover.position));
      if (positions.length !== 1) {
        return report({ summary: positions.length ? "Ask again with the position number." : "No matching position. Ask again using a role listed below.",
          context: label, ...positionChoices(positions.length ? positions : slots, mass.id) });
      }
      const [position] = positions;
      const { items, total } = await lookup(() => eligibleServers({ slotId: position.id, scope: range, limit }));
      return report({ summary: total ? `Eligible cover for ${slotLabel(position)}` : `No eligible cover found for ${slotLabel(position)}`,
        context: label, total, rows: items.map((person) => ({ key: person.id, label: person.name })),
        note: "Eligibility uses current qualifications, availability and bookings." });
    }
    case "get_serving_coverage": {
      const filters = queries.get_serving_coverage.input.parse(raw);
      const { items, total, basis } = await lookup(() => getServingCoverage({ ...range, ...filters, now }));
      return report({ summary: total ? `Serving coverage · ${filters.roleScope === "clergy" ? "Clergy" : "Altar servers"}` : "No matching serving coverage records",
        context, total, note: basis, rows: items.map((row) => ({ key: row.profileId, label: row.name, details: [
          `Past recorded assignments · ${row.creditedPast}`, `Eligible past Masses · ${row.eligiblePast}`,
          `Upcoming assignments · ${row.upcomingAssigned}`,
        ] })) });
    }
    case "list_rotas": {
      const { unpublishedOnly, state } = queries.list_rotas.input.parse(raw);
      if (!includeUnpublished && (unpublishedOnly || (state && state !== "PUBLISHED"))) {
        return clarify("Select Include Unpublished Rotas and ask again to look up unpublished rotas.");
      }
      const available = includeUnpublished ? liveRotaStates : ["PUBLISHED"] as const;
      const states = available.filter((value) => (!unpublishedOnly || value !== "PUBLISHED") && (!state || value === state));
      const { items, total } = await lookup(() => listRotas({ ...range, states }));
      return report({ summary: total ? "Matching rotas" : "No matching rotas", context, total, rows: items.map((rota) => ({
        key: rota.id, label: rota.name, href: `/admin/rota/${encodeURIComponent(rota.id)}`,
        details: [displayRange(rota.from, rota.to), rotaStateInfo(rota.state).label],
      })) });
    }
  }
}

function positionChoices(slots: Slot[], massId: string) {
  return { total: slots.length, rows: slots.slice(0, limit).map((slot) => ({ key: slot.id, label: slotLabel(slot), href: massLink(massId) })) };
}
