"use client";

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
    <fieldset disabled={pending} className="form-fields form-fields-two"><label className="field-full">Email Address<input autoFocus value={fields.email} onChange={(event) => update("email", event.target.value)} name="email" placeholder={inputPlaceholders.email} type="email" required /></label>
      <label className="field-full">Will This Adult Serve?<select name="profileMode" value={mode} onChange={(event) => setMode(event.target.value)}><option value="account-only">No — Account Only</option><option value="existing">Yes — Existing Server</option><option value="new">Yes — New Server</option></select></label>
      {mode === "existing" && <label className="field-full">Server Profile<select value={fields.profileId} onChange={(event) => update("profileId", event.target.value)} name="profileId" required><option value="">Choose Their Profile</option>{profiles.map((profile) => <option key={profile.id} value={profile.id}>{profile.name}</option>)}</select></label>}
      {mode === "new" && <><label>First Name<input value={fields.firstName} onChange={(event) => update("firstName", event.target.value)} name="firstName" placeholder={inputPlaceholders.firstName} required maxLength={inputLimits.profileName} autoComplete="given-name" /></label><label>Last Name<input value={fields.lastName} onChange={(event) => update("lastName", event.target.value)} name="lastName" placeholder={inputPlaceholders.lastName} required maxLength={inputLimits.profileName} autoComplete="family-name" /></label><label className="field-full">Date Of Birth<input value={fields.dateOfBirth} onChange={(event) => update("dateOfBirth", event.target.value)} name="dateOfBirth" type="date" max={today} required /></label></>}
      {mode !== "account-only" && <p className="field-help field-full">Their server profile will be linked automatically when they accept. Qualifications are added separately.</p>}
    </fieldset>
    {state.message && <p role="alert" className="form-error">{state.message}</p>}
    <div className="dialog-actions">{onCancel && <button type="button" className="quiet-button" disabled={pending} onClick={onCancel}>Cancel</button>}<button type="submit" disabled={pending} aria-busy={pending}>{pending ? <><ButtonSpinner />Creating…</> : "Create Enrollment Link"}</button></div>
  </form>;
}
