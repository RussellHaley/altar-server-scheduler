"use client";

import { MonthPicker } from "./month-picker";
import { useId, useOptimistic, useTransition } from "react";
import { useRouter } from "next/navigation";
import { NavigationLoadingFeedback } from "./navigation-loading-feedback";
import { monthLabel } from "@/lib/calendar-month";

export function CalendarMonthPicker({ month, options }: { month: string; options: { month: string; href: string }[] }) {
  const router = useRouter();
  const statusId = useId();
  const [pending, startTransition] = useTransition();
  const [selected, setSelected] = useOptimistic(month);
  return <div className="calendar-month-picker-heading">
    <h2 className="visually-hidden">{monthLabel(month)}</h2>
    <MonthPicker value={selected} choices={options.map((option) => option.month)} appearance="heading" label="Choose calendar month" disabled={pending} onChange={(value) => {
      const option = options.find((item) => item.month === value);
      if (option) startTransition(() => { setSelected(option.month); router.push(option.href, { scroll: false }); });
    }} />
    <span className="visually-hidden" id={statusId} role="status" aria-live="polite">{pending ? "Loading calendar…" : monthLabel(month)}</span>
    {pending && <NavigationLoadingFeedback label="Loading calendar…" />}
  </div>;
}
