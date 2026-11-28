"use client";

import { ButtonSpinner } from "@/components/button-spinner";

import { useActionState, useCallback, useEffect, useId, useRef, useState } from "react";
import { publishRota, unpublishRota } from "@/app/actions";
import { canEditRota, rotaStateInfo, rotaPublicationTooltip } from "@/lib/rota-state";
import { busyDialogProps, afterDialogExit } from "./dialog-behavior";
import { DialogCloseButton } from "./dialog-close-button";
import { RotaPublicationDetails, type PublicationOperation } from "./rota-publication-details";

const publicationLabels = { published: "Published", unpublished: "Unpublished" } as const;

export function RotaPublicationControl({ rotaId, rotaName, massCount, unfilled, publishedAt, state }: {
  rotaId: string; rotaName: string; massCount: number; unfilled: number; publishedAt: string; state: string;
}) {
  const id = useId(), dialog = useRef<HTMLDialogElement>(null), trigger = useRef<HTMLButtonElement>(null);
  const [operation, setOperation] = useState<PublicationOperation | null>(null), [busy, setBusy] = useState(false), [notice, setNotice] = useState("");
  const published = state === "PUBLISHED", info = rotaStateInfo(state);
  const visibility = published ? "Visible to parish" : `${info.label} · Admins only`;
  const help = rotaPublicationTooltip(state);
  const tooltip = `${help.label}. ${help.visibility}. ${help.details.join(" ")} ${help.action}.`;
  const close = useCallback(() => dialog.current?.close(), []);
  const saved = useCallback((message: string) => { setNotice(message); dialog.current?.close(); }, []);
  if (!canEditRota(state)) return <span className="rota-publication-readonly"><strong>{info.label}</strong><span>Not published</span></span>;
  return <>
    <button ref={trigger} type="button" className="rota-publication-control" role="switch" aria-checked={published} aria-labelledby={`${id}-label`} aria-describedby={`${id}-state ${id}-status`} aria-haspopup="dialog" aria-controls={`${id}-dialog`} disabled={busy} data-rota-state={state} data-rota-publication="true" data-tooltip={tooltip} onClick={() => { setNotice(""); setOperation(published ? "unpublish" : "publish"); dialog.current?.showModal(); }}>
      <span id={`${id}-label`} className="visually-hidden">Parish visibility for {rotaName}</span>
      <span className="rota-publication-label"><span className="rota-publication-text"><span id={`${id}-state`}>{published ? publicationLabels.published : publicationLabels.unpublished}</span><span className="rota-publication-text-reserve" aria-hidden="true">{publicationLabels.unpublished}</span></span><span className="rota-publication-switch" aria-hidden="true"><span className="switch-thumb" /></span></span>
      <span id={`${id}-status`} className="visually-hidden">{visibility}</span>
    </button>
    <span className="visually-hidden" role="status" aria-live="polite">{notice}</span>
    <dialog ref={dialog} id={`${id}-dialog`} className="app-dialog publish-rota-dialog" aria-labelledby={`${id}-title`} aria-describedby={`${id}-description`} {...busyDialogProps(busy)} onClose={() => { if (dialog.current?.open) return; afterDialogExit(dialog.current, () => setOperation(null)); trigger.current?.focus(); }}>
      <div className="dialog-heading"><h2 id={`${id}-title`}>{operation === "unpublish" ? "Unpublish" : "Publish"} {rotaName}?</h2><DialogCloseButton label="Close Publication Confirmation" disabled={busy} onClick={close} /></div>
      {operation && <PublicationForm operation={operation} rotaId={rotaId} publishedAt={publishedAt} massCount={massCount} unfilled={unfilled} descriptionId={`${id}-description`} onBusy={setBusy} onClose={close} onSaved={saved} />}
    </dialog>
  </>;
}

function PublicationForm({ operation, rotaId, publishedAt, massCount, unfilled, descriptionId, onBusy, onClose, onSaved }: {
  operation: PublicationOperation; rotaId: string; publishedAt: string; massCount: number; unfilled: number; descriptionId: string;
  onBusy: (busy: boolean) => void; onClose: () => void; onSaved: (message: string) => void;
}) {
  const [result, action, pending] = useActionState(operation === "publish" ? publishRota : unpublishRota, { success: false, message: "" });
  useEffect(() => { onBusy(pending); return () => onBusy(false); }, [pending, onBusy]);
  useEffect(() => { if (result.success) onSaved(result.message); }, [result, onSaved]);
  return <form action={action}>
    <input type="hidden" name="rotaId" value={rotaId} /><input type="hidden" name="publishedAt" value={publishedAt} />
    <div id={descriptionId}><RotaPublicationDetails operation={operation} massCount={massCount} unfilled={unfilled} /></div>
    {!result.success && result.message && <p className="form-error" role="alert">{result.message}</p>}
    <div className="dialog-actions"><button autoFocus type="button" className="quiet-button" disabled={pending} onClick={onClose}>Cancel</button><button type="submit" disabled={pending} aria-busy={pending}>{pending ? <><ButtonSpinner />{operation === "publish" ? "Publishing…" : "Unpublishing…"}</> : operation === "publish" ? "Publish Rota" : "Unpublish Rota"}</button></div>
  </form>;
}
