"use client";

import { TextField } from "./text-field";
import { FormFeedback } from "./form-feedback";
import { ButtonSpinner } from "@/components/button-spinner";

import { inputPlaceholders } from "@/lib/input-placeholders";

import { inputLimits } from "@/lib/input-limits";

import { useActionState, useEffect, useState } from "react";
import { createEnrollmentInvitation } from "@/app/actions";

export function EnrollmentInvitationForm({ profiles, today, onPendingChange, onCancel }: { profiles: { id: string; name: string }[]; today: string; onPendingChange?: (pending: boolean) => void; onCancel?: () => void }) {
  const [fields, setFields] = useState({ email: "", profileId: "", firstName: "", lastName: "", dateOfBirth: "" });
  function update(field: keyof typeof fields, value: string) { setFields((current) => ({ ...current, [field]: value })); }
  const [mode, setMode] = useState("account-only");
  const [state, action, pending] = useActionState(createEnrollmentInvitation, { success: false, message: "" });
  useEffect(() => { onPendingChange?.(pending); return () => onPendingChange?.(false); }, [pending, onPendingChange]);
  return <form action={action} className="form">
    <fieldset disabled={pending} className="form-fields form-fields-two"><TextField label="Email Address" fieldClassName="field-full" hint="Use the adult’s own email address." autoFocus value={fields.email} onChange={(event) => update("email", event.target.value)} name="email" placeholder={inputPlaceholders.email} type="email" required />
      <TextField select label={"Will This Adult Serve?"} fieldClassName="field-full" name="profileMode" value={mode} onChange={(event) => setMode(event.target.value)}><option value="account-only">No — Account Only</option><option value="existing">Yes — Existing Server</option><option value="new">Yes — New Server</option></TextField>
      {mode === "existing" && <TextField select label={"Server Profile"} fieldClassName="field-full" value={fields.profileId} onChange={(event) => update("profileId", event.target.value)} name="profileId" required><option value="">Choose Their Profile</option>{profiles.map((profile) => <option key={profile.id} value={profile.id}>{profile.name}</option>)}</TextField>}
      {mode === "new" && <><TextField label="First Name" value={fields.firstName} onChange={(event) => update("firstName", event.target.value)} name="firstName" placeholder={inputPlaceholders.firstName} required maxLength={inputLimits.profileName} autoComplete="given-name" /><TextField label="Last Name" value={fields.lastName} onChange={(event) => update("lastName", event.target.value)} name="lastName" placeholder={inputPlaceholders.lastName} required maxLength={inputLimits.profileName} autoComplete="family-name" /><TextField label={"Date Of Birth"} fieldClassName="field-full" value={fields.dateOfBirth} onChange={(event) => update("dateOfBirth", event.target.value)} name="dateOfBirth" type="date" max={today} required /></>}
      {mode !== "account-only" && <p className="field-help field-full">Their server profile will be linked automatically when they accept. Qualifications are added separately.</p>}
    </fieldset>
    <FormFeedback result={state} />
    <div className="dialog-actions">{onCancel && <button type="button" className="quiet-button" disabled={pending} onClick={onCancel}>Cancel</button>}<button type="submit" disabled={pending} aria-busy={pending}>{pending ? <><ButtonSpinner />Creating…</> : "Create Enrollment Link"}</button></div>
  </form>;
}
