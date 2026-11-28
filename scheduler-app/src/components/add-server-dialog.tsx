"use client";

import { TextField } from "./text-field";
import { FormFeedback } from "./form-feedback";
import { ButtonSpinner } from "@/components/button-spinner";

import { inputPlaceholders } from "@/lib/input-placeholders";

import { inputLimits } from "@/lib/input-limits";

import { submitControlledForm } from "./controlled-form";
import { BirthDateField } from "./birth-date-field";
import { busyDialogProps } from "./dialog-behavior";

import { useActionState, useCallback, useEffect, useId, useRef, useState } from "react";
import { createProfile } from "@/app/actions";
import { DialogCloseButton } from "./dialog-close-button";
import { InfoPopover } from "./info-popover";
import { NavigationIcon } from "./navigation-icon";

type AccountChoice = { id: string; name: string; email: string; linked: boolean };
function ServerProfileForm({ accounts, today, onSaved, onPendingChange, onCancel, initialAccountId }: { accounts: AccountChoice[]; today: string; onSaved: (id: string) => void; onPendingChange: (value: boolean) => void; onCancel: () => void; initialAccountId?: string }) {
  const id = useId();
  const [kind, setKind] = useState<"ADULT" | "MINOR">(initialAccountId ? "ADULT" : "MINOR");
  const form = useRef<HTMLFormElement>(null);
  const [fields, setFields] = useState({ firstName: "", lastName: "", accountId: initialAccountId ?? "", managerId: "" });
  const [state, action, pending] = useActionState(createProfile, { success: false, message: "" });
  function updateField(field: keyof typeof fields, value: string) { setFields((current) => ({ ...current, [field]: value })); }
  useEffect(() => { onPendingChange(pending); return () => onPendingChange(false); }, [pending, onPendingChange]);
  useEffect(() => { if (state.success && state.profileId) onSaved(state.profileId); }, [state, onSaved]);
  useEffect(() => {
    if (!state.success && state.fieldErrors) {
      const field = Object.keys(state.fieldErrors)[0];
      const control = field === "dateOfBirth" ? form.current?.querySelector<HTMLInputElement>("[data-date-of-birth] input:not([type=hidden])") : form.current?.elements.namedItem(field);
      (control as HTMLElement | null)?.focus();
    }
  }, [state]);
  const available = accounts.filter((account) => !account.linked);
  return <form ref={form} method="post" onSubmit={(event) => submitControlledForm(event, action, pending)} className="server-profile-form" autoComplete="off">
    <fieldset disabled={pending}><legend>Server Details</legend><div className="server-dialog-fields">
      <TextField label="First Name" autoFocus name="firstName" placeholder={inputPlaceholders.firstName} value={fields.firstName} onChange={(event) => updateField("firstName", event.target.value)} required maxLength={inputLimits.profileName} aria-invalid={Boolean(state.fieldErrors?.firstName)} aria-describedby={state.fieldErrors?.firstName ? `${id}-first` : undefined}>{state.fieldErrors?.firstName && <span id={`${id}-first`} className="form-error">{state.fieldErrors.firstName}</span>}</TextField>
      <TextField label="Last Name" name="lastName" placeholder={inputPlaceholders.lastName} value={fields.lastName} onChange={(event) => updateField("lastName", event.target.value)} required maxLength={inputLimits.profileName} aria-invalid={Boolean(state.fieldErrors?.lastName)} aria-describedby={state.fieldErrors?.lastName ? `${id}-last` : undefined}>{state.fieldErrors?.lastName && <span id={`${id}-last`} className="form-error">{state.fieldErrors.lastName}</span>}</TextField>
    </div><div className="server-birth-profile-row">
      <BirthDateField max={today} error={state.fieldErrors?.dateOfBirth} />
      <div className="form-field server-profile-type-field"><label htmlFor={`${id}-kind`}>Profile Type</label><select id={`${id}-kind`} name="kind" value={kind} onChange={(event) => setKind(event.target.value as typeof kind)}><option value="MINOR">Child</option><option value="ADULT">Adult</option></select></div>
    </div></fieldset>
    <div className="server-account-section"><fieldset disabled={pending}><legend>Account Access</legend>
      {kind === "ADULT" ? <div className="form-field"><div className="field-label-with-help"><label htmlFor={`${id}-account`}>Adult Account <span className="server-field-optional">(optional)</span></label><InfoPopover title="Linking An Adult Account" label="Why link an adult account?"><p>The server profile records training, availability and Mass assignments. The account lets the person sign in.</p><p>Linking them lets the adult see their own schedule and update availability. Choose their existing account, or invite them to create one.</p><p>Linking an account does not grant administrator access. Children use a managing adult’s account instead.</p></InfoPopover></div>
        <select id={`${id}-account`} name="accountId" value={fields.accountId} onChange={(event) => updateField("accountId", event.target.value)} aria-describedby={`${id}-account-help`} aria-invalid={Boolean(state.fieldErrors?.accountId)}><option value="">Link Later</option>{available.map((account) => <option key={account.id} value={account.id}>{account.name} ({account.email})</option>)}</select>
        <span className="field-help" id={`${id}-account-help`}>{fields.accountId ? "This adult can view their serving schedule and manage availability." : "Choose an existing account, or link one later."}</span>{state.fieldErrors?.accountId && <span className="form-error">{state.fieldErrors.accountId}</span>}
      </div> : <div className="form-field"><label htmlFor={`${id}-manager`}>Parent Or Guardian Account</label><select id={`${id}-manager`} name="managerId" value={fields.managerId} onChange={(event) => updateField("managerId", event.target.value)} required aria-invalid={Boolean(state.fieldErrors?.managerId)} aria-describedby={`${id}-manager-help`}><option value="">Choose An Adult</option>{accounts.map((account) => <option key={account.id} value={account.id}>{account.name} ({account.email})</option>)}</select><span className="field-help" id={`${id}-manager-help`}>This adult manages the child’s availability and assignments.</span>{state.fieldErrors?.managerId && <span className="form-error">{state.fieldErrors.managerId}</span>}</div>}
    </fieldset></div>
    <FormFeedback result={state} errorOnly />
    <div className="dialog-actions"><button type="button" className="quiet-button" disabled={pending} onClick={onCancel}>Cancel</button><button type="submit" disabled={pending} aria-busy={pending}>{pending ? <><ButtonSpinner />Saving…</> : <><NavigationIcon name="plus" />Add Server</>}</button></div>
  </form>;
}

