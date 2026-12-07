import { randomUUID } from "node:crypto";
import { z } from "zod";
import { auth } from "@/auth";
import { maxChatQuestionLength, type SchedulerChatReply } from "@/lib/scheduler-chat";
import { chatFeedbackProof } from "@/lib/scheduler-chat/feedback-proof";
import { schedulerChatEnabled, schedulerInference } from "@/lib/scheduler-chat/inference";
import { answerSchedulerQuestion, type SchedulerSearchMetrics } from "@/lib/scheduler-chat/search";

export const runtime = "nodejs";

const inputSchema = z.strictObject({ question: z.string().trim().min(1).max(maxChatQuestionLength), includeUnpublished: z.boolean() });
const maxBodyBytes = 4096;
const maxCallsPerHour = 30;
const hourMs = 3_600_000;
const timeoutMs = 20_000;
let active = false;
let currentHour = -1;
let callsThisHour = 0;

function failure(error: string, status: number) {
  return Response.json({ error }, { status, headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  if (!schedulerChatEnabled()) return failure("Scheduling Assistant is disabled.", 404);
  const session = await auth();
  if (!session?.user?.id) return failure("Sign in to use Scheduling Assistant.", 401);
  // Next.js can normalize the hostname in request.url even when the browser uses a loopback IP.
  const origin = `${new URL(request.url).protocol}//${request.headers.get("host")}`;
  if (!session.user.isAdministrator || request.headers.get("origin") !== origin) {
    return failure("This request is not allowed.", 403);
  }
  const requestId = randomUUID();
  const started = performance.now();
  const metrics: SchedulerSearchMetrics = { category: "unclassified", inferenceCalls: 0, schedulerCalls: 0, inputTokens: 0, outputTokens: 0 };
  const accountId = session.user.id;
  const inference = schedulerInference();
  function respond(status: number, outcome: string, body: SchedulerChatReply | { error: string }, errorType?: string) {
    const { requestSummary = "No validated scheduler lookup", ...requestMetrics } = metrics;
    console.info(JSON.stringify({
      event: "scheduler_chat_request", timestamp: new Date().toISOString(), requestId, accountId,
      provider: inference?.provider ?? null, model: inference?.model ?? null,
      durationMs: Math.round(performance.now() - started), status, outcome, errorType, ...requestMetrics,
      requestSummary: (process.env.SCHEDULER_CHAT_LOG_SUMMARY ?? "true") === "true" ? requestSummary : undefined,
    }));
    const headers = new Headers({ "Cache-Control": "no-store", "X-Request-ID": requestId });
    const proof = "kind" in body ? chatFeedbackProof(requestId, accountId) : null;
    if (proof) headers.set("X-Scheduler-Feedback-Proof", proof);
    return Response.json(body, { status, headers });
  }
  if (!inference) return respond(503, "unconfigured", { error: "Scheduling Assistant needs a provider key." });
  if (!request.body || request.headers.get("content-type")?.split(";")[0] !== "application/json") {
    return respond(400, "invalid_request", { error: "Send a valid question." });
  }

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let bytes = 0;
  let input;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > maxBodyBytes) {
        await reader.cancel();
        return respond(413, "invalid_request", { error: "The question is too long." });
      }
      chunks.push(value);
    }
    input = inputSchema.safeParse(JSON.parse(Buffer.concat(chunks).toString("utf8")));
  } catch {
    if (request.signal.aborted) return respond(499, "cancelled", { error: "Search cancelled." });
    return respond(400, "invalid_request", { error: "Send a valid question." });
  } finally {
    reader.releaseLock();
  }
  if (!input.success) return respond(400, "invalid_request", { error: "Send a valid question." });
  if (request.signal.aborted) return respond(499, "cancelled", { error: "Search cancelled." });

  const hour = Math.floor(Date.now() / hourMs);
  if (hour !== currentHour) {
    currentHour = hour;
    callsThisHour = 0;
  }
  if (active) return respond(429, "busy", { error: "Another search is running. Try again shortly." });
  if (callsThisHour >= maxCallsPerHour) return respond(429, "usage_limit", { error: "The trial's hourly usage limit has been reached." });

  active = true;
  callsThisHour += 1;
  const timeout = AbortSignal.timeout(timeoutMs);
  const signal = AbortSignal.any([request.signal, timeout]);
  try {
    const reply = await answerSchedulerQuestion({ ...input.data, accountId, inference, signal, metrics });
    return respond(200, reply.kind === "clarify" ? "clarification" : "completed", reply);
  } catch (error) {
    if (request.signal.aborted) return respond(499, "cancelled", { error: "Search cancelled." });
    if (timeout.aborted) return respond(504, "timed_out", { error: "The search timed out. Try again." });
    return respond(502, "failed", { error: "Scheduling Assistant is temporarily unavailable." }, error instanceof Error ? error.constructor.name : typeof error);
  } finally {
    active = false;
  }
}
