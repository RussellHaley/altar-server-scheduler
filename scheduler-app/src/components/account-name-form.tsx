"use client";

import { inputPlaceholders } from "@/lib/input-placeholders";

import { useSaveFeedback } from "./save-feedback";

import { inputLimits } from "@/lib/input-limits";

import { useActionState } from "react";
import { saveOwnAccountName } from "@/app/actions";

export function AccountNameForm() {
  const [state, action, pending] = useActionState(saveOwnAccountName, { success: false, message: "" });
  const feedback = useSaveFeedback<HTMLFormElement>(state);
  return <form ref={feedback} action={action} className="account-name-form" id="invitation-sender-name">
    <p>Add your name so invitations show who sent them.</p>
    <label>Your name<input name="displayName" placeholder={inputPlaceholders.fullName} autoComplete="name" required maxLength={inputLimits.accountName} /></label>
    <button type="submit" className="quiet-button" disabled={pending}>{pending ? "Saving…" : "Save name"}</button>
    {state.message && <p role={state.success ? "status" : "alert"}>{state.message}</p>}
  </form>;
}
