import { createRemoteJWKSet, jwtVerify } from "jose";
import { prisma } from "../prisma";
import { trialSignInEnabled } from "../sign-in-configuration";
import { validTrialCredentials } from "../trial-credentials";

const scopes = ["scheduler:read", "scheduler:write"];
const loopbackHosts = ["localhost", "127.0.0.1", "[::1]"];

export function mcpConfiguration() {
  const { SCHEDULER_MCP_ORIGIN: origin, SCHEDULER_MCP_ISSUER: issuer, SCHEDULER_MCP_JWKS_URL: jwks,
    SCHEDULER_MCP_SUBJECTS: subjects } = process.env;
  const mode = process.env.SCHEDULER_MCP_AUTH || "oauth";
  if (!origin) return null;
  const site = new URL(origin);
  const siteOrigin = site.origin;
  const base = { origin: siteOrigin, environment: siteOrigin };
  if (mode === "trial-file") {
    if (!trialSignInEnabled()) return null;
    if (site.protocol !== "https:" && !(site.protocol === "http:" && loopbackHosts.includes(site.hostname))) {
      throw new Error("MCP trial-file authentication requires HTTPS or a loopback origin.");
    }
    return { ...base, mode: "trial-file" as const };
  }
  if (mode !== "oauth" || !issuer || !jwks || !subjects) return null;
  for (const value of [origin, issuer, jwks]) {
    const url = new URL(value);
    if (url.protocol !== "https:" && !(process.env.APP_ENV === "local" && url.protocol === "http:" &&
        loopbackHosts.includes(url.hostname))) throw new Error("MCP configuration requires HTTPS.");
  }
  return { ...base, mode: "oauth" as const, issuer, jwks, subjects, resource: siteOrigin + "/mcp",
    metadata: siteOrigin + "/.well-known/oauth-protected-resource/mcp" };
}

type Configuration = NonNullable<ReturnType<typeof mcpConfiguration>>;

async function authenticateTrial(request: Request, config: Extract<Configuration, { mode: "trial-file" }>) {
  if (new URL(request.url).protocol !== new URL(config.origin).protocol) return null;
  const value = /^Basic ([a-z0-9+/]{1,512}={0,2})$/i.exec(request.headers.get("authorization") ?? "")?.[1];
  if (!value) return null;
  const decoded = Buffer.from(value, "base64").toString("utf8");
  const separator = decoded.indexOf(":");
  if (separator < 1) return null;
  const email = decoded.slice(0, separator).trim().toLowerCase();
  if (!await validTrialCredentials(email, decoded.slice(separator + 1))) return null;
  const account = await prisma.userAccount.findUnique({ where: { email, disabledAt: null }, select: { id: true, isAdministrator: true } });
  if (!account?.isAdministrator) return null;
  return { actorId: account.id, environment: config.environment, canWrite: true };
}

let cachedKeys: ReturnType<typeof createRemoteJWKSet> | undefined;
let cachedUrl: string | undefined;
export async function authenticateMcp(request: Request, config: Configuration) {
  if (config.mode === "trial-file") return authenticateTrial(request, config);
  const token = /^Bearer ([^\s]+)$/i.exec(request.headers.get("authorization") ?? "")?.[1];
  if (!token || token.length > 16000) return null;
  if (!cachedKeys || cachedUrl !== config.jwks) {
    cachedUrl = config.jwks;
    cachedKeys = createRemoteJWKSet(new URL(config.jwks));
  }
  try {
    const { payload } = await jwtVerify(token, cachedKeys, {
      issuer: config.issuer, audience: config.resource,
      requiredClaims: ["sub", "exp"], algorithms: ["RS256", "PS256", "ES256", "EdDSA"],
    });
    const allowlist: unknown = JSON.parse(config.subjects);
    if (!payload.sub || !allowlist || typeof allowlist !== "object" || !Object.hasOwn(allowlist, payload.sub)) return null;
    const actorId = (allowlist as Record<string, unknown>)[payload.sub];
    if (typeof actorId !== "string") return null;
    const account = await prisma.userAccount.findUnique({ where: { id: actorId, disabledAt: null }, select: { id: true, isAdministrator: true } });
    const granted = typeof payload.scope === "string" ? payload.scope.split(/\s+/) : [];
    if (!account?.isAdministrator || !granted.includes(scopes[0])) return null;
    return { actorId: account.id, environment: config.environment, canWrite: granted.includes(scopes[1]) };
  } catch {
    return null;
  }
}

export function protectedResourceMetadata(config: Extract<Configuration, { mode: "oauth" }>) {
  return { resource: config.resource, authorization_servers: [config.issuer], scopes_supported: scopes,
    bearer_methods_supported: ["header"] };
}
