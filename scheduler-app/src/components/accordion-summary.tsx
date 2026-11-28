import type { ComponentPropsWithoutRef, ReactNode } from "react";
import { AccordionIndicator } from "./accordion-indicator";

type Props = ComponentPropsWithoutRef<"summary"> & { detail?: ReactNode; detailClassName?: string };

export function AccordionSummary({ children, detail, detailClassName = "", className = "", ...props }: Props) {
  return <summary {...props} className={`accordion-summary${detail ? " accordion-summary-with-detail" : ""} ${className}`}><AccordionIndicator /><span className="accordion-label">{children}</span>{detail && <span className={`accordion-detail ${detailClassName}`}>{detail}</span>}</summary>;
}
