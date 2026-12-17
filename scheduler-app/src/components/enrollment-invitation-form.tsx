"use client";

import { CopyLink } from "./copy-link";
import { TextField } from "./text-field";
import { FormFeedback } from "./form-feedback";
import { ButtonSpinner } from "@/components/button-spinner";

import { inputPlaceholders } from "@/lib/input-placeholders";

import { inputLimits } from "@/lib/input-limits";

import { useActionState, useEffect, useState } from "react";
import { createEnrollmentInvitation } from "@/app/actions";

export function EnrollmentInvitationForm({ profiles, today, onPendingChange, onCancel, onComplete }: { profiles: { id: string; name: string }[]; today: string; onPendingChange?: (pending: boolean) => void; onCancel?: () => void; onComplete: () => void }) {
  const [displayName, setDisplayName] = useState("");
  const [fields, setFields] = useState<{ email: string; profileId: string; firstName?: string; lastName?: string; dateOfBirth: string }>({ email: "", profileId: "", dateOfBirth: "" });
  const [firstName = "", ...familyNames] = displayName.trim().split(/\s+/u);
  const lastName = familyNames.join(" ");
  function update(field: keyof typeof fields, value: string) { setFields((current) => ({ ...current, [field]: value })); }
  const [mode, setMode] = useState("account-only");
  const [state, action, pending] = useActionState(createEnrollmentInvitation, { success: false, message: "" });
  useEffect(() => { onPendingChange?.(pending); return () => onPendingChange?.(false); }, [pending, onPendingChange]);
  if (state.qr && state.url) return <div className="form">
    <p role="status">{state.message}</p>
    <img src={state.qr} width={240} height={240} alt="QR code for first sign-in" />
    <CopyLink path={state.url} label="Enrollment link" />
    <button type="button" className="quiet-button" onClick={onComplete}>Done</button>
  </div>;
  return <form action={action} className="form">
    <fieldset disabled={pending} className="form-fields form-fields-two"><TextField label="Adult’s Name" name="displayName" value={displayName} onChange={event => setDisplayName(event.target.value)} fieldClassName="field-full" maxLength={inputLimits.accountName} autoComplete="off" required />
    <TextField label="Phone (Optional)" name="phone" type="tel" maxLength={inputLimits.phone} />
    <TextField label="Email Address" fieldClassName="field-full" hint="Use the adult’s own email address." autoFocus value={fields.email} onChange={(event) => update("email", event.target.value)} name="email" placeholder={inputPlaceholders.email} type="email" required />
      <TextField select label="Serving Profile" fieldClassName="field-full" name="profileMode" value={mode} onChange={(event) => setMode(event.target.value)}><option value="account-only">None</option><option value="existing">Link Existing</option><option value="new">Create</option></TextField>
      {mode === "existing" && <TextField select label="Existing Serving Profile" fieldClassName="field-full" value={fields.profileId} onChange={(event) => update("profileId", event.target.value)} name="profileId" required><option value="">Choose Their Profile</option>{profiles.map((profile) => <option key={profile.id} value={profile.id}>{profile.name}</option>)}</TextField>}
      {mode === "new" && <><TextField label="First Name" value={fields.firstName ?? firstName} onChange={(event) => update("firstName", event.target.value)} name="firstName" placeholder={inputPlaceholders.firstName} required maxLength={inputLimits.profileName} autoComplete="given-name" /><TextField label="Last Name" value={fields.lastName ?? lastName} onChange={(event) => update("lastName", event.target.value)} name="lastName" placeholder={inputPlaceholders.lastName} required maxLength={inputLimits.profileName} autoComplete="family-name" /><TextField label={"Date Of Birth"} fieldClassName="field-full" value={fields.dateOfBirth} onChange={(event) => update("dateOfBirth", event.target.value)} name="dateOfBirth" type="date" max={today} required /></>}
      {mode !== "account-only" && <p className="field-help field-full">Their server profile will be linked automatically when they accept. Qualifications are added separately.</p>}
    </fieldset>
    <FormFeedback result={state} />
    <div className="dialog-actions">{onCancel && <button type="button" className="quiet-button" disabled={pending} onClick={onCancel}>Cancel</button>}<button type="submit" disabled={pending} aria-busy={pending}>{pending ? <><ButtonSpinner />Creating…</> : "Create Enrollment Link"}</button></div>
  </form>;
}
