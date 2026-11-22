export function normalizeSearch(value: string) { return value.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase(); }
export function filterList<T>(items: T[], query: string, searchText: (item: T) => string): T[] {
  const terms = normalizeSearch(query).trim().split(/\s+/).filter(Boolean);
  return items.filter((item) => { const text = normalizeSearch(searchText(item)); return terms.every((term) => text.includes(term)); });
}
