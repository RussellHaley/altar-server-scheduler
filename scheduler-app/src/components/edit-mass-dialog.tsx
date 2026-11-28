"use client";

import { useCallback, useId, useRef, useState, type ComponentProps } from "react";
import { busyDialogProps } from "./dialog-behavior";
import { DialogCloseButton } from "./dialog-close-button";
import { NavigationIcon } from "./navigation-icon";
import { ServiceForm } from "./service-form";

type Props = Omit<ComponentProps<typeof ServiceForm>, "onSaved" | "onPendingChange" | "onCancel">;
export function EditMassDialog(props: Props) {
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [version, setVersion] = useState(0);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const close = useCallback(() => { dialog.current?.close(); trigger.current?.focus(); }, []);
  const saved = useCallback(() => { setNotice("Mass updated."); close(); }, [close]);
  return <div className="mass-edit-control">
    <button ref={trigger} type="button" className="quiet-button edit-mass-trigger" aria-haspopup="dialog" aria-controls={`${id}-dialog`} data-tooltip="Edit this Mass’s name, date, time or form" onClick={() => {
      setVersion((value) => value + 1); setNotice(""); dialog.current?.showModal();
      requestAnimationFrame(() => dialog.current?.querySelector<HTMLInputElement>('input[name="name"]')?.focus());
    }}><NavigationIcon name="edit" />Edit Mass</button>
    <p role="status" className="mass-edit-notice">{notice}</p>
    <dialog ref={dialog} id={`${id}-dialog`} className="app-dialog edit-mass-dialog" aria-labelledby={`${id}-title`} {...busyDialogProps(saving)}>
      <div className="dialog-heading"><h2 id={`${id}-title`}>Edit Mass</h2><DialogCloseButton label="Close Edit Mass" disabled={saving} onClick={close} /></div>
      <ServiceForm key={version} {...props} onSaved={saved} onPendingChange={setSaving} onCancel={close} />
    </dialog>
  </div>;
}