export function AddServerDialog({ accounts, today, initialAccountId }: { accounts: AccountChoice[]; today: string; initialAccountId?: string }) {
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const [version, setVersion] = useState(0);
  const [saving, setSaving] = useState(false);
  const [savedId, setSavedId] = useState<string | null>(null);
  const saved = useCallback((profileId: string) => { setSavedId(profileId); dialog.current?.close(); }, []);
  return <div className="add-server-control">
    <button type="button" className="add-server-trigger" aria-haspopup="dialog" aria-controls={`${id}-dialog`} data-tooltip="Create a server profile and choose the appropriate account access." onClick={() => { setVersion((value) => value + 1); setSavedId(null); dialog.current?.showModal(); }}><NavigationIcon name="plus" />Server</button>
    {savedId && <p role="status" className="field-help">Server added. <a href={`/admin/servers/${savedId}#qualifications`}>Review Qualifications</a></p>}
    <dialog ref={dialog} id={`${id}-dialog`} className="app-dialog add-server-dialog" aria-labelledby={`${id}-title`} {...busyDialogProps(saving)}>
      <div className="dialog-heading"><h2 id={`${id}-title`}>Add Server</h2><DialogCloseButton label="Close Add Server" disabled={saving} onClick={() => dialog.current?.close()} /></div>
      <ServerProfileForm key={version} accounts={accounts} today={today} initialAccountId={initialAccountId} onSaved={saved} onPendingChange={setSaving} onCancel={() => dialog.current?.close()} />
    </dialog>
  </div>;
}
