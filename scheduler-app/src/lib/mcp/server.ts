import { McpServer, type StandardSchemaWithJSON } from "@modelcontextprotocol/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "../prisma";
import { cottaStyleValues } from "../mass-appearance-options";
import { applyBatch, BatchError, createBatch, getBatch, summarizeBatch, type BatchActor } from "./batches";
import { absence, assignmentChanges, date, dateRange, deactivation, fill, id, massChanges, page, publication, rotaImport, serverImport } from "./input";
import { refreshSchedulingViews } from "./revalidate";
import { generateFill } from "./plan-assignments";
import { eligibleServers, findServers, getRota, getServingCoverage, listMasses, listRoles, listRotas, listStaffingGaps, rotaChanges } from "./reads";

type Actor = BatchActor & { canWrite: boolean };
const range = { ...dateRange, ...page, rotaId: id.optional(), includeUnpublished: z.boolean().optional() };

const output = z.object({ ok: z.boolean(), result: z.unknown().optional(), code: z.string().optional(), message: z.string().optional() });

export function schedulerMcp(actor: Actor) {
  const server = new McpServer({ name: "sjhn-altar-server-scheduler", version: "1.0.0" });
  const register = <T extends z.ZodObject>(name: string, description: string, inputSchema: T, writes: boolean,
    callback: (input: z.output<T>) => Promise<unknown>) => {
    if (writes && !actor.canWrite) return;
    server.registerTool<typeof output, StandardSchemaWithJSON>(name, {
      description, inputSchema, outputSchema: output,
      annotations: { readOnlyHint: !writes, destructiveHint: name === "apply_batch", idempotentHint: name === "apply_batch" || !writes, openWorldHint: false },
    }, async (args) => {
      try {
        const structuredContent = { ok: true as const, result: await callback(inputSchema.parse(args)) };
        return { content: [{ type: "text" as const, text: JSON.stringify(structuredContent) }], structuredContent };
      } catch (error) {
        const expected = error instanceof BatchError || error instanceof z.ZodError ||
          (error instanceof Error && error.constructor === Error);
        if (!expected) console.error("Scheduler MCP tool failed", name, error instanceof Error ? error.name : typeof error);
        const structuredContent = { ok: false as const, code: error instanceof BatchError ? error.code : expected ? "INVALID_OR_UNAVAILABLE" : "SCHEDULER_ERROR",
          message: expected && error instanceof Error ? error.message : "The scheduler could not complete this operation." };
        return { isError: true, content: [{ type: "text" as const, text: JSON.stringify(structuredContent) }], structuredContent };
      }
    });
  };
  const preview = async (operation: Parameters<typeof createBatch>[1], input: unknown) => summarizeBatch(await createBatch(actor, operation, input));

  register("list_rotas", "List rotas overlapping a parish-local date range.", z.strictObject(range), false, listRotas);
  register("get_rota", "Read the saved positions and assignments on a rota.", z.strictObject({ rotaId: id, from: date.optional(), to: date.optional(), ...page }), false, getRota);
  register("list_masses", "List Masses in the parish calendar, optionally filtering by cotta style.", z.strictObject({ ...range,
    cottaStyle: z.enum(cottaStyleValues).optional(), includeCancelled: z.boolean().optional(),
  }), false, listMasses);
  register("get_serving_coverage", "Summarize recorded assignments and eligible serving opportunities.", z.strictObject({
    ...range, roleScope: z.enum(["servers", "clergy"]).optional(),
  }), false, getServingCoverage);
  register("find_servers", "Find enrolled roster profiles by name and list their qualifications.", z.strictObject({ nameQuery: z.string().trim().min(1).max(100), ...page }), false, findServers);
  register("list_roles", "List active role codes and names.", z.strictObject({}), false, listRoles);
  register("list_eligible_servers", "Find qualified, available replacements for a specific position.", z.strictObject({ slotId: id, ...page }), false, eligibleServers);
  register("list_staffing_gaps", "List upcoming vacancy and coverage issues.", z.strictObject(range), false, listStaffingGaps);
  register("get_rota_changes", "Compare a rota to its latest or selected publication snapshot.", z.strictObject({ rotaId: id, revisionId: id.optional(), ...page }), false, rotaChanges);

  register("preview_server_import", "Prepare a reviewed batch of new profiles and qualification grants.", z.strictObject({ document: serverImport }), true, ({ document }) => preview("servers", document));
  register("preview_ordo_import", "Preview inserting Masses and their positions from a version 1 Ordo calendar export.", z.strictObject({ document: z.record(z.string(), z.unknown()) }), true, ({ document }) => preview("ordo", document));
  register("preview_rota_import", "Prepare a reviewed batch assigning specified servers into open positions.", z.strictObject({ document: rotaImport }), true, ({ document }) => preview("rota", document));
  register("preview_fill_vacancies", "Propose assignments for open positions using parish staffing and eligibility rules.", fill, true, async (input) => {
    const selected = await prisma.rota.findUnique({ where: { id: input.rotaId }, select: { state: true } });
    if (!selected || !["DRAFT", "GENERATED", "UNDER_REVIEW"].includes(selected.state)) throw new BatchError("ROTA_NOT_EDITABLE", "Choose an unpublished rota.");
    return preview("fill", await generateFill(prisma, input));
  });
  register("preview_unavailability", "Prepare a whole-day unavailability block after confirming the server and dates.", absence, true, (input) => preview("absence", input));
  register("preview_server_deactivation", "Prepare deactivation of an existing server profile while preserving its history.", deactivation, true, (input) => preview("deactivate", input));
  register("preview_assignment_changes", "Prepare a confirmed replacement, move, swap, or removal using the expected slot occupants.", assignmentChanges, true, (input) => preview("assignment", input));
  register("preview_mass_changes", "Prepare explicit Mass additions, cancellations or date and time changes.", massChanges, true, (input) => preview("mass", input));
  register("preview_rota_publication", "Prepare a separate review of publication to the parish calendar.", publication, true, (input) => preview("publish", input));
  register("apply_batch", "Apply an exact batch after the administrator approves it on the scheduler review page. Reuse the same key when retrying.", z.strictObject({ previewId: id, idempotencyKey: id }), true,
    async ({ previewId, idempotencyKey }) => {
      const batch = await applyBatch(actor, previewId, idempotencyKey);
      refreshSchedulingViews();
      revalidatePath(summarizeBatch(batch).reviewPath);
      return summarizeBatch(batch);
    });
  register("get_batch", "Read the status or committed receipt of your own scheduling batch.", z.strictObject({ previewId: id }), false,
    async ({ previewId }) => summarizeBatch(await getBatch(actor, previewId)));
  return server;
}
