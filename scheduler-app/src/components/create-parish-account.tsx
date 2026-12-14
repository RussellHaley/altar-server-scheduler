"use client";
import { useActionState, useId, useRef } from "react";
import { createParishAccount } from "@/app/access/admin-actions";
import { DialogCloseButton } from "./dialog-close-button";
import { busyDialogProps } from "./dialog-behavior";
export function CreateParishAccount({ profiles }: { profiles: { id: string; firstName: string; lastName: string }[] }) {
  const [result, action, busy] = useActionState(createParishAccount, { message: "" });
  const dialog = useRef<HTMLDialogElement>(null);
  const id = useId();
  return <><button onClick={() => dialog.current?.showModal()} aria-haspopup="dialog">Create Sign-In Account</button>
    <dialog ref={dialog} className="app-dialog" aria-labelledby={id} {...busyDialogProps(busy)}>
      <div className="dialog-heading"><h2 id={id}>Create sign-in account</h2><DialogCloseButton disabled={busy} onClick={() => dialog.current?.close()} label="Close account setup" /></div>
      <form action={action} className="form"><fieldset className="form-fields-two" disabled={busy}>
        <label>Name<input name="name" required maxLength={120} /></label><label>Email<input name="email" type="email" required /></label>
        <label>Phone (optional)<input name="phone" type="tel" /></label><label>Serving profile<select name="profile"><option value="">No linked profile</option>
          {profiles.map(p => <option key={p.id} value={p.id}>{p.firstName} {p.lastName}</option>)}</select></label></fieldset>
        <p role="status">{result.message}</p><div className="dialog-actions"><button type="button" className="quiet-button" disabled={busy} onClick={() => dialog.current?.close()}>Cancel</button><button disabled={busy}>Create Account</button></div></form>
    </dialog></>;
}
