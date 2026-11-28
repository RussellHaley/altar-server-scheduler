import { LoadingLink } from "./loading-link";
import type { CalendarScope } from "@/lib/calendar-scope";

export function CalendarScopeFilter({ scope, href }: { scope: CalendarScope; href: string }) {
  const options = [
    { value: "all", label: "All Masses", help: "Show all parish Masses" },
    { value: "needs-servers", label: "Needs Servers", help: "Show Masses with unfilled serving positions" },
    { value: "household", label: "My Household", help: "Show your household’s assignments and available withdrawal Undo actions" },
  ] as const;
  return <nav className="calendar-scope-filter" aria-label="Masses to display"><span>Show Masses</span><div className="calendar-scope-options">{options.map((option) => <LoadingLink key={option.value} href={option.value === "all" ? href : `${href}&scope=${option.value}`} ariaCurrent={scope === option.value ? "true" : undefined} pendingLabel="Loading…" help={option.help}>{option.label}</LoadingLink>)}</div></nav>;
}
