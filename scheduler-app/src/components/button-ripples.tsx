"use client";

import { useEffect } from "react";
import { animateUi } from "@/lib/ui-motion";

const buttonSelector = 'button, a:is([role="button"], .serving-button, .quiet-button, .rota-tool-button, .calendar-month-step, .sidebar-item, .assignment-profile-link, .rota-state-control), .calendar-scope-options a';
const excludedSelector = ':disabled, [aria-disabled="true"], [aria-busy="true"], [role="switch"], [role="checkbox"], [role="radio"], .staffing-badge';

// Delegation covers server-rendered and newly opened controls without replacing their handlers.
export function ButtonRipples() {
  useEffect(() => {
    const active = new Map<HTMLElement, { pointerId?: number; clear: () => void }>();
    function ripple(target: EventTarget | null, point?: { x: number; y: number; pointerId: number }) {
      const candidate = target instanceof Element ? target.closest<HTMLElement>(buttonSelector) : null;
      if (!candidate || candidate.matches(excludedSelector) || candidate.closest('[inert], [aria-disabled="true"]') || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      const control = candidate;
      const host = control.querySelector<HTMLElement>("[data-ripple-surface]") ?? control;
      const bounds = host.getBoundingClientRect();
      if (!bounds.width || !bounds.height) return;
      active.get(control)?.clear();
      const x = point ? Math.max(0, Math.min(host.clientWidth, point.x - bounds.left - host.clientLeft)) : host.clientWidth / 2;
      const y = point ? Math.max(0, Math.min(host.clientHeight, point.y - bounds.top - host.clientTop)) : host.clientHeight / 2;
      const diameter = 2 * Math.hypot(Math.max(x, host.clientWidth - x), Math.max(y, host.clientHeight - y));
      const surface = document.createElement("span"), wave = document.createElement("span");
      surface.className = "button-ripple-surface";
      surface.setAttribute("aria-hidden", "true");
      wave.className = "button-ripple-wave";
      Object.assign(wave.style, { width: `${diameter}px`, height: `${diameter}px`, left: `${x - diameter / 2}px`, top: `${y - diameter / 2}px` });
      surface.append(wave);
      host.classList.add("has-button-ripple");
      host.append(surface);
      // Pending labels can replace React text children; retain only this decorative layer.
      const observer = new MutationObserver(() => {
        if (!host.isConnected) { clear(); return; }
        if (surface.parentElement !== host) host.append(surface);
        if (!host.classList.contains("has-button-ripple")) host.classList.add("has-button-ripple");
      });
      observer.observe(host, { childList: true, attributes: true, attributeFilter: ["class"] });
      const style = getComputedStyle(wave);
      const opacity = Number.parseFloat(style.getPropertyValue("--button-ripple-opacity"));
      const initialScale = Math.min(1, Number.parseFloat(style.getPropertyValue("--button-ripple-start-size")) / diameter);
      const expansionFraction = Number.parseFloat(style.getPropertyValue("--button-ripple-expansion-fraction"));
      const expansionEasing = style.getPropertyValue("--button-ripple-expansion-easing").trim();
      const fadeEasing = style.getPropertyValue("--motion-easing").trim();
      const animation = animateUi(wave, [{ transform: `scale(${initialScale})`, opacity, easing: expansionEasing }, { transform: "scale(1)", opacity, offset: expansionFraction, easing: fadeEasing }, { transform: "scale(1)", opacity: 0 }], { id: "button-ripple", durationToken: "--motion-ripple", easing: "linear" });
      function clear() {
        observer.disconnect();
        animation?.cancel();
        surface.remove();
        if (active.get(control)?.clear === clear) { active.delete(control); host.classList.remove("has-button-ripple"); }
      }
      active.set(control, { pointerId: point?.pointerId, clear });
      if (animation) void animation.finished.then(clear, clear); else clear();
    }
    function pointerDown(event: PointerEvent) {
      if (event.button === 0 && event.isPrimary && !event.ctrlKey && !event.metaKey && !event.altKey) ripple(event.target, { x: event.clientX, y: event.clientY, pointerId: event.pointerId });
    }
    // Keyboard and assistive-technology clicks have no pointer location and start at the center.
    function click(event: MouseEvent) { if (event.detail === 0) ripple(event.target); }
    function pointerCancel(event: PointerEvent) { for (const effect of active.values()) if (effect.pointerId === event.pointerId) effect.clear(); }
    document.addEventListener("pointerdown", pointerDown, true);
    document.addEventListener("click", click, true);
    document.addEventListener("pointercancel", pointerCancel, true);
    return () => {
      document.removeEventListener("pointerdown", pointerDown, true);
      document.removeEventListener("click", click, true);
      document.removeEventListener("pointercancel", pointerCancel, true);
      for (const effect of active.values()) effect.clear();
    };
  }, []);
  return null;
}
