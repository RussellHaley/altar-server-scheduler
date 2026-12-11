import { auth } from "@/auth";
import { countActiveBatches } from "@/lib/mcp/active-batches";
import { mcpConfiguration } from "@/lib/mcp/auth";

export async function GET() {
  const headers = { "Cache-Control": "private, no-store" };
  const session = await auth();
  const user = session?.user;
  if (!user?.id || !user.isAdministrator) return new Response(null, { status: 403, headers });

  const config = mcpConfiguration();
  if (!config) return new Response(null, { status: 404, headers });

  return Response.json({ count: await countActiveBatches(user.id, config.environment) }, { headers });
}
