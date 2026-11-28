"use client";

import { useId, type ReactNode } from "react";
import { NavigationIcon } from "./navigation-icon";
import { DialogCloseButton } from "./dialog-close-button";

export function InfoPopover({ title, label, id, children }: { title: string; label: string; id?: string; children: ReactNode }) {
  const generatedId = useId();
  const panelId = id ?? `${generatedId}-help`;
  return <div className="information-control">
    <button type="button" className="information-button" popoverTarget={panelId} aria-label={label} aria-haspopup="dialog" data-tooltip={`Read about ${title.toLowerCase()}.`}><NavigationIcon name="info" /></button>
    <div id={panelId} className="app-dialog information-popover" popover="auto" role="dialog" aria-labelledby={`${panelId}-title`}>
      <div className="dialog-heading"><h2 id={`${panelId}-title`}>{title}</h2><DialogCloseButton popoverTarget={panelId} label={`Close ${title}`} /></div>
      {children}
    </div>
  </div>;
}
