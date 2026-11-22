"use client";

import { ButtonSpinner } from "@/components/button-spinner";

import { inputPlaceholders } from "@/lib/input-placeholders";

import { useActionState, useId, useState } from "react";
import { localSignIn } from "@/app/auth-actions";

export function LocalSignInForm({ email = "", invitationToken, returnTo, emails = [], submitLabel = "Sign In Locally" }: { email?: string; invitationToken?: string; returnTo?: string; emails?: string[]; submitLabel?: string }) {
  const id = useId();
  const [value, setValue] = useState(email);
  const [state, action, pending] = useActionState(localSignIn, { message: "" });
  return <form action={action} className="form local-sign-in-form">
    {returnTo && <input type="hidden" name="returnTo" value={returnTo} />}
    {invitationToken && <input type="hidden" name="invitationToken" value={invitationToken} />}
    <label>Email Address<input autoFocus type="email" name="email" placeholder={inputPlaceholders.email} value={value} onChange={(event) => setValue(event.target.value)} readOnly={Boolean(invitationToken)} disabled={pending} autoComplete="email" autoCapitalize="none" spellCheck={false} inputMode="email" aria-invalid={state.message ? true : undefined} aria-describedby={state.message ? `${id}-error` : undefined} list={emails.length ? "local-sign-in-emails" : undefined} required /></label>
    {emails.length > 0 && <datalist id="local-sign-in-emails">{emails.map((address) => <option key={address} value={address} />)}</datalist>}
    {state.message && <p id={`${id}-error`} role="alert" className="form-error">{state.message}</p>}
    <button type="submit" disabled={pending} aria-busy={pending}>{pending ? <><ButtonSpinner />Signing In…</> : invitationToken ? "Continue With This Email" : submitLabel}</button>
  </form>;
}
