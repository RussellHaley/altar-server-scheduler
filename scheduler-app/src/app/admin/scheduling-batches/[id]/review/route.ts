import { auth } from "@/auth";
import { mcpConfiguration } from "@/lib/mcp/auth";
import { applyBatch, BatchError, completeProfileDetails, rejectBatch, reviewPath, setBatchApproval } from "@/lib/mcp/batches";
import { refreshSchedulingViews } from "@/lib/mcp/revalidate";
import { z } from "zod";

const formInput = z.object({
  intent: z.enum(["details", "approve", "withdraw", "apply", "reject"]),
  fingerprint: z.string().regex(/^[a-f0-9]{64}$/),
});

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const configuration = mcpConfiguration();
  if (!configuration || request.headers.get("origin") !== configuration.origin ||
      request.headers.get("host") !== new URL(configuration.origin).host) return new Response(null, { status: 403 });
  const session = await auth();
  if (!session?.user?.id || !session.user.isAdministrator) return new Response(null, { status: 403 });
  const actor = { actorId: session.user.id, environment: configuration.environment };
  const { id } = await params;
  const url = new URL(reviewPath(id), configuration.origin);
  try {
    if (Number(request.headers.get("content-length")) > 96 * 1024) return new Response(null, { status: 413 });
    const form = await request.formData();
    const { intent, fingerprint } = formInput.parse(Object.fromEntries(form));
    if (intent === "details") await completeProfileDetails(actor, id, fingerprint, form);
    else if (intent === "apply") {
      await applyBatch(actor, id, `scheduler-review:${id}`, fingerprint);
      refreshSchedulingViews();
    } else if (intent === "reject") await rejectBatch(actor, id, fingerprint);
    else await setBatchApproval(actor, id, fingerprint, intent === "approve");
  } catch (error) {
    if (error instanceof BatchError) url.searchParams.set("issue", error.code);
    else {
      console.error("Scheduling batch review failed", error instanceof Error ? error.name : typeof error);
      url.searchParams.set("issue", "SCHEDULER_ERROR");
    }
  }
  return Response.redirect(url, 303);
}
