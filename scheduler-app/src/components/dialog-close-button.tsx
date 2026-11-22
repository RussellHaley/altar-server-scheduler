"use client";

import type { MouseEventHandler } from "react";
import { NavigationIcon } from "./navigation-icon";

export function DialogCloseButton({ onClick, disabled, popoverTarget, label = "Close" }: {
  onClick?: MouseEventHandler<HTMLButtonElement>; disabled?: boolean; popoverTarget?: string; label?: string;
}) {
  return <button type="button" className="dialog-close-button" aria-label={label} data-tooltip="Close this window and return to the page." disabled={disabled} onClick={onClick} popoverTarget={popoverTarget} popoverTargetAction={popoverTarget ? "hide" : undefined}><NavigationIcon name="close" /></button>;
}
