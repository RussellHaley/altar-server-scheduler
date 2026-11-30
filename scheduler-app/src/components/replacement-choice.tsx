"use client";

import { TextField } from "./text-field";

import { Checkbox } from "./checkbox";

export function ReplacementChoice({ replacements, replacementId, agreed, pending, onReplacementChange, onAgreedChange, emptyNotice, noReplacementsNotice }: {
  replacements: { id: string; name: string }[]; replacementId: string; agreed: boolean; pending: boolean;
  onReplacementChange: (value: string) => void; onAgreedChange: (value: boolean) => void; emptyNotice: string; noReplacementsNotice?: string;
}) {
  return <>
    <TextField select label={"Replacement (Optional)"} name="replacementProfileId" value={replacementId} disabled={pending} onChange={(event) => { onReplacementChange(event.target.value); onAgreedChange(false); }}>
      <option value="">No replacement arranged</option>{replacements.map((profile) => <option key={profile.id} value={profile.id}>{profile.name}</option>)}
    </TextField>
    {replacementId ? <label className="replacement-agreement"><Checkbox name="replacementAgreed" value="true" checked={agreed} required disabled={pending} onChange={(event) => onAgreedChange(event.target.checked)} />This person has agreed to be the replacement.</label> : <p className="field-help">{!replacements.length && noReplacementsNotice ? noReplacementsNotice : emptyNotice}</p>}
    {!replacements.length && !noReplacementsNotice && <p className="field-help">No qualified, available replacements are currently listed.</p>}
  </>;
}
