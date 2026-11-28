"use client";

import { useEffect, useId, useRef, useState, type ComponentProps, type ReactNode } from "react";

type Props = { label: ReactNode; hideLabel?: boolean; hint?: string; fieldClassName?: string } & (
  | ({ multiline?: false } & ComponentProps<"input">)
  | ({ multiline: true } & ComponentProps<"textarea">)
);

// Ordinary text entry shares labels and contextual help; specialized pickers keep their own layout.
export function TextField({ multiline = false, label, hideLabel = false, hint, fieldClassName = "", children, id: providedId, "aria-describedby": describedBy, placeholder = " ", ...props }: Props) {
  const generatedId = useId();
  const entry = useRef<HTMLDivElement>(null);
  const previousValue = useRef(props.value);
  const [placeholderRestored, setPlaceholderRestored] = useState(false);
  // Controlled clears (including Escape) may update the value without a native input event.
  useEffect(() => {
    if (previousValue.current != null && String(previousValue.current) !== "" && props.value === "" && entry.current?.contains(document.activeElement)) setPlaceholderRestored(true);
    previousValue.current = props.value;
  }, [props.value]);
  const id = providedId ?? generatedId;
  const description = [describedBy, hint ? `${id}-hint` : undefined].filter(Boolean).join(" ") || undefined;
  // Observe input in the bubble phase to batch placeholder state with controlled onChange updates.
  return <div className={`text-field ${fieldClassName}`.trim()}>
    <label className={hideLabel ? "visually-hidden" : "text-field-label"} htmlFor={id}>{label}</label>
    <div ref={entry} className={`text-field-entry${multiline ? " text-field-entry-multiline" : ""}`} data-placeholder-restored={placeholderRestored || undefined}
      onFocusCapture={() => setPlaceholderRestored(false)} onBlurCapture={() => setPlaceholderRestored(false)}
      onInput={(event) => { const field = event.target; if (field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement) setPlaceholderRestored(field.value === ""); }}>
      {multiline
        ? <textarea {...props as ComponentProps<"textarea">} id={id} placeholder={placeholder} aria-describedby={description} />
        : <input {...props as ComponentProps<"input">} id={id} placeholder={placeholder} aria-describedby={description} />}
      {placeholder.trim() && <span className="text-field-placeholder" aria-hidden="true">{placeholder}</span>}
    </div>
    {hint && <span id={`${id}-hint`} className="field-help text-field-hint">{hint}</span>}
    {children}
  </div>;
}
