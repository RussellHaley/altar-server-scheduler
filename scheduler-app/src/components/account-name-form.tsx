"use client";

import { TextField } from "./text-field";
import { FormFeedback } from "./form-feedback";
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
    <TextField label="Your name" name="displayName" placeholder={inputPlaceholders.fullName} autoComplete="name" required maxLength={inputLimits.accountName} />
    <button type="submit" className="quiet-button" disabled={pending}>{pending ? "Saving…" : "Save name"}</button>
    <FormFeedback result={state} />
  </form>;
}
