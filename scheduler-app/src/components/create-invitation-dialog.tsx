"use client";

import { AccordionSummary } from "@/components/accordion-summary";


import { busyDialogProps } from "./dialog-behavior";

import { useRouter } from "next/navigation";
import { useId, useRef, useState } from "react";
import { DialogCloseButton } from "./dialog-close-button";
import { NavigationIcon } from "./navigation-icon";
import { EnrollmentInvitationForm } from "./enrollment-invitation-form";
import { AccountNameForm } from "./account-name-form";

export function CreateInvitationDialog({ profiles, today, needsName }: {
  profiles: { id: string; name: string }[]; today: string; needsName: boolean;
}) {
  const id = useId();
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const [version, setVersion] = useState(0);
  const [saving, setSaving] = useState(false);
  return <>
    <button type="button" className="add-invitation-trigger" aria-haspopup="dialog" aria-controls={`${id}-dialog`} data-tooltip="Invite an adult to sign in and optionally connect their server profile" onClick={() => { setVersion((value) => value + 1); dialog.current?.showModal(); requestAnimationFrame(() => dialog.current?.querySelector<HTMLInputElement>('input[name="email"]')?.focus()); }}><NavigationIcon name="plus" />Create Account</button>
    <dialog ref={dialog} id={`${id}-dialog`} className="app-dialog invitation-create-dialog" aria-labelledby={`${id}-title`} aria-describedby={`${id}-description`} {...busyDialogProps(saving)}>
      <div className="dialog-heading"><h2 id={`${id}-title`}>Create Account</h2><DialogCloseButton label="Close Create Account" disabled={saving} onClick={() => dialog.current?.close()} /></div>
      <p id={`${id}-description`}>Create one invitation to share as a link or QR code. It expires after 15 minutes.</p>
      {needsName && <details className="invitation-sender-details"><AccordionSummary>Set Your Invitation Sender Name</AccordionSummary><AccountNameForm /></details>}
      <EnrollmentInvitationForm key={version} profiles={profiles} today={today} onPendingChange={setSaving} onCancel={() => dialog.current?.close()} onComplete={() => {
        dialog.current?.close();
        router.push("/admin/accounts?view=invitations");
      }} />
    </dialog>
  </>;
}
