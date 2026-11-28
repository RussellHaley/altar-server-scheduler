"use client";

import { useEffect, useImperativeHandle, useRef, type ReactNode, type Ref } from "react";
import { animateUi } from "@/lib/ui-motion";

type Result = { message: string; success?: boolean };

// Persistent live regions announce results independently of a form's pending state.
export function FormFeedback({ result, id, children, errorOnly = false, messageRef, tabIndex }: { result: Result; id?: string; children?: ReactNode; errorOnly?: boolean; messageRef?: Ref<HTMLParagraphElement>; tabIndex?: number }) {
  const panel = useRef<HTMLParagraphElement>(null);
  useImperativeHandle(messageRef, () => panel.current!, []);
  const message = errorOnly && result.success ? "" : result.message;
  useEffect(() => {
    if (!message) return;
    animateUi(panel.current, [{ opacity: .25 }, { opacity: 1 }], { id: result.success ? "input-save-confirmation" : "input-validation", durationToken: result.success ? "--motion-feedback" : "--motion-standard" });
  }, [result, message]);
  return <p ref={panel} id={id} tabIndex={tabIndex} className={`form-feedback${message ? result.success ? " availability-saved" : " form-error" : ""}`}>
    <span role="alert" aria-live="assertive">{!result.success ? message : ""}</span>
    <span role="status" aria-live="polite">{result.success ? <>{message}{message && children}</> : ""}</span>
  </p>;
}
