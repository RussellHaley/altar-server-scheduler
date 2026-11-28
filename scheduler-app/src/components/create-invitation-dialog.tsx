"use client";

import { invitationValidityDays } from "@/lib/enrollment-policy";

import { AccordionSummary } from "@/components/accordion-summary";


import { busyDialogProps } from "./dialog-behavior";

import { useEffect, useId, useRef, useState } from "react";
import { DialogCloseButton } from "./dialog-close-button";
import { NavigationIcon } from "./navigation-icon";
import { EnrollmentInvitationForm } from "./enrollment-invitation-form";
import { AccountNameForm } from "./account-name-form";

export function CreateInvitationDialog({ profiles, today, needsName, completionKey }: {
  profiles: { id: string; name: string }[]; today: string; needsName: boolean; completionKey?: string;
}) {
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const [version, setVersion] = useState(0);
  const [saving, setSaving] = useState(false);
  useEffect(() => { if (completionKey) { dialog.current?.close(); document.getElementById("created-invitation-title")?.focus(); } }, [completionKey]);
  return <>
    <button type="button" className="add-invitation-trigger" aria-haspopup="dialog" aria-controls={`${id}-dialog`} data-tooltip="Invite an adult to sign in and optionally connect their server profile" onClick={() => { setVersion((value) => value + 1); dialog.current?.showModal(); requestAnimationFrame(() => dialog.current?.querySelector<HTMLInputElement>('input[name="email"]')?.focus()); }}><NavigationIcon name="plus" />Invite Adult</button>
    <dialog ref={dialog} id={`${id}-dialog`} className="app-dialog invitation-create-dialog" aria-labelledby={`${id}-title`} aria-describedby={`${id}-description`} {...busyDialogProps(saving)}>
      <div className="dialog-heading"><h2 id={`${id}-title`}>Invite An Adult</h2><DialogCloseButton label="Close Invite Adult" disabled={saving} onClick={() => dialog.current?.close()} /></div>
      <p id={`${id}-description`}>Create a link for their email address. It expires after {invitationValidityDays} days.</p>
      {needsName && <details className="invitation-sender-details"><AccordionSummary>Set Your Invitation Sender Name</AccordionSummary><AccountNameForm /></details>}
      <EnrollmentInvitationForm key={version} profiles={profiles} today={today} onPendingChange={setSaving} onCancel={() => dialog.current?.close()} />
    </dialog>
  </>;
}
