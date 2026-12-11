import { createMcpHandler } from "@modelcontextprotocol/server";
import { authenticateMcp, mcpConfiguration } from "@/lib/mcp/auth";
import { schedulerMcp } from "@/lib/mcp/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const maxRequestBytes = 5 * 1024 * 1024;

async function handle(request: Request) {
  const config = mcpConfiguration();
  if (!config) return new Response(null, { status: 404 });
  const origin = request.headers.get("origin");
  if (request.headers.get("host") !== new URL(config.origin).host || (origin && origin !== config.origin)) {
    return new Response(null, { status: 403 });
  }
  const actor = await authenticateMcp(request, config);
  if (!actor) return new Response(null, { status: 401, headers: {
    "WWW-Authenticate": config.mode === "trial-file"
      ? 'Basic realm="Scheduler trial MCP", charset="UTF-8"'
      : `Bearer resource_metadata="${config.metadata}", scope="scheduler:read"`,
    "Cache-Control": "no-store",
  } });
  let input = request;
  if (request.body) {
    const reader = request.body.getReader();
    const chunks: Uint8Array[] = [];
    let bytes = 0;
    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        bytes += value.byteLength;
        if (bytes > maxRequestBytes) {
          await reader.cancel();
          return new Response(null, { status: 413 });
        }
        chunks.push(value);
      }
    } finally {
      reader.releaseLock();
    }
    input = new Request(request.url, { method: request.method, headers: request.headers, body: Buffer.concat(chunks), signal: request.signal });
  }
  const handler = createMcpHandler(() => schedulerMcp(actor), { maxRequestBodySize: maxRequestBytes });
  const response = await handler.fetch(input);
  // The SDK owns its own response stream. Close the per-request handler after that stream ends.
  if (!response.body) { await handler.close(); return response; }
  const reader = response.body.getReader();
  const body = new ReadableStream<Uint8Array>({
    async pull(controller) {
      try {
        const { done, value } = await reader.read();
        if (!done) controller.enqueue(value);
        else { controller.close(); await handler.close(); }
      } catch (error) {
        controller.error(error);
        await handler.close();
      }
    },
    async cancel(reason) { await reader.cancel(reason); await handler.close(); },
  });
  const headers = new Headers(response.headers);
  headers.set("Cache-Control", "no-store");
  return new Response(body, { status: response.status, headers });
}

export { handle as POST, handle as GET, handle as DELETE };
