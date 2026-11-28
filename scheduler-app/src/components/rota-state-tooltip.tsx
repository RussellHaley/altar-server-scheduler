import { rotaStateTooltip, rotaPublicationTooltip } from "@/lib/rota-state";

export function RotaStateTooltip({ state, linked = false, publication = false }: { state: string; linked?: boolean; publication?: boolean }) {
  const publicationInfo = publication ? rotaPublicationTooltip(state) : null;
  const info = publicationInfo ?? rotaStateTooltip(state);
  const action = publicationInfo?.action ?? (linked ? "View this rota →" : null);
  return <div className="rota-status-help"><strong className="rota-status-help-title">{info.label}</strong><p className="rota-status-help-visibility">{info.visibility}</p><div className="rota-status-help-details">{info.details.map((detail) => <p key={detail}>{detail}</p>)}</div>{action && <p className="rota-status-help-action">{action}</p>}</div>;
}
