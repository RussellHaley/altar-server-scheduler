"use client";

import { AdminTable, AnimatedTableBody, SortableTableHeading } from "./admin-table";
import { nextSortDirection } from "@/lib/table-sort";
import { useEffect, useId, useRef, useState } from "react";
import { filterRotas, sortRotas, type RotaSort, type RotaSortColumn, type RotaListRow } from "@/lib/rota-list";
import { canDeleteRota, canEditRota } from "@/lib/rota-state";
import { CalendarLink } from "./calendar-link";
import { DeleteRotaButton } from "./delete-rota-button";
import { ListSearchHeader } from "./list-search-header";
import { LoadingLink } from "./loading-link";
import { RotaPublicationControl } from "./rota-publication-control";

export function RotaTable({ rows, label, direction = "ascending", emptyMessage }: { rows: RotaListRow[]; label: string; direction?: "ascending" | "descending"; emptyMessage?: string }) {
  const [sort, setSort] = useState<RotaSort>({ column: "dates", direction });
  const sorted = sortRotas(rows, sort);
  function sortHeader(column: RotaSortColumn, title: string) {
    const active = sort.column === column;
    const nextDirection = nextSortDirection(active ? sort.direction : undefined);
    return <SortableTableHeading label={title} direction={active ? sort.direction : undefined} nextDirection={nextDirection} onSort={() => setSort({ column, direction: nextDirection })} buttonClassName="rota-sort-button" />;
  }
  return <AdminTable label={label} caption={`${label}. Select a column heading to change the sort order.`} className="rota-table" scrollClassName="rota-table-scroll">
      <thead><tr>{sortHeader("name", "Rota")}{sortHeader("dates", "Calendar")}{sortHeader("publication", "Publication")}<th scope="col" className="rota-table-actions-cell">Actions</th></tr></thead>
      <AnimatedTableBody>{sorted.map((row) => <tr key={row.id} id={`rota-${row.id}`} data-rota-id={row.id} data-start-date={row.startDate} data-end-date={row.endDate}>
        <th scope="row" className="admin-table-name rota-table-name"><LoadingLink href={`/admin/rota/${row.id}`} className="admin-table-name-link rota-table-name-link" pendingLabel="Opening Rota…">{row.name}</LoadingLink></th>
        <td className="rota-table-dates"><CalendarLink href={`/admin/calendar?rota=${row.id}`} help={`View the calendar for ${row.name}`}>{row.dates}</CalendarLink></td>
        <td className="rota-table-publication"><RotaPublicationControl rotaId={row.id} rotaName={row.name} massCount={row.massCount} unfilled={row.unfilled} publishedAt={row.publishedAt} state={row.state} /></td>
        <td className="rota-table-actions-cell"><div className="rota-table-actions">{canEditRota(row.state) && <LoadingLink href={`/admin/rota/${row.id}`} className="quiet-button rota-table-edit-link" aria-label={`Edit ${row.name}`} pendingLabel="Opening Rota…">Edit</LoadingLink>}{canDeleteRota(row.state) && <DeleteRotaButton rotaId={row.id} rotaName={row.name} massCount={row.deletionMassCount} assignmentCount={row.assignmentCount} updatedAt={row.updatedAt} published={row.state === "PUBLISHED"} iconOnly />}</div></td>
      </tr>)}{!sorted.length && <tr><td colSpan={4} className="list-search-empty">{emptyMessage}</td></tr>}</AnimatedTableBody>
  </AdminTable>;
}

export function CurrentRotaTable({ rows, emptyMessage }: { rows: RotaListRow[]; emptyMessage: string }) {
  const id = useId(), section = useRef<HTMLElement>(null), activeRow = useRef<string | null>(null);
  const [query, setQuery] = useState("");
  const matches = filterRotas(rows, query);
  useEffect(() => {
    if (!activeRow.current || matches.some((row) => row.id === activeRow.current)) return;
    // A successful action can remove its focused row from the filter; return to the search context.
    if (document.activeElement === document.body) section.current?.querySelector<HTMLInputElement>("input[type=search]")?.focus();
  }, [matches]);
  return <section ref={section} className="rota-overview-section" aria-labelledby={`${id}-title`} onFocusCapture={(event) => {
    const row = (event.target as HTMLElement).closest<HTMLElement>("tr[data-rota-id]");
    if (row) activeRow.current = row.dataset.rotaId ?? null;
  }}>
    <ListSearchHeader id={id} title="Current & Upcoming" countPlacement="beside" noun="rotas" query={query} onQueryChange={setQuery} matched={matches.length} total={rows.length} placeholder="Name, date or publication" />
    <div id={`${id}-results`}><RotaTable rows={matches} label="Current and upcoming rotas" emptyMessage={rows.length ? `No rotas match “${query.trim()}”. Try a name, date or publication status.` : emptyMessage} /></div>
  </section>;
}
