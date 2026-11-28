"use client";

import { useEffect, useImperativeHandle, useRef, useState, type ComponentProps } from "react";
import { animateUi } from "@/lib/ui-motion";

type Props = Omit<ComponentProps<"input">, "type" | "children">;
const traceOffset = { hidden: 1, drawn: 0, erased: -1 } as const;

// A native input owns focus, submission and validation; SVG only draws its visual state.
export function Checkbox({ checked, defaultChecked, onChange, ref, ...props }: Props) {
  const input = useRef<HTMLInputElement>(null), trace = useRef<SVGPathElement>(null);
  const [uncontrolled, setUncontrolled] = useState(Boolean(defaultChecked));
  const selected = checked ?? uncontrolled;
  const previous = useRef(selected);
  useImperativeHandle(ref, () => input.current!, []);
  useEffect(() => {
    if (previous.current === selected) return;
    previous.current = selected;
    // Negative offsets erase from the beginning towards the end, following the drawing direction.
    animateUi(trace.current, selected
      ? [{ strokeDashoffset: traceOffset.hidden, opacity: 1 }, { strokeDashoffset: traceOffset.drawn, opacity: 1 }]
      : [{ strokeDashoffset: traceOffset.drawn, opacity: 1 }, { strokeDashoffset: traceOffset.erased, opacity: 1 }],
    { id: "checkbox-trace", durationToken: "--motion-checkbox", easing: "linear" });
  }, [selected]);
  useEffect(() => {
    const form = input.current?.form;
    if (!form || checked !== undefined) return;
    const reset = (event: Event) => queueMicrotask(() => { if (!event.defaultPrevented) setUncontrolled(Boolean(input.current?.checked)); });
    form.addEventListener("reset", reset);
    return () => form.removeEventListener("reset", reset);
  }, [checked]);
  return <span className="animated-checkbox">
    <input {...props} ref={input} type="checkbox" checked={checked} defaultChecked={defaultChecked} onChange={(event) => { if (checked === undefined) setUncontrolled(event.currentTarget.checked); onChange?.(event); }} />
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <rect className="checkbox-outline" x="2" y="2" width="20" height="20" rx="2" />
      <path ref={trace} className="checkbox-trace" pathLength="1" strokeDasharray="1 1" strokeDashoffset={selected ? traceOffset.drawn : traceOffset.hidden} d="M6 12 10 16 22 5 V4 Q22 2 20 2 H4 Q2 2 2 4 V20 Q2 22 4 22 H20 Q22 22 22 20 V5" />
    </svg>
  </span>;
}
