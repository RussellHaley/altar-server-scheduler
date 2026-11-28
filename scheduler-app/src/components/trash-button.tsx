import type { ComponentProps } from "react";
import { NavigationIcon } from "./navigation-icon";

type Props = Omit<ComponentProps<"button">, "children" | "aria-label"> & { label: string; help?: string };

export function TrashButton({ label, help, className = "", ...props }: Props) {
  return <button type="button" {...props} className={`quiet-button trash-button ${className}`.trim()} aria-label={label} data-tooltip={help ?? label}><NavigationIcon name="trash" /></button>;
}
