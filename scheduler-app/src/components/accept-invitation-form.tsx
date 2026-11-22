"use client";

import { ButtonSpinner } from "@/components/button-spinner";

import { inputPlaceholders } from "@/lib/input-placeholders";

import { useActionState, useState } from "react";
import { acceptEnrollmentInvitation } from "@/app/actions";

export function AcceptInvitationForm({ token }: { token: string }) {
  const [state, action, pending] = useActionState(acceptEnrollmentInvitation, { success: false, message: "" });
  const [phonePrimary, setPhonePrimary] = useState("");
  const [phoneSecondary, setPhoneSecondary] = useState("");
  return <form action={action} className="form">
    <input type="hidden" name="token" value={token} />
    <label>Primary Phone<input name="phonePrimary" placeholder={inputPlaceholders.phone} type="tel" autoComplete="tel" value={phonePrimary} onChange={(event) => setPhonePrimary(event.target.value)} /></label>
    <label>Secondary Phone<input name="phoneSecondary" placeholder={inputPlaceholders.phone} type="tel" value={phoneSecondary} onChange={(event) => setPhoneSecondary(event.target.value)} /></label>
    {state.message && <p className="form-error" role="alert">{state.message}</p>}
    <button type="submit" disabled={pending} aria-busy={pending}>{pending ? <><ButtonSpinner />Connecting…</> : "Accept Invitation"}</button>
  </form>;
}
