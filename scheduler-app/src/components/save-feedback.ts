"use client";

import { useEffect, useRef } from "react";
import { animateUi } from "@/lib/ui-motion";

// Feedback decorates successful saves without replacing their persistent status text.
export function animateSaveFeedback(element: HTMLElement | null) {
  if (!element) return;
  const style = getComputedStyle(element);
  for (const message of element.querySelectorAll<HTMLElement>('[role="status"], .assignment-saved, .availability-saved')) {
    if (message.textContent?.trim() && !message.closest('.form-feedback, .visually-hidden')) {
      animateUi(message, [{ opacity: .25 }, { opacity: 1 }], { id: "input-save-confirmation", durationToken: "--motion-feedback" });
    }
  }
  const targets = element.tagName === "TR" ? [...element.children] : [element];
  for (const target of targets) {
    animateUi(target, [{ backgroundColor: style.getPropertyValue("--brand-cream").trim() }, { backgroundColor: getComputedStyle(target).backgroundColor }], { id: "save-feedback", durationToken: "--motion-feedback", easing: "ease-out" });
  }
}

export function useSaveFeedback<T extends HTMLElement>(result: { success: boolean }) {
  const ref = useRef<T>(null);
  useEffect(() => { if (result.success) animateSaveFeedback(ref.current?.closest<HTMLElement>(".mass-position-row") ?? ref.current); }, [result]);
  return ref;
}
