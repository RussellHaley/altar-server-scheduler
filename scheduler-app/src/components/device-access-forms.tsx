"use client";

import { useActionState, useEffect, useState } from "react";
import { createAccess, approveAccess, useAccess, identifyAccess, type AccessResult } from "@/app/access/actions";

const initial: AccessResult = { message: "" };

export function IssueAccess({ intent, label, accountId, profileId, privileged }: { intent: string; label: string; accountId?: string; profileId?: string; privileged?: boolean }) {
  const [result, action, busy] = useActionState(createAccess, initial);
  const [approval, approve, approving] = useActionState(approveAccess, initial);
  return <div><form action={action} className="form"><input type="hidden" name="intent" value={intent} />
    {accountId && <input type="hidden" name="accountId" value={accountId} />}{profileId && <input type="hidden" name="profileId" value={profileId} />}
    {privileged && <label>Your administrator password<input type="password" name="password" autoComplete="current-password" required /></label>}
    {intent === "recover" && <label>Verified email<input name="email" type="email" autoComplete="email" required /></label>}
    <button disabled={busy}>{label}</button></form>
    {result.message && <p role="status">{result.message}</p>}
    {result.qr && <img src={result.qr} width="200" height="200" alt="Scan to set up Scheduler" />}
    {result.code && <p><code>{result.code}</code></p>}
    {result.id && ["pair", "child", "child-email"].includes(intent) && <form className="form" action={approve}>
      <input type="hidden" name="grant" value={result.id} /><label>Number shown on the new device<input name="code" inputMode="numeric" pattern="[0-9]{6}" required /></label>
      <button disabled={approving}>Approve Device</button><p role="status">{approval.message}</p></form>}
  </div>;
}

export function AccessCode() {
  const [token, setToken] = useState("");
  const [result, action, busy] = useActionState(useAccess, initial);
  const [recipient, setRecipient] = useState<string | null>(null);
  useEffect(() => {
    let current = true;
    setRecipient(null);
    if (/^(?:[A-Za-z0-9_-]{27}|[A-Za-z0-9_-]{43})$/.test(token)) void identifyAccess(token).then(name => { if (current) setRecipient(name); }).catch(() => {});
    return () => { current = false; };
  }, [token]);
  useEffect(() => {
    if (location.hash) { setToken(location.hash.slice(1)); history.replaceState(null, "", location.pathname); }
  }, []);
  return <form className="form" action={action}>
    <label>Sign-in code<input value={token} onChange={e => setToken(e.target.value)} name="token" readOnly={Boolean(result.claim)} required autoComplete="off" /></label>
    {recipient && <p>Continue as <strong>{recipient}</strong> on this device.</p>}
    <input type="hidden" name="claim" value={result.claim ?? ""} /><input type="hidden" name="displayCode" value={result.code ?? ""} />
    {result.message && <p role="status">{result.message}</p>}{result.code && <p><strong>{result.code}</strong></p>}
    <button disabled={busy}>Continue on This Device</button>
  </form>;
}
