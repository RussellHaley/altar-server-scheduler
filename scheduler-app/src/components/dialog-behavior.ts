import type { DialogHTMLAttributes } from "react";

// Native close requests are not always cancelable; disable them while a mutation is pending.
export function busyDialogProps(busy: boolean): Pick<DialogHTMLAttributes<HTMLDialogElement>, "closedby" | "onCancel" | "onKeyDownCapture"> {
  return {
    closedby: busy ? "none" : "closerequest",
    onCancel: (event) => { if (busy) event.preventDefault(); },
    onKeyDownCapture: (event) => { if (busy && event.key === "Escape") event.preventDefault(); },
  };
}

const closeVersions = new WeakMap<HTMLDialogElement, number>();

// Keep closing content mounted through its native exit transition; a reopened dialog owns new state.
export function afterDialogExit(dialog: HTMLDialogElement | null, onExited: () => void) {
  if (!dialog || dialog.open) return;
  const version = (closeVersions.get(dialog) ?? 0) + 1;
  closeVersions.set(dialog, version);
  const finish = () => { if (dialog.isConnected && !dialog.open && closeVersions.get(dialog) === version) onExited(); };
  const animations = dialog.getAnimations();
  if (!animations.length) finish();
  else void Promise.allSettled(animations.map((animation) => animation.finished)).then(finish);
}
