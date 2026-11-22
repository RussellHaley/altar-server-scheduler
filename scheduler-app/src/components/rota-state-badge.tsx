import { rotaStateInfo } from "@/lib/rota-state";
import { LoadingLink } from "./loading-link";

export function RotaStateBadge({ state, id, href, rotaName, onNavigate }: { state: string; id?: string; href?: string; rotaName?: string; onNavigate?: () => void }) {
  const info = rotaStateInfo(state);
  const pill = <span data-ripple-surface="" className={`rota-state-pill${state === "PUBLISHED" ? " rota-state-published" : ""}`}>{info.label}</span>;
  const common = { id, className: "rota-state-control", "data-rota-state": state };
  return <span className="rota-state-control-wrap">{href
    ? <LoadingLink {...common} href={href} onNavigate={onNavigate} aria-label={rotaName ? `View ${rotaName} rota (${info.label})` : `${info.label} rota: view rota`} help={`${info.label}: ${info.description} View this rota.`} pendingLabel="Opening Rota…" keepContentWhilePending>{pill}</LoadingLink>
    : <button {...common} type="button" aria-label={`${info.label} rota: visibility information`} data-tooltip={`${info.label}: ${info.description}`} data-tooltip-click="true">{pill}</button>}</span>;
}
