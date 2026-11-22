"use client";

import { startTransition, type FormEvent } from "react";

// Managed form actions reset native select defaults; explicit dispatch preserves controlled fields.
export function submitControlledForm(event: FormEvent<HTMLFormElement>, action: (data: FormData) => void, disabled = false) {
  event.preventDefault();
  if (disabled) return;
  const data = new FormData(event.currentTarget);
  startTransition(() => action(data));
}
