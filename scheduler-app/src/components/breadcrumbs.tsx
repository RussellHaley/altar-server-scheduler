import { LoadingLink } from "./loading-link";

export type BreadcrumbItem = { label: string; href?: string };

export function Breadcrumbs({ items }: { items: BreadcrumbItem[] }) {
  return <nav className="breadcrumbs" aria-label="Breadcrumb">
    <ol>
      {items.map((item, index) => <li key={`${item.label}-${index}`}>
        {index > 0 && <span className="breadcrumb-separator" aria-hidden="true">›</span>}
        {item.href ? <LoadingLink href={item.href} pendingLabel="Opening…">{item.label}</LoadingLink> : <span aria-current="page">{item.label}</span>}
      </li>)}
    </ol>
  </nav>;
}
