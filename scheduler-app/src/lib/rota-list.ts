import type { TableSortDirection } from "./table-sort";
import { canEditRota, rotaStateInfo } from "./rota-state";
import { filterList, normalizeSearch } from "./list-search";

export type RotaListRow = {
  id: string;
  name: string;
  state: string;
  startDate: string;
  endDate: string;
  dates: string;
  searchText: string;
  massCount: number;
  deletionMassCount: number;
  assignmentCount: number;
  unfilled: number;
  updatedAt: string;
  publishedAt: string;
};

export function filterRotas(rows: RotaListRow[], query: string) {
  const terms = normalizeSearch(query).trim().split(/\s+/).filter(Boolean);
  // An exact publication query must not match the opposite state through the word “unpublished”.
  const matches = filterList(rows, terms.filter((term) => term !== "published" && term !== "unpublished").join(" "), (row) => row.searchText);
  return matches.filter((row) => (!terms.includes("published") || row.state === "PUBLISHED") && (!terms.includes("unpublished") || row.state !== "PUBLISHED"));
}

export type RotaSortColumn = "name" | "dates" | "publication";
export type RotaSort = { column: RotaSortColumn; direction: TableSortDirection };

const nameOrder = new Intl.Collator("en-CA", { numeric: true, sensitivity: "base" });
function publicationLabel(row: RotaListRow) {
  return canEditRota(row.state) ? row.state === "PUBLISHED" ? "Published" : "Unpublished" : rotaStateInfo(row.state).label;
}
export function sortRotas(rows: RotaListRow[], sort: RotaSort) {
  const factor = sort.direction === "ascending" ? 1 : -1;
  return [...rows].sort((a, b) => {
    const primary = sort.column === "name" ? nameOrder.compare(a.name, b.name)
      : sort.column === "publication" ? nameOrder.compare(publicationLabel(a), publicationLabel(b))
      : a.startDate.localeCompare(b.startDate) || a.endDate.localeCompare(b.endDate);
    // Keep equal names/statuses in calendar order, with a deterministic final tie-breaker.
    return primary * factor || a.startDate.localeCompare(b.startDate) || a.endDate.localeCompare(b.endDate) || a.id.localeCompare(b.id);
  });
}
