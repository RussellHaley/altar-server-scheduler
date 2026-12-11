import { mcpConfiguration, protectedResourceMetadata } from "@/lib/mcp/auth";

export const dynamic = "force-dynamic";

export function GET(request: Request) {
  const config = mcpConfiguration();
  if (config?.mode !== "oauth" || request.headers.get("host") !== new URL(config.origin).host) return new Response(null, { status: 404 });
  return Response.json(protectedResourceMetadata(config));
}
