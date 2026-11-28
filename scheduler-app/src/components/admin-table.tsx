"use client";

import { Children, isValidElement, useLayoutEffect, useRef, type ButtonHTMLAttributes, type ReactNode, type ThHTMLAttributes } from "react";
import { animateUi } from "@/lib/ui-motion";
import type { TableSortDirection } from "@/lib/table-sort";

type DataAttributes = { [name: `data-${string}`]: string | boolean | undefined };

export function AdminTable({ label, caption, className, scrollClassName = "", children }: { label: string; caption: string; className: string; scrollClassName?: string; children: ReactNode }) {
  return <div className={`admin-table-scroll ${scrollClassName}`.trim()} role="region" aria-label={`${label} table`} tabIndex={0}>
    <table className={`admin-data-table ${className}`}><caption className="visually-hidden">{caption}</caption>{children}</table>
  </div>;
}

export function SortableTableHeading({ label, direction, nextDirection, onSort, buttonClassName = "", sortLabel, cellProps, buttonProps }: {
  label: string; direction?: TableSortDirection; nextDirection: TableSortDirection; onSort: () => void; buttonClassName?: string; sortLabel?: string;
  cellProps?: Omit<ThHTMLAttributes<HTMLTableCellElement>, "children" | "scope" | "aria-sort"> & DataAttributes;
  buttonProps?: Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children" | "type" | "onClick" | "className" | "aria-label"> & DataAttributes;
}) {
  return <th {...cellProps} scope="col" aria-sort={direction}><button {...buttonProps} type="button" className={`table-sort-button ${buttonClassName}`.trim()} aria-label={sortLabel ?? `${label}: sort ${nextDirection}`} onClick={onSort}>{label}<span aria-hidden="true">{direction === "ascending" ? "↑" : direction === "descending" ? "↓" : "↕"}</span></button></th>;
}

export function AnimatedTableBody({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLTableSectionElement>(null);
  const previous = useRef<{ signature: string; positions: Map<string, number> } | null>(null);
  useLayoutEffect(() => {
    const rows = [...(ref.current?.rows ?? [])];
    const keys = Children.toArray(children).filter(isValidElement).map((child) => String(child.key));
    const signature = JSON.stringify(keys);
    const positions = new Map(keys.map((key, index) => [key, rows[index]?.offsetTop ?? 0]));
    if (previous.current && previous.current.signature !== signature) {
      rows.forEach((row, index) => {
        const before = previous.current!.positions.get(keys[index]);
        if (before === undefined) animateUi(row, [{ opacity: 0 }, { opacity: 1 }], { id: "table-row-enter" });
        else if (before !== row.offsetTop) animateUi(row, [{ translate: `0 ${before - row.offsetTop}px` }, { translate: "0 0" }], { id: "table-row-move" });
      });
    }
    previous.current = { signature, positions };
  }, [children]);
  return <tbody ref={ref}>{children}</tbody>;
}
