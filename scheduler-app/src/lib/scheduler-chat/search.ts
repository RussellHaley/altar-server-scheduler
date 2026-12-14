import { z } from "zod";
import { cottaStyleOption, cottaStyleValues, liturgicalColourOptions, liturgicalColourValues } from "../mass-appearance-options";
import { dateRange, time } from "../mcp/input";
import { coverForMass, eligibleServers, getServingCoverage, listMassRoleGaps, listRoles, listRotas, listStaffingGaps, massRange, rotaChanges } from "../mcp/reads";
import { liveRotaStates, loadMasses, massSummary, slotSummary } from "../mcp/schedule";
import { availabilityDate, massDate, massTime, parishDateKey, parishTimeKey } from "../parish-time";
import { prisma } from "../prisma";
import { rotaStateInfo } from "../rota-state";
import type { ChatReport, SchedulerChatReply } from "../scheduler-chat";
import type { SchedulerInference } from "./inference";
import { SchedulerChatError, type ChatPhase } from "./telemetry";
import type { SchedulerChatContext } from "./history";

const date = z.iso.date();
const weekdays = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"] as const;
const formLabels = { "daily-mass": "Daily Mass", "low-mass": "Low Mass", "solemn-mass": "Solemn Mass" };
const massFilters = { weekday: z.enum(weekdays).optional(), form: z.enum(["daily-mass", "low-mass", "solemn-mass"]).optional() };
const searchText = z.string().trim().min(1).max(100);
const massSelector = {
  date: date.optional(), time: time.optional(), title: searchText.optional(),
  previousMass: z.number().int().min(1).max(25).optional().describe("The 1-based number of a Mass shown in the last lookup"),
};
const queries = {
  list_masses: {
    description: "List or count Masses in a date range, optionally by cotta, colour, form, weekday, time, Mass or liturgical title, or cancellation.",
    input: z.strictObject({
      ...dateRange, cottaStyle: z.enum(cottaStyleValues).optional(), colour: z.enum(liturgicalColourValues).optional(),
      ...massFilters,
      time: time.optional(), title: searchText.optional().describe("Explicit Mass or feast title fragment, never a person's assignment"),
      status: z.enum(["scheduled", "cancelled", "all"]).optional().describe("Defaults to scheduled"), countOnly: z.boolean().optional(),
    }),
  },
  list_staffing_gaps: {
    description: "Find upcoming Masses with open positions, assignments needing cover, or staffing shortages.",
    input: z.strictObject({ ...dateRange, ...massFilters,
      requiredOnly: z.boolean().optional().describe("Only Masses below required altar-server staffing, excluding preferred-only shortages"),
      countOnly: z.boolean().optional(),
    }),
  },
  list_my_assignments: {
    description: "Find Masses assigned to the signed-in person. Use for 'Am I scheduled?', 'When am I serving?' and 'my assignments'. Never pass names or account IDs.",
    input: z.strictObject({ ...dateRange }),
  },
  count_masses_with_role_gaps: {
    description: "Count or list Masses with zero people assigned to a specific role, or with at least one unfilled slot in that role. Count Masses once each. Omit both dates to use the upcoming 31 days.",
    input: z.strictObject({
      from: date.optional(), to: date.optional(), role: searchText.describe("Scheduling role name in the singular, or its code; torchbearer is TB"),
      ...massFilters, match: z.enum(["none_assigned", "any_unfilled"]),
      showMasses: z.boolean().optional().describe("True when asked which Masses match or asked to show/list them"),
    }),
  },
  list_assignments: {
    description: "Show the recorded serving team and each role at one Mass. Time is optional when one Mass matches.",
    input: z.strictObject(massSelector),
  },
  find_eligible_servers: {
    description: "Find qualified available candidates for one role at an upcoming Mass, accounting for conflicting bookings. Specify slot number only if given.",
    input: z.strictObject({ ...massSelector, role: searchText, position: z.number().int().min(1).max(50).optional() }),
  },
  find_mass_cover: {
    description: "List eligible cover candidates for all open positions and assignments needing cover at a single upcoming Mass.",
    input: z.strictObject(massSelector),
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
  get_rota_changes: {
    description: "Compare a rota with its latest published version. Resolve the rota by its overlapping date range and optionally its explicit title.",
    input: z.strictObject({ ...dateRange, title: searchText.optional() }),
  },
  list_roles: {
    description: "List active scheduling roles and their abbreviations.",
    input: z.strictObject({}),
  },
  repeat_lookup: {
    description: "Repeat the previous date-range search with new dates or additional Mass form or weekday filters.",
    input: z.strictObject({ from: date.optional(), to: date.optional(), ...massFilters }),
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
  list_my_assignments: "my_assignments", count_masses_with_role_gaps: "role_gap_count",
  find_mass_cover: "mass_cover", get_rota_changes: "rota_changes",
  repeat_lookup: "unclassified",
} as const;
const lookupLabels = {
  list_masses: "Mass date lookup", list_staffing_gaps: "Staffing gap lookup", list_assignments: "Assignment lookup",
  find_eligible_servers: "Cover candidate lookup", get_serving_coverage: "Serving coverage report",
  list_rotas: "Rota lookup", list_roles: "Role list",
  list_my_assignments: "Your own Mass assignments", count_masses_with_role_gaps: "Count Masses with a gap in one role",
  find_mass_cover: "Find eligible cover for each position that needs it at one Mass", get_rota_changes: "Compare the rota with its latest publication",
  repeat_lookup: "Repeat the previous search",
} as const;
type QueryName = keyof typeof queries;
export type SchedulerSearchMetrics = {
  category: (typeof categories)[QueryName] | "unclassified" | "cotta_style";
  requestSummary?: string;
  phase: ChatPhase;
  tool?: QueryName;
  clarificationReason?: "no_tool_selected" | "personal_lookup_mismatch" | "invalid_tool_arguments" | "incomplete_date_range" | "date_range_out_of_bounds";
  inferenceCalls: number;
  schedulerCalls: number;
  inferenceDurationMs?: number;
  schedulerDurationMs: number;
  inputTokens: number | null;
  outputTokens: number | null;
};

const clarify = (message: string): SchedulerChatReply => ({ kind: "clarify", message });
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

function staffingFilters({ weekday, form }: { weekday?: typeof weekdays[number]; form?: keyof typeof formLabels }) {
  return {
    weekday: weekday ? weekdays.indexOf(weekday) : undefined,
    form,
    description: [weekday, form && formLabels[form]].filter(Boolean).join(" · "),
  };
}

const repeatableQueries = ["list_masses", "list_staffing_gaps", "list_my_assignments", "count_masses_with_role_gaps", "get_serving_coverage", "list_rotas"] as const;
const massFilterQueries = ["list_masses", "list_staffing_gaps", "count_masses_with_role_gaps"];

export async function answerSchedulerQuestion({ inference, question, accountId, includeUnpublished, previous, remember, signal, metrics, now = new Date() }: {
  inference: SchedulerInference;
  question: string;
  accountId: string;
  includeUnpublished: boolean;
  previous?: SchedulerChatContext | null;
  remember?: (context: SchedulerChatContext) => void;
  signal: AbortSignal;
  metrics: SchedulerSearchMetrics;
  now?: Date;
}): Promise<SchedulerChatReply> {
  const instructions = `Today is ${parishDateKey(now)} in America/Vancouver. Convert the question into one supported read-only lookup.
Use inclusive parish dates and Monday-to-Sunday weeks, with a maximum range of ${maxRangeDays} days. Resolve relative dates from today.
If a required date, Mass, or role is missing, or the lookup cannot represent the request, make no call. Do not silently drop requested filters.
For "who is serving" at a specific Mass use list_assignments. For who can fill or cover a specific position use find_eligible_servers. For cover across one Mass use find_mass_cover.
Questions about whether or when the user is scheduled or serving refer to the signed-in account. Use list_my_assignments for "I", "me" or "my" in this context. Never use get_serving_coverage for a personal question.
For Masses missing a named role, use count_masses_with_role_gaps. Use none_assigned for zero people assigned, or any_unfilled for Masses still short of that role. Set showMasses if they ask which ones. Use no dates when the question leaves them unspecified.
For changes since the last rota publication use get_rota_changes.
For who has served the most or who hasn't had a chance, use get_serving_coverage. Individual names are not lookup filters.
Include only filters explicitly requested or inherent in the question. Use 24-hour local times. Do not use web search or perform changes.`;
  // The provider gets only the previous lookup type, date bounds, and number of displayed references.
  const hints = previous ? `
The last lookup was ${previous.tool}. It showed ${previous.massIds.length} Mass references. Its range was ${previous.arguments.from ?? "unspecified"} through ${previous.arguments.to ?? "unspecified"}.
For "the first one" use previousMass: 1 in the matching Mass tool. For "that Mass" use previousMass: 1 only if one Mass was shown. Ask for clarification if ambiguous. Do not supply other Mass selectors with previousMass.
Use repeat_lookup only when the user asks to carry forward the prior search with different dates or narrower filters. A standalone question starts a fresh lookup.` : "";
  signal.throwIfAborted();
  metrics.phase = "inference";
  metrics.inferenceCalls++;
  metrics.inputTokens = null;
  metrics.outputTokens = null;
  const inferenceStarted = performance.now();
  const call = await inference.toolCall({ instructions: instructions + hints, question, tools, signal,
    onTokenUsage: ({ inputTokens, outputTokens }) => {
      metrics.inputTokens = inputTokens;
      metrics.outputTokens = outputTokens;
    },
  }).finally(() => {
    metrics.inferenceDurationMs = Math.round(performance.now() - inferenceStarted);
  });
  signal.throwIfAborted();
  metrics.phase = "interpretation";
  if (!call) {
    metrics.clarificationReason = "no_tool_selected";
    return clarify("Ask about Masses, your own assignments, staffing gaps, cover for a specific position, serving coverage, rota status, or roles. Include a date or range where relevant.");
  }
  if (!Object.hasOwn(queries, call.name)) throw new SchedulerChatError("unknown_tool");

  // Count each scheduler operation when it starts, including operations that fail.
  async function lookup<T>(read: () => Promise<T>) {
    signal.throwIfAborted();
    metrics.phase = "scheduler_lookup";
    metrics.schedulerCalls++;
    const started = performance.now();
    try {
      const result = await read();
      signal.throwIfAborted();
      metrics.phase = "response";
      return result;
    } finally {
      metrics.schedulerDurationMs += Math.round(performance.now() - started);
    }
  }

  let name = call.name as QueryName;
  metrics.tool = name;
  let raw: unknown;
  try {
    raw = JSON.parse(call.arguments);
  } catch {
    throw new SchedulerChatError("invalid_tool_json");
  }
  if (name === "repeat_lookup") {
    const overrides = queries.repeat_lookup.input.safeParse(raw);
    const previousTool = repeatableQueries.find((tool) => tool === previous?.tool);
    if (!previous || !previousTool || !overrides.success) {
      return clarify("Specify the date range or Mass you want to check.");
    }
    const { from, to, weekday, form } = overrides.data;
    if (Boolean(from) !== Boolean(to) || ((weekday || form) && !massFilterQueries.includes(previous.tool))) {
      return clarify("Give a complete date range or specify the Masses you want to filter.");
    }
    name = previousTool;
    raw = { ...previous.arguments, ...overrides.data };
  }
  const asksAboutOwnAssignments = /\b(?:am i (?:assigned|scheduled|serving)|(?:when|where) do i serve|my (?:mass |serving )?(?:schedule|assignments?))\b/i.test(question);
  if (asksAboutOwnAssignments && name !== "list_my_assignments") {
    metrics.clarificationReason = "personal_lookup_mismatch";
    return clarify("I couldn't resolve your personal schedule from that question. Try “When am I scheduled to serve this month?”");
  }
  const selected = queries[name].input.safeParse(raw);
  if (!selected.success) {
    metrics.clarificationReason = "invalid_tool_arguments";
    return clarify("Include a date or date range and any specific Mass time or position needed for the lookup.");
  }
  const args = selected.data;
  let bounds = "from" in args && typeof args.from === "string" && "to" in args && typeof args.to === "string"
    ? { from: args.from, to: args.to }
    : "date" in args && typeof args.date === "string" ? { from: args.date, to: args.date } : null;
  let referencedMassId: string | undefined;
  if ("previousMass" in args && typeof args.previousMass === "number") {
    if (bounds || ("time" in args && args.time) || ("title" in args && args.title)) {
      return clarify("Which Mass did you mean? Use its number in the previous answer or give its date and time.");
    }
    if (/\b(?:that|this) mass\b/i.test(question) && previous && previous.massIds.length > 1) {
      return clarify("The previous answer showed several Masses. Which Mass did you mean?");
    }
    referencedMassId = previous?.massIds[args.previousMass - 1];
    if (!referencedMassId) return clarify("Which Mass did you mean? Give its date and time or its number in the previous answer.");
    const [mass] = await lookup(() => loadMasses(prisma, {
      id: referencedMassId, cancelledAt: null,
      rota: { state: includeUnpublished ? { in: [...liveRotaStates] } : "PUBLISHED" },
    }));
    if (!mass) return clarify("That Mass is no longer available in this rota scope. Choose another Mass.");
    const day = parishDateKey(mass.startsAt);
    bounds = { from: day, to: day };
  }
  let upcoming = false;
  if (name === "count_masses_with_role_gaps" && !bounds) {
    if (("from" in args && args.from) || ("to" in args && args.to)) {
      metrics.clarificationReason = "incomplete_date_range";
      return clarify("Give both the first and last dates to check.");
    }
    const today = parishDateKey(now);
    const end = new Date(today);
    end.setUTCDate(end.getUTCDate() + 30);
    bounds = { from: today, to: end.toISOString().slice(0, 10) };
    upcoming = true;
  }
  const days = bounds ? (Date.parse(bounds.to) - Date.parse(bounds.from)) / 86_400_000 + 1 : null;
  if (days !== null && (days < 1 || days > maxRangeDays)) {
    metrics.clarificationReason = "date_range_out_of_bounds";
    return clarify(`Choose an ordered date range of at most ${maxRangeDays} days.`);
  }

  const cotta = "cottaStyle" in args ? cottaStyleOption(args.cottaStyle)?.label : undefined;
  metrics.category = cotta ? "cotta_style" : categories[name];
  const scope = includeUnpublished ? "Published and unpublished rotas" : "Published rotas";
  const size = days === 1 ? "one-day range" : days !== null && days <= 7 ? "up to one week"
    : days !== null && days <= 31 ? "up to 31 days" : "up to 93 days";
  const lookupLabel = cotta ? `${cotta} cotta lookup` : lookupLabels[name];
  metrics.requestSummary = bounds ? `${lookupLabel} · ${size} · ${scope.toLowerCase()}` : lookupLabel;
  function saveContext(links: (string | undefined)[], selectedId?: string) {
    const prefix = "/admin/services/";
    const ids = links.flatMap((link) => link?.startsWith(prefix) ? [decodeURIComponent(link.slice(prefix.length))] : []);
    remember?.({
      tool: name,
      arguments: { ...args, ...(repeatableQueries.some((query) => query === name) && bounds ? bounds : {}) },
      massIds: name === "get_rota_changes" ? [] : [...new Set(selectedId ? [selectedId, ...ids] : ids)].slice(0, limit),
    });
  }
  function report(answer: ChatReport, interpretation = lookupLabel, selectedId?: string): SchedulerChatReply {
    saveContext(answer.rows.map((row) => row.href), selectedId);
    return { kind: "report", answer, interpretation };
  }

  if (name === "list_roles") {
    const { items } = await lookup(listRoles);
    return report({ summary: "Active scheduling roles", total: items.length,
      rows: items.slice(0, limit).map(({ code, name }) => ({ key: code, label: name, details: [code] })) });
  }
  if (!bounds) return clarify("What date or Mass would you like to look up?");
  const range = { ...bounds, includeUnpublished, limit };
  const formattedRange = displayRange(range.from, range.to);
  const context = `${formattedRange} · ${scope}`;

  switch (name) {
    case "list_my_assignments": {
      const account = await lookup(() => prisma.userAccount.findUnique({
        where: { id: accountId }, select: { adultProfile: { select: { id: true } } },
      }));
      const profile = account?.adultProfile;
      if (!profile) return report({ summary: "Your account has no linked server profile.", context, total: 0, rows: [] });
      const assigned = { state: "ASSIGNED" as const, assignment: { profileId: profile.id } };
      const masses = await lookup(() => loadMasses(prisma, {
        ...massRange(range), cancelledAt: null, slots: { some: assigned },
      }));
      return report({
        summary: masses.length ? `You are assigned at ${masses.length} ${masses.length === 1 ? "Mass" : "Masses"}.` : "You have no recorded Mass assignments in this period.",
        context, total: masses.length, rows: masses.slice(0, limit).map((mass) => ({
          key: mass.id, label: massLabel(massSummary(mass)), href: massLink(mass.id),
          details: [rotaStateInfo(mass.rota.state).label, ...mass.slots.filter((slot) =>
            slot.state === "ASSIGNED" && slot.assignment?.profileId === profile.id).map(slotSummary).map(slotLabel)],
        })),
      });
    }
    case "count_masses_with_role_gaps": {
      const filter = queries.count_masses_with_role_gaps.input.parse(raw);
      const roles = await lookup(listRoles);
      const role = roles.items.find(({ code, name }) => [code, name].some((label) => label.toLowerCase() === filter.role.toLowerCase()));
      if (!role) return clarify("I couldn't match that role. Ask for the role by its scheduling name or abbreviation.");
      const { weekday, form, description } = staffingFilters(filter);
      const { items, total } = await lookup(() => listMassRoleGaps({
        ...range, limit: filter.showMasses ? limit : 0, weekday, form, roleCode: role.code, match: filter.match,
        upcomingAfter: upcoming ? now : undefined,
      }));
      const criterion = filter.match === "none_assigned" ? `no ${role.name} assigned` : `at least one unfilled ${role.name} position`;
      return report({
        summary: `${total} ${total === 1 ? "Mass has" : "Masses have"} ${criterion}.`,
        context, total: filter.showMasses ? total : 0,
        rows: items.map((mass) => ({ key: mass.id, label: massLabel(mass), href: massLink(mass.id),
          details: [`${mass.assigned} of ${mass.configured} ${role.name} positions assigned`, rotaStateInfo(mass.rotaState).label] })),
        note: "Counts recorded assignments at Masses with active positions for this role.",
      }, [`Count ${upcoming ? "upcoming Masses over 31 days" : "Masses in the requested date range"} with ${criterion}`, description].filter(Boolean).join(" · "));
    }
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
          note: details.join(" · ") || undefined, total: 0, rows: [] }, ["Count Masses", ...details].join(" · "));
      }
      saveContext(matching.slice(0, limit).map((mass) => massLink(mass.id)));
      return { kind: "masses", interpretation: ["List Masses", ...details].join(" · "), answer: {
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
      const input = queries.list_staffing_gaps.input.parse(raw);
      const { requiredOnly, countOnly } = input;
      const { weekday, form, description } = staffingFilters(input);
      const { items, total } = await lookup(() => listStaffingGaps({ ...range, limit: countOnly ? 0 : limit, requiredOnly, weekday, form, now }));
      return report({ context, total: countOnly ? 0 : total,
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
      }, [requiredOnly ? "Find upcoming Masses below required altar-server staffing" : "Find upcoming Masses with open positions or cover needs",
        description].filter(Boolean).join(" · "));
    }
    case "list_assignments":
    case "find_eligible_servers":
    case "find_mass_cover": {
      const cover = name === "find_eligible_servers" ? queries.find_eligible_servers.input.parse(raw) : null;
      const wholeMass = name === "find_mass_cover";
      const input = cover ?? (wholeMass ? queries.find_mass_cover.input.parse(raw) : queries.list_assignments.input.parse(raw));
      const masses = await lookup(() => loadMasses(prisma, {
        ...massRange(range), id: referencedMassId, cancelledAt: null,
        ...(cover || wholeMass ? { AND: [{ startsAt: { gt: now } }] } : {}),
        ...(!referencedMassId && input.title ? { OR: [
          { name: { contains: input.title, mode: "insensitive" } },
          { liturgicalTitle: { contains: input.title, mode: "insensitive" } },
        ] } : {}),
      }));
      const matching = masses.filter((mass) => referencedMassId || !input.time || parishTimeKey(mass.startsAt) === input.time);
      if (!matching.length) return report({ summary: "No matching Mass", context, total: 0, rows: [] });
      if (matching.length > 1) return report({
        summary: "More than one Mass matches. Ask again with the Mass time or name.", context, total: matching.length,
        rows: matching.slice(0, limit).map(massSummary).map((mass) => ({ key: mass.id, label: massLabel(mass), href: massLink(mass.id) })),
      });
      const [mass] = matching;
      const label = massLabel(massSummary(mass));
      const interpretation = referencedMassId ? `${lookupLabel} · ${label} (from your previous answer)` : lookupLabel;
      if (wholeMass) {
        const { items, total } = await lookup(() => coverForMass(mass, { limit }));
        return report({
          summary: total ? `Cover candidates for ${total} ${total === 1 ? "position" : "positions"}` : "No positions need cover at this Mass.",
          context: label, total,
          rows: items.map(({ position, candidates, totalCandidates }) => ({
            key: position.id, label: slotLabel(position), href: massLink(mass.id),
            details: totalCandidates ? [
              ...candidates.map((person) => person.alsoEligibleElsewhere ? `${person.name} · also eligible for another opening` : person.name),
              ...(totalCandidates > candidates.length ? [`Showing ${candidates.length} of ${totalCandidates} candidates`] : []),
            ] : ["No eligible candidates"],
          })),
          note: total ? "Each list is for one position. A candidate can fill only one position at this Mass." : undefined,
        }, interpretation, mass.id);
      }
      const slots = mass.slots.filter((slot) => slot.state !== "CANCELLED").map(slotSummary);
      if (!cover) {
        return report({ summary: "Recorded Mass assignments", context: label, total: slots.length,
          note: slots.length ? "See the Mass page for current availability and staffing." : "No active positions are configured.",
          rows: slots.slice(0, limit).map((slot) => ({
            key: slot.id, label: slotLabel(slot), href: massLink(mass.id), details: [slot.server ?? "Unassigned"],
          })) }, interpretation, mass.id);
      }
      const role = cover.role.toLowerCase();
      const positions = slots.filter((slot) => [slot.role, slot.roleName].some((value) => value.toLowerCase() === role)
        && (!cover.position || slot.number === cover.position));
      if (positions.length !== 1) {
        return report({ summary: positions.length ? "Ask again with the position number." : "No matching position. Ask again using a role listed below.",
          context: label, ...positionChoices(positions.length ? positions : slots, mass.id) }, interpretation, mass.id);
      }
      const [position] = positions;
      const { items, total } = await lookup(() => eligibleServers({ slotId: position.id, scope: range, limit }));
      return report({ summary: total ? `Eligible cover for ${slotLabel(position)}` : `No eligible cover found for ${slotLabel(position)}`,
        context: label, total, rows: items.map((person) => ({ key: person.id, label: person.name })),
        note: "Eligibility uses current qualifications, availability and bookings." }, interpretation, mass.id);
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
    case "get_rota_changes": {
      const { title } = queries.get_rota_changes.input.parse(raw);
      const states = includeUnpublished ? liveRotaStates : ["PUBLISHED"] as const;
      const rotas = await lookup(() => listRotas({ ...range, states, title }));
      if (rotas.total !== 1) {
        return report({
          summary: rotas.total ? "More than one rota matches. Ask again with the rota name." : "No matching rota to compare.",
          context, total: rotas.total, rows: rotas.items.map((rota) => ({
            key: rota.id, label: rota.name, href: `/admin/rota/${encodeURIComponent(rota.id)}`,
            details: [displayRange(rota.from, rota.to), rotaStateInfo(rota.state).label],
          })),
        });
      }
      const [rota] = rotas.items;
      const rotaHref = `/admin/rota/${encodeURIComponent(rota.id)}`;
      const changes = await lookup(() => rotaChanges({ rotaId: rota.id, limit }));
      if (changes.status === "BASELINE_UNAVAILABLE") {
        return report({ summary: "This rota has no saved publication to compare.", context: rota.name, total: 0, rows: [] });
      }
      const labels: Record<string, string> = { name: "Name", startsAt: "Date and time", form: "Mass form", cottaStyle: "Cotta style", liturgicalColor: "Liturgical colour" };
      const baseline = new Date(changes.publishedAt);
      return report({
        summary: changes.total ? `${changes.total} changed ${changes.total === 1 ? "Mass" : "Masses"}` : "No changes since the latest publication.",
        context: `${rota.name} · Published ${massDate(baseline)} at ${massTime(baseline)}`, total: changes.total,
        rows: changes.items.map((change) => {
          const mass = change.current ?? change.previous;
          const details = change.type === "UPDATED" ? [
            ...change.fields.map((field) => {
              if (field === "startsAt") {
                const previousStart = new Date(change.previous.startsAt);
                return `Previously scheduled for ${massDate(previousStart)} at ${massTime(previousStart)}`;
              }
              const before = change.previous[field];
              const after = change.current[field];
              return `${labels[field]} changed from ${before ?? "unspecified"} to ${after ?? "unspecified"}`;
            }),
            ...change.assignments.map(({ previous, current }) => {
              const slot = current ?? previous;
              return `${slot?.role} ${slot?.number} · ${previous?.server ?? "Unassigned"} → ${current?.server ?? "Unassigned"}`;
            }),
          ] : [change.type === "ADDED" ? "Added" : change.type === "CANCELLED" ? "Cancelled" : "Removed"];
          return { key: mass.id, label: massLabel(mass), href: change.type === "REMOVED" ? rotaHref : massLink(mass.id), details };
        }),
      });
    }
  }
}

function positionChoices(slots: Slot[], massId: string) {
  return { total: slots.length, rows: slots.slice(0, limit).map((slot) => ({ key: slot.id, label: slotLabel(slot), href: massLink(massId) })) };
}
