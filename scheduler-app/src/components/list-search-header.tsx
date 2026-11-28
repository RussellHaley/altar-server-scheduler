"use client";

import { inputLimits } from "@/lib/input-limits";

import { useRef, type ReactNode } from "react";
import { NavigationIcon } from "./navigation-icon";
import { TextField } from "./text-field";

export function ListSearchHeader({ id, title, noun, query, onQueryChange, matched, total, placeholder, countPlacement = "below", titleAction }: {
  id: string; title: string; noun: string; query: string; onQueryChange: (value: string) => void; matched: number; total: number; placeholder: string; countPlacement?: "below" | "beside"; titleAction?: ReactNode;
}) {
  const input = useRef<HTMLInputElement>(null);
  function clear() { onQueryChange(""); input.current?.focus(); }
  const count = <p className="list-match-count" id={`${id}-count`} role="status" aria-live="polite" aria-atomic="true">{query.trim() ? `${matched} of ${total} ${noun}` : `${total} ${total === 1 ? noun.replace(/s$/, "") : noun}`}</p>;
  const heading = <h2 id={`${id}-title`} tabIndex={-1}>{title}</h2>;
  return <>
    <header className={`list-search-heading${countPlacement === "beside" ? " list-search-count-beside" : ""}`}>{titleAction ? <div className="list-search-title">{heading}{titleAction}</div> : heading}
      <div className="list-search-control" role="search" aria-label={`Find ${noun}`}>
        {countPlacement === "beside" && count}
        <TextField hideLabel label={`Search ${noun}`} fieldClassName="list-search-field" ref={input} type="search" value={query} placeholder={placeholder} autoComplete="off" spellCheck={false} maxLength={inputLimits.search} aria-controls={`${id}-results`} aria-describedby={`${id}-count`} onChange={(event) => onQueryChange(event.target.value)} onKeyDown={(event) => { if (event.key === "Escape") { event.preventDefault(); clear(); } }}><NavigationIcon name="search" /></TextField>
      </div>
    </header>
    {countPlacement === "below" && count}
  </>;
}
