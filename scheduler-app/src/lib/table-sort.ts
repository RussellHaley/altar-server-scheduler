export type TableSortDirection = "ascending" | "descending";

export function nextSortDirection(current?: TableSortDirection, initial: TableSortDirection = "ascending"): TableSortDirection {
  return current ? current === "ascending" ? "descending" : "ascending" : initial;
}
