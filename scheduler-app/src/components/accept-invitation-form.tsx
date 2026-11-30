"use client";

import { PhoneField } from "./phone-field";

import { FormFeedback } from "./form-feedback";
import { ButtonSpinner } from "@/components/button-spinner";

import { useActionState, useState } from "react";
import { acceptEnrollmentInvitation } from "@/app/actions";

export function AcceptInvitationForm({ token }: { token: string }) {
  const [state, action, pending] = useActionState(acceptEnrollmentInvitation, { success: false, message: "" });
  const [phonePrimary, setPhonePrimary] = useState("");
  const [phoneSecondary, setPhoneSecondary] = useState("");
  return <form action={action} className="form">
    <input type="hidden" name="token" value={token} />
    <PhoneField label="Primary Phone" name="phonePrimary" autoComplete="tel" value={phonePrimary} onValueChange={setPhonePrimary} />
    <PhoneField label="Secondary Phone" name="phoneSecondary" value={phoneSecondary} onValueChange={setPhoneSecondary} />
    <FormFeedback result={state} />
    <button type="submit" disabled={pending} aria-busy={pending}>{pending ? <><ButtonSpinner />Connecting…</> : "Accept Invitation"}</button>
  </form>;
}
