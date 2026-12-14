"use client";

import { PhoneField } from "./phone-field";

import { TextField } from "./text-field";
import { FormFeedback } from "./form-feedback";
import { ButtonSpinner } from "@/components/button-spinner";

import { inputPlaceholders } from "@/lib/input-placeholders";

import { useSaveFeedback } from "./save-feedback";

import { inputLimits } from "@/lib/input-limits";

import { useActionState, useState } from "react";
import { submitControlledForm } from "./controlled-form";
import { saveAccountDetails, saveAccountProfileLink } from "@/app/actions";

export function AccountDetailsForm({ account }: { account: { id: string; name: string; phonePrimary: string; phoneSecondary: string; isAdministrator: boolean } }) {
  const [fields, setFields] = useState(account);
  const [state, action, pending] = useActionState(saveAccountDetails, { success: false, message: "" });
  const update = (key: "name" | "phonePrimary" | "phoneSecondary", value: string) => setFields((current) => ({ ...current, [key]: value }));
  const feedback = useSaveFeedback<HTMLFormElement>(state);
  return <form ref={feedback} method="post" onSubmit={(event) => submitControlledForm(event, action, pending)} className="account-details-form" aria-busy={pending}>
    <input type="hidden" name="accountId" value={account.id} />
    <fieldset disabled={pending} className="account-fields">
      <TextField label="Full Name" fieldClassName="account-field-wide" name="displayName" placeholder={inputPlaceholders.fullName} autoComplete="name" maxLength={inputLimits.accountName} value={fields.name} onChange={(event) => update("name", event.target.value)} required />
      <PhoneField label="Primary Phone" name="phonePrimary" autoComplete="tel" value={fields.phonePrimary} onValueChange={(value) => update("phonePrimary", value)} maxLength={inputLimits.phone} />
      <PhoneField label="Secondary Phone" name="phoneSecondary" value={fields.phoneSecondary} onValueChange={(value) => update("phoneSecondary", value)} maxLength={inputLimits.phone} />
      {fields.isAdministrator !== account.isAdministrator && <TextField label="Your administrator password" type="password" name="password" autoComplete="current-password" required />}
      <TextField select label={"Account Access"} fieldClassName="account-field-wide" details={<><span id="account-access-help" className="field-help">Administrators can manage parish accounts, servers and rotas.</span></>} name="administratorValue" value={fields.isAdministrator ? "true" : "false"} onChange={(event) => setFields((current) => ({ ...current, isAdministrator: event.target.value === "true" }))} aria-describedby="account-access-help"><option value="false">Parish User</option><option value="true">Administrator</option></TextField>
    </fieldset>
    <FormFeedback result={state} />
    <div className="account-form-actions"><button type="submit" disabled={pending} aria-busy={pending}>{pending ? <><ButtonSpinner />Saving…</> : "Save Changes"}</button></div>
  </form>;
}

export function AccountProfileLinkForm({ accountId, profiles, linkedProfileId }: { accountId: string; profiles: { id: string; name: string }[]; linkedProfileId?: string }) {
  const [selected, setSelected] = useState("");
  const [state, action, pending] = useActionState(saveAccountProfileLink, { success: false, message: "" });
  const feedback = useSaveFeedback<HTMLFormElement>(state);
  return <form ref={feedback} method="post" onSubmit={(event) => submitControlledForm(event, action, pending)} className="account-profile-link-form" aria-busy={pending}>
    <input type="hidden" name="accountId" value={linkedProfileId ? "" : accountId} />
    {linkedProfileId ? <input type="hidden" name="profileId" value={linkedProfileId} /> : <TextField select label={"Existing Server Profile"} name="profileId" required value={selected} onChange={(event) => setSelected(event.target.value)} disabled={pending}><option value="">Choose A Profile</option>{profiles.map((profile) => <option key={profile.id} value={profile.id}>{profile.name}</option>)}</TextField>}
    <FormFeedback result={state} />
    <div className="account-form-actions"><button type="submit" className="quiet-button" disabled={pending || (!linkedProfileId && !selected)} aria-busy={pending}>{pending ? <><ButtonSpinner />Saving…</> : linkedProfileId ? "Unlink Profile" : "Link Profile"}</button></div>
  </form>;
}
