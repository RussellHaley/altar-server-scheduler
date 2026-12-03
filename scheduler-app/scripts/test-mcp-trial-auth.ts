import assert from "node:assert/strict";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { mkdtemp, rmdir, unlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { GET, POST } from "../src/app/mcp/route";
import { GET as discovery } from "../src/app/.well-known/oauth-protected-resource/mcp/route";
import { mcpConfiguration } from "../src/lib/mcp/auth";
import { prisma } from "../src/lib/prisma";

assert.ok(new URL(process.env.DATABASE_URL ?? "").pathname.endsWith("_test"), "Use an isolated database ending in _test.");
const origin = "http://127.0.0.1:3939";
const endpoint = origin + "/mcp";
const seed = randomUUID();
const admin = `mcp-trial-admin-${seed}@example.test`;
const server = `mcp-trial-server-${seed}@example.test`;
const unknown = `mcp-trial-unknown-${seed}@example.test`;
const passcode = randomBytes(32).toString("hex");
const replacement = randomBytes(32).toString("hex");

function digest(value: string) { return createHash("sha256").update(value).digest("hex"); }
function basic(email: string, key: string) { return "Basic " + Buffer.from(`${email}:${key}`, "utf8").toString("base64"); }

function request(authorization?: string, url = endpoint) {
  return new Request(url, { headers: { host: "127.0.0.1:3939", ...(authorization ? { authorization } : {}) } });
}

async function listTools() {
  const response = await POST(new Request(endpoint, {
    method: "POST",
    headers: { host: "127.0.0.1:3939", authorization: basic(admin, passcode), accept: "application/json, text/event-stream",
      "content-type": "application/json", "mcp-protocol-version": "2026-07-28", "mcp-method": "tools/list" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list", params: { _meta: {
      "io.modelcontextprotocol/protocolVersion": "2026-07-28",
      "io.modelcontextprotocol/clientInfo": { name: "Trial authentication test", version: "1.0" },
      "io.modelcontextprotocol/clientCapabilities": {},
    } } }),
  }));
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.ok(body.result.tools.some(({ name }: { name: string }) => name === "apply_batch"));
}

async function run() {
  const directory = await mkdtemp(join(tmpdir(), "scheduler-mcp-file-test-"));
  const path = join(directory, "accounts.json");
  try {
    await writeFile(path, JSON.stringify({
      [admin]: digest(passcode), [server]: digest(passcode), [unknown]: digest(passcode),
    }), { mode: 0o600 });
    Object.assign(process.env, {
      APP_ENV: "trial", AUTH_TRIAL_ACCOUNTS_FILE: path, SCHEDULER_MCP_AUTH: "trial-file", SCHEDULER_MCP_ORIGIN: origin,
    });
    await prisma.userAccount.createMany({ data: [
      { email: admin, displayName: "Trial fixture administrator", isAdministrator: true },
      { email: server, displayName: "Trial fixture server", isAdministrator: false },
    ] });

    assert.equal(mcpConfiguration()?.mode, "trial-file");
    const missing = await GET(request());
    assert.equal(missing.status, 401);
    assert.match(missing.headers.get("www-authenticate") ?? "", /^Basic /);
    assert.equal((await GET(request(basic(admin, replacement)))).status, 401);
    assert.equal((await GET(request(basic(server, passcode)))).status, 401);
    assert.equal((await GET(request(basic(unknown, passcode)))).status, 401);
    assert.equal((await GET(request("Bearer " + passcode))).status, 401);
    assert.equal(discovery(request()).status, 404);
    await listTools();

    await prisma.userAccount.update({ where: { email: admin }, data: { isAdministrator: false } });
    assert.equal((await GET(request(basic(admin, passcode)))).status, 401);
    await prisma.userAccount.update({ where: { email: admin }, data: { isAdministrator: true } });
    await writeFile(path, JSON.stringify({ [admin]: digest(replacement) }));
    assert.equal((await GET(request(basic(admin, passcode)))).status, 401);
    assert.equal((await GET(request(basic(admin, replacement)))).status, 405);

    process.env.SCHEDULER_MCP_ORIGIN = "http://scheduler.example.test";
    assert.throws(mcpConfiguration, /requires HTTPS/);
    process.env.SCHEDULER_MCP_ORIGIN = "https://scheduler.example.test";
    assert.equal(mcpConfiguration()?.mode, "trial-file");
    process.env.APP_ENV = "production";
    assert.equal(mcpConfiguration(), null);
    console.log("PASS: trial password file, administrator check, credential rotation, OAuth separation and HTTPS restriction.");
  } finally {
    await prisma.userAccount.deleteMany({ where: { email: { in: [admin, server] } } });
    await unlink(path);
    await rmdir(directory);
  }
}

run().catch((error) => { console.error(error); process.exitCode = 1; }).finally(() => prisma.$disconnect());
