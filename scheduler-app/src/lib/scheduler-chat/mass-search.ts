import { z } from "zod";
import { cottaStyleOption, cottaStyleValues } from "../mass-appearance-options";
import { listMasses } from "../mcp/reads";
import { availabilityDate, massDate, massTime, parishDateKey } from "../parish-time";
import { rotaStateInfo } from "../rota-state";
import type { SchedulerChatReply } from "../scheduler-chat";
import type { SchedulerInference } from "./inference";

const dates = z.strictObject({ from: z.iso.date(), to: z.iso.date(), cottaStyle: z.enum(cottaStyleValues).optional() });
const { $schema, ...parameters } = z.toJSONSchema(dates, { target: "draft-7" });
const tool = { name: "list_masses", description: "Find Masses in an inclusive parish-local date range.", parameters };
const clarify = { kind: "clarify", message: "Ask for Mass dates or a cotta style and include a day, week or month." } as const;
const maxMasses = 25;
const maxRangeDays = 31;
const dayMs = 86_400_000;

export type MassSearchMetrics = {
  category: "unclassified" | "mass_dates" | "cotta_style";
  requestSummary?: string;
  inferenceCalls: number;
  schedulerCalls: number;
  inputTokens: number | null;
  outputTokens: number | null;
};

export async function answerMassQuestion({ inference, question, includeUnpublished, signal, metrics, now = new Date() }: {
  inference: SchedulerInference;
  question: string;
  includeUnpublished: boolean;
  signal: AbortSignal;
  metrics: MassSearchMetrics;
  now?: Date;
}): Promise<SchedulerChatReply> {
  const instructions = `Today is ${parishDateKey(now)} in America/Vancouver. Interpret the user's request only as a search for Mass dates or for Masses by cotta style. Call list_masses only if an inclusive date range of at most 31 days and any requested cotta style are clear. Resolve relative dates in parish local time, with weeks running Monday to Sunday. Only use cottaStyle for an explicit Plain or Lace request. For other requests, missing dates, ambiguous dates, or additional filters the tool cannot represent, return without a tool call. Do not use web search or other tools.`;
  signal.throwIfAborted();
  metrics.inferenceCalls += 1;
  metrics.inputTokens = null;
  metrics.outputTokens = null;
  const call = await inference.toolCall({ instructions, question, tool, signal,
    onTokenUsage: ({ inputTokens, outputTokens }) => {
      metrics.inputTokens = inputTokens;
      metrics.outputTokens = outputTokens;
    },
  });
  signal.throwIfAborted();
  if (!call) return clarify;
  if (call.name !== tool.name) throw new Error("Unexpected inference tool");

  const parsed = dates.safeParse(JSON.parse(call.arguments));
  if (!parsed.success) throw new Error("Invalid Mass lookup arguments");
  const { from, to, cottaStyle } = parsed.data;
  metrics.category = cottaStyle ? "cotta_style" : "mass_dates";
  const duration = (Date.parse(to) - Date.parse(from)) / dayMs + 1;
  if (duration < 1 || duration > maxRangeDays) return clarify;

  const cottaLabel = cottaStyleOption(cottaStyle)?.label ?? null;
  const lookup = cottaLabel ? `${cottaLabel} cotta lookup` : "Mass date lookup";
  const rangeSize = duration === 1 ? "one-day range" : duration <= 7 ? "up to one week" : "up to 31 days";
  const scope = includeUnpublished ? "published and unpublished rotas" : "published rotas";
  metrics.requestSummary = `${lookup} · ${rangeSize} · ${scope}`;

  metrics.schedulerCalls += 1;
  const { items, total } = await listMasses({ from, to, cottaStyle, includeUnpublished, limit: maxMasses });
  signal.throwIfAborted();
  const start = availabilityDate(new Date(from));
  const end = availabilityDate(new Date(to));
  return { kind: "masses", answer: {
    total,
    range: from === to ? start : `${start} – ${end}`,
    cotta: cottaLabel,
    includesUnpublished: includeUnpublished,
    masses: items.map((mass) => ({
      name: mass.name,
      date: massDate(new Date(mass.startsAt)),
      time: massTime(new Date(mass.startsAt)),
      href: `/admin/services/${encodeURIComponent(mass.id)}`,
      state: rotaStateInfo(mass.rotaState).label,
      cotta: cottaStyleOption(mass.cottaStyle)?.label ?? null,
    })),
  } };
}
