"use client";

import { TextField } from "./text-field";

import { busyDialogProps } from "./dialog-behavior";

import { createPortal } from "react-dom";
import { LoadingLink } from "./loading-link";
import { useCallback, useId, useRef, useState } from "react";
import { DialogCloseButton } from "./dialog-close-button";
import { NavigationIcon } from "./navigation-icon";
import { ServiceForm, type TemplateChoice } from "./service-form";
import type { MonthlyConfiguration } from "@/lib/monthly-schedule";

type RotaChoice = { id: string; name: string; min: string; max: string; published: boolean; configuration: MonthlyConfiguration | null };
export function AddMassDialog({ rotas, templates, today, noticeId }: { rotas: RotaChoice[]; templates: TemplateChoice[]; today: string; noticeId: string }) {
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const [selectedId, setSelectedId] = useState(rotas.length === 1 ? rotas[0].id : "");
  const [version, setVersion] = useState(0);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState<{ serviceId: string; rotaName: string; target: HTMLElement | null } | null>(null);
  const selected = rotas.find((rota) => rota.id === selectedId) ?? (rotas.length === 1 ? rotas[0] : undefined);
  const savedMass = useCallback((serviceId: string) => {
    setSaved({ serviceId, rotaName: selected?.name ?? "the rota", target: document.getElementById(noticeId) });
    dialog.current?.close();
  }, [selected?.name, noticeId]);
  const unavailable = !rotas.length ? "Add a rota first." : !templates.length ? "Load Mass forms first." : "";
  return <div className="add-mass-control">
    <button type="button" className="serving-button add-mass-trigger" disabled={Boolean(unavailable)} aria-describedby={unavailable ? `${id}-unavailable` : undefined} aria-haspopup="dialog" aria-controls={`${id}-dialog`} onClick={() => { setVersion((value) => value + 1); setSaved(null); dialog.current?.showModal(); }}><NavigationIcon name="plus" />{rotas.length > 1 ? "Add Mass…" : "Add Mass"}</button>
    {unavailable && <span className="field-help" id={`${id}-unavailable`}>{unavailable}</span>}
    {saved?.target && createPortal(<p className="mass-added-status"><span>Mass added to {saved.rotaName}.</span><LoadingLink href={`/admin/services/${saved.serviceId}`} pendingLabel="Opening Mass…" help="Open the newly added Mass and its serving positions">Open Mass</LoadingLink></p>, saved.target)}
    <dialog ref={dialog} id={`${id}-dialog`} className="app-dialog add-mass-dialog" aria-labelledby={`${id}-title`} {...busyDialogProps(saving)}>
      <div className="dialog-heading add-mass-dialog-heading"><h2 id={`${id}-title`}>Add Mass</h2><DialogCloseButton label="Close Add Mass" disabled={saving} onClick={() => dialog.current?.close()} /></div>
      {rotas.length > 1 && <TextField select label={"Choose a rota"} hint="Choose the rota where this Mass belongs." fieldClassName="dialog-rota-choice" autoFocus required value={selected?.id ?? ""} disabled={saving} onChange={(event) => setSelectedId(event.target.value)}><option value="" disabled>Select a rota</option>{rotas.map((rota) => <option key={rota.id} value={rota.id}>{rota.name}</option>)}</TextField>}
      {selected && <>
        <ServiceForm key={`${selected.id}-${version}`} rotaId={selected.id} templates={templates} min={selected.min} max={selected.max} configuration={selected.configuration} published={selected.published} onSaved={savedMass} onPendingChange={setSaving} onCancel={() => dialog.current?.close()} initial={{ name: "", date: today >= selected.min && today <= selected.max ? today : selected.min, time: "", templateId: "" }} />
      </>}
    </dialog>
  </div>;
}
