"use client";

import { useEffect, useState, type ComponentProps, type ReactNode } from "react";
import { TextField } from "./text-field";
import { formatPhoneNumber } from "@/lib/phone-number";
import { inputLimits } from "@/lib/input-limits";
import { inputPlaceholders } from "@/lib/input-placeholders";

type Props = Omit<ComponentProps<"input">, "type" | "value" | "defaultValue" | "onChange" | "children"> & {
  label: ReactNode; fieldClassName?: string; hint?: string; value?: string; defaultValue?: string; onValueChange?: (value: string) => void;
};

export function PhoneField({ value, defaultValue = "", onValueChange, onBlur, hint = "Include the area code; use + for international numbers.", ...props }: Props) {
  const source = value ?? defaultValue;
  const controlled = value !== undefined;
  const [draft, setDraft] = useState<{ source: string; text: string } | null>(null);
  useEffect(() => { setDraft((previous) => previous && previous.source !== source ? null : previous); }, [source]);
  const shown = draft?.source === source ? draft.text : formatPhoneNumber(source);
  function update(text: string) {
    setDraft({ source: controlled ? text : source, text });
    onValueChange?.(text);
  }
  return <TextField autoComplete="tel" inputMode="tel" spellCheck={false} maxLength={inputLimits.phone} placeholder={inputPlaceholders.phone} {...props} hint={hint} type="tel" value={shown}
    onChange={(event) => update(event.target.value)}
    onBlur={(event) => { update(formatPhoneNumber(event.currentTarget.value)); onBlur?.(event); }} />;
}
