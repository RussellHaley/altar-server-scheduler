"use client";

import { ButtonSpinner } from "@/components/button-spinner";

import { useActionState, useEffect, useRef, useState } from "react";
import { loadWithdrawalUndoStatus, undoMassWithdrawal } from "@/app/actions";
import { useRouter } from "next/navigation";
import { NavigationIcon } from "./navigation-icon";

const undoStatusRefreshMs = 15_000;
export function CalendarPersonalAssignment({ serviceId, canWithdraw, ownRole, withdrawalUndo }: { serviceId: string; canWithdraw: boolean; ownRole?: string; withdrawalUndo?: { id: string; role: string } }) {
  const router = useRouter();
  const [state, action, pending] = useActionState(undoMassWithdrawal, { success: false, message: "" });
  const [available, setAvailable] = useState(true);
  const withdraw = useRef<HTMLButtonElement>(null);
  const undoId = withdrawalUndo?.id;
  useEffect(() => { setAvailable(true); }, [undoId]);
  useEffect(() => { if (state.success && ownRole) withdraw.current?.focus(); }, [state, ownRole]);
  useEffect(() => {
    if (!undoId || ownRole || !available) return;
    let active = true;
    async function check() {
      if (document.hidden) return;
      try { const valid = await loadWithdrawalUndoStatus(undoId!); if (active) { setAvailable(valid); if (!valid) router.refresh(); } }
      catch { /* A transient connection failure must not discard an otherwise valid Undo. */ }
    }
    const timer = setInterval(() => void check(), undoStatusRefreshMs);
    const update = () => void check();
    window.addEventListener("focus", update); document.addEventListener("visibilitychange", update);
    return () => { active = false; clearInterval(timer); window.removeEventListener("focus", update); document.removeEventListener("visibilitychange", update); };
  }, [undoId, ownRole, available, router]);
  return <>
    {ownRole ? <div className="rota-own-assignment"><NavigationIcon name="user" /><span><span className="visually-hidden">Your serving role: </span>{ownRole}</span>{canWithdraw && <button ref={withdraw} type="button" className="quiet-button quiet-button-navy withdraw-mass-trigger" data-withdraw-service={serviceId} aria-label={`Withdraw from this Mass as ${ownRole}`} data-tooltip="Remove yourself from this Mass, with an optional agreed replacement" aria-haspopup="dialog" aria-controls="mass-withdrawal-dialog"><NavigationIcon name="userMinus" /></button>}</div> : withdrawalUndo && available && <form action={action} className="calendar-withdrawal-undo">
      <input type="hidden" name="withdrawalId" value={withdrawalUndo.id} />
      <span>Withdrawn · {withdrawalUndo.role}</span><button type="submit" className="quiet-button" disabled={pending} aria-busy={pending} data-tooltip={`Restore your ${withdrawalUndo.role} assignment while this position is still unfilled`}>{pending ? <><ButtonSpinner /><span className="visually-hidden">Restoring assignment…</span></> : "Undo"}</button>
    </form>}
    {state.message && <p className={state.success ? "visually-hidden" : "calendar-undo-error"} role={state.success ? "status" : "alert"}>{state.message}</p>}
  </>;
}
