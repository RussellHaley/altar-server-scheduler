"use client";
import { useActionState } from "react";
import { mobileConsent } from "@/app/account/settings/notice-actions";
export function UrgentTextForm({ wording, enabled }: { wording: string; enabled: boolean }) {
  const [state, action, busy] = useActionState(mobileConsent, { message: "" });
  return <form className="form" action={action}><h3>Urgent text messages</h3><p>{enabled ? "Enabled" : "Off"}</p>
    <label>Mobile number<input name="number" type="tel" /></label><label><input type="checkbox" name="consent" /> {wording}</label>
    <button name="op" value="request" disabled={busy}>Send Verification Code</button><label>Verification code<input name="code" inputMode="numeric" /></label>
    <button name="op" value="confirm" disabled={busy}>Verify and Enable Texts</button>
    <button name="op" value="stop" disabled={busy}>Turn Off Urgent Texts</button><p role="status">{state.message}</p></form>;
}
