"use client";

import { useCallback, useId, useRef, useState, type ComponentProps } from "react";
import { busyDialogProps } from "./dialog-behavior";
import { DialogCloseButton } from "./dialog-close-button";
import { NavigationIcon } from "./navigation-icon";
import { useMassPageEditor } from "./mass-page-editor";
import { ServiceForm } from "./service-form";

type Props = Omit<ComponentProps<typeof ServiceForm>, "onSaved" | "onPendingChange" | "onCancel" | "onStage">;
export function EditMassDialog(props: Props) {
  const editor = useMassPageEditor();
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [version, setVersion] = useState(0);
  const close = useCallback(() => { dialog.current?.close(); trigger.current?.focus(); }, []);
  if (!editor.editable) return null;
  return <div className="mass-edit-control">
    <button ref={trigger} type="button" disabled={editor.pending} className="quiet-button edit-mass-trigger" aria-haspopup="dialog" aria-controls={`${id}-dialog`} data-tooltip="Edit this Mass’s name, date, time or form" onClick={() => {
      setVersion((value) => value + 1); dialog.current?.showModal();
      requestAnimationFrame(() => dialog.current?.querySelector<HTMLInputElement>('input[name="name"]')?.focus());
    }}><NavigationIcon name="edit" />Edit Mass</button>
    <dialog ref={dialog} id={`${id}-dialog`} className="app-dialog edit-mass-dialog" aria-labelledby={`${id}-title`} {...busyDialogProps(editor.pending)}>
      <div className="dialog-heading"><h2 id={`${id}-title`}>Edit Mass</h2><DialogCloseButton label="Close Edit Mass" disabled={editor.pending} onClick={close} /></div>
      <ServiceForm key={version} {...props} initial={{ ...props.initial, ...editor.details }} onStage={(details) => { editor.stageDetails(details); close(); }} onCancel={close} />
    </dialog>
  </div>;
}
