"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { animateUi } from "@/lib/ui-motion";
import { ServerTableTooltip } from "./server-table-tooltip";
import { QualificationTooltip } from "./qualification-tooltip";
import { RotaStateTooltip } from "./rota-state-tooltip";
import { StaffingTooltip } from "./staffing-tooltip";
import { CalendarStaffingTooltip } from "./calendar-staffing-tooltip";
import { interactionHelp } from "@/lib/interaction-help";

const hoverDelay = 450, focusDelay = 450, exitDelay = 150;
const interactiveSelector = "button, a[href], input:not([type=hidden]), select, textarea, summary, [role=button], [data-tooltip]";

export function InteractionTooltips() {
  const id = useId();
  const panel = useRef<HTMLDivElement>(null);
  const showTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const hideTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [tip, setTip] = useState<{ text: string; element: HTMLElement } | null>(null);
  useEffect(() => {
    function clearTimers() { clearTimeout(showTimer.current); clearTimeout(hideTimer.current); }
    function hide() { clearTimers(); setTip(null); }
    function candidate(target: EventTarget | null) { return target instanceof Element ? target.closest<HTMLElement>(interactiveSelector) : null; }
    function schedule(element: HTMLElement | null, delay: number) {
      clearTimers();
      if (!element || element.closest("[role=tooltip]")) return;
      const text = interactionHelp(element);
      if (!text) { hide(); return; }
      showTimer.current = setTimeout(() => { if (element.isConnected) { setTip({ text, element }); } }, delay);
    }
    function pointerOver(event: PointerEvent) {
      if (event.pointerType !== "mouse") return;
      const element = candidate(event.target);
      if (element && element !== candidate(event.relatedTarget)) {
        const requestedDelay = Number(element.dataset.tooltipDelay);
        schedule(element, Number.isFinite(requestedDelay) && requestedDelay > 0 ? requestedDelay : hoverDelay);
      }
    }
    function pointerOut(event: PointerEvent) {
      if (event.pointerType !== "mouse") return;
      if (candidate(event.target) === candidate(event.relatedTarget)) return;
      // An earlier exit timer must not dismiss help scheduled for a newly hovered control.
      clearTimers();
      hideTimer.current = setTimeout(hide, exitDelay);
    }
    function focusIn(event: FocusEvent) { schedule(candidate(event.target), focusDelay); }
    function keyDown() { hide(); }
    function click(event: MouseEvent) { const element = candidate(event.target); if (element?.dataset.tooltipClick === "true") schedule(element, 0); }
    document.addEventListener("pointerover", pointerOver);
    document.addEventListener("pointerout", pointerOut);
    document.addEventListener("focusin", focusIn);
    document.addEventListener("focusout", hide);
    document.addEventListener("pointerdown", hide);
    document.addEventListener("click", click);
    document.addEventListener("input", hide);
    document.addEventListener("keydown", keyDown);
    window.addEventListener("scroll", hide, true);
    window.addEventListener("resize", hide);
    return () => {
      clearTimers();
      document.removeEventListener("pointerover", pointerOver);
      document.removeEventListener("pointerout", pointerOut);
      document.removeEventListener("focusin", focusIn);
      document.removeEventListener("focusout", hide);
      document.removeEventListener("pointerdown", hide);
      document.removeEventListener("click", click);
      document.removeEventListener("input", hide);
      document.removeEventListener("keydown", keyDown);
      window.removeEventListener("scroll", hide, true);
      window.removeEventListener("resize", hide);
    };
  }, []);
  useLayoutEffect(() => {
    const tooltip = panel.current;
    if (!tip || !tooltip) return;
    const element = tip.element;
    const descriptions = new Set((element.getAttribute("aria-describedby") ?? "").split(/\s+/).filter(Boolean));
    descriptions.add(id); element.setAttribute("aria-describedby", [...descriptions].join(" "));
    const source = element.getBoundingClientRect(), box = tooltip.getBoundingClientRect(), margin = 12, gap = 8;
    tooltip.style.left = `${Math.max(margin, Math.min(source.left, window.innerWidth - box.width - margin))}px`;
    tooltip.style.top = `${Math.max(margin, source.bottom + gap + box.height <= window.innerHeight - margin ? source.bottom + gap : source.top - box.height - gap)}px`;
    // Reused portal elements need a fresh reveal when their help target or contents change.
    const reveal = animateUi(tooltip, [{ opacity: 0 }, { opacity: 1 }], { id: "tooltip-reveal", durationToken: "--motion-tooltip" });
    return () => {
      reveal?.cancel();
      const remaining = (element.getAttribute("aria-describedby") ?? "").split(/\s+/).filter((value) => value && value !== id);
      if (remaining.length) element.setAttribute("aria-describedby", remaining.join(" ")); else element.removeAttribute("aria-describedby");
    };
  }, [tip, id]);
  // Keep help in the active modal layer without opening a popover that changes pointer hit testing.
  return tip ? createPortal(<div ref={panel} id={id} className="interaction-tooltip" role="tooltip">{tip.element.dataset.calendarStaffing ? <CalendarStaffingTooltip value={tip.element.dataset.calendarStaffing} /> : tip.element.dataset.serverTooltip ? <ServerTableTooltip value={tip.element.dataset.serverTooltip} fallback={tip.text} /> : tip.element.dataset.qualificationHelp === "true" ? <QualificationTooltip /> : tip.element.dataset.staffingTooltip ? <StaffingTooltip value={tip.element.dataset.staffingTooltip} fallback={tip.text} interactive={tip.element.hasAttribute("data-volunteer-service") || tip.element.matches("a[href]")} /> : tip.element.dataset.rotaState ? <RotaStateTooltip state={tip.element.dataset.rotaState} linked={tip.element.matches("a[href]")} publication={tip.element.dataset.rotaPublication === "true"} /> : tip.text}</div>, tip.element.closest("dialog[open], [popover]:popover-open") ?? document.body) : null;
}
