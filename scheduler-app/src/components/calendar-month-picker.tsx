"use client";

import { useEffect, useState } from "react";
import { MonthPicker } from "./month-picker";
import { NavigationLoadingFeedback } from "./navigation-loading-feedback";
import { monthLabel } from "@/lib/calendar-month";

export function CalendarMonthPicker({ month, options }: { month: string; options: { month: string; href: string }[] }) {
  const [destination, setDestination] = useState<string | null>(null);
  useEffect(() => {
    const reset = () => setDestination(null);
    window.addEventListener("pageshow", reset);
    return () => window.removeEventListener("pageshow", reset);
  }, []);

  return <div className="calendar-month-picker-heading">
    <h2 className="visually-hidden">{monthLabel(month)}</h2>
    <MonthPicker value={month} choices={options.map(option => option.month)} appearance="heading"
      label="Choose calendar month" disabled={destination !== null} onChange={(value) => {
        const option = options.find(item => item.month === value);
        if (!option) return;
        setDestination(option.href);
        window.location.assign(option.href);
      }} />
    {destination && <NavigationLoadingFeedback label="Loading calendar…" href={destination} />}
  </div>;
}
