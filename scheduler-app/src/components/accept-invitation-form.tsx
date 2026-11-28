"use client";

import { TextField } from "./text-field";
import { FormFeedback } from "./form-feedback";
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
    <TextField label="Primary Phone" hint="Include the area code." name="phonePrimary" placeholder={inputPlaceholders.phone} type="tel" autoComplete="tel" value={phonePrimary} onChange={(event) => setPhonePrimary(event.target.value)} />
    <TextField label="Secondary Phone" hint="Include the area code." name="phoneSecondary" placeholder={inputPlaceholders.phone} type="tel" value={phoneSecondary} onChange={(event) => setPhoneSecondary(event.target.value)} />
    <FormFeedback result={state} />
    <button type="submit" disabled={pending} aria-busy={pending}>{pending ? <><ButtonSpinner />Connecting…</> : "Accept Invitation"}</button>
  </form>;
}
