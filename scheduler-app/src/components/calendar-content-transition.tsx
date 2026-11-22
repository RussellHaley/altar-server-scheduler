"use client";

import { useLayoutEffect, useRef, type ReactNode } from "react";
import { animateUi } from "@/lib/ui-motion";

export function CalendarContentTransition({ month, children }: { month: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const previousMonth = useRef(month);
  // The replacement month animates only after its data arrives; toolbar controls stay stationary.
  useLayoutEffect(() => {
    if (previousMonth.current === month) return;
    previousMonth.current = month;
    animateUi(ref.current, [{ opacity: 0 }, { opacity: 1 }], { id: "calendar-month" });
  }, [month]);
  return <div ref={ref} className="calendar-content-transition" data-calendar-month={month}>{children}</div>;
}
