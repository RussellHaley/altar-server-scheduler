"use client";

import { useId, useRef, useState } from "react";
import { DialogCloseButton } from "./dialog-close-button";
import { RotaStateBadge } from "./rota-state-badge";

export function CalendarRotaStatus({ rotas }: { rotas: { id: string; name: string; state: string }[] }) {
  const id = useId();
  const panel = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  if (!rotas.length) return null;
  if (rotas.length === 1) return <RotaStateBadge state={rotas[0].state} rotaName={rotas[0].name} href={`/admin/rota/${rotas[0].id}`} />;
  return <div className="calendar-rota-status">
    <button type="button" className="calendar-rota-status-trigger" popoverTarget={id} aria-controls={id} aria-expanded={open} aria-haspopup="dialog" data-tooltip="View the rotas and their publication statuses for this month.">{rotas.length} Rotas</button>
    <div ref={panel} id={id} className="app-dialog calendar-rota-status-popover" popover="auto" role="dialog" aria-labelledby={`${id}-title`} onToggle={(event) => setOpen(event.newState === "open")}>
      <div className="dialog-heading"><h2 id={`${id}-title`}>Rotas This Month</h2><DialogCloseButton popoverTarget={id} label="Close Rota Statuses" /></div>
      <ul className="calendar-rota-status-list">{rotas.map((rota) => <li key={rota.id}><span>{rota.name}</span><RotaStateBadge state={rota.state} rotaName={rota.name} href={`/admin/rota/${rota.id}`} onNavigate={() => panel.current?.hidePopover()} /></li>)}</ul>
    </div>
  </div>;
}
