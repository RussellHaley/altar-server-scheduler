import { cottaStyleOption } from "@/lib/mass-appearance-options";
import { liturgicalColour } from "@/lib/liturgical-colour";

export function MassLiturgicalDetails({ colour: value, cottaStyle, compact = false }: { colour?: string | null; cottaStyle?: string | null; compact?: boolean }) {
  const colour = liturgicalColour(value);
  const cotta = cottaStyleOption(cottaStyle);
  if (!colour && !cotta) return null;
  return <span className={`mass-liturgical-details${compact ? " mass-liturgical-details-compact" : ""}`}>
    {colour && <span><span className={compact ? "visually-hidden" : undefined}>Liturgical colour: </span>{colour.label}</span>}
    {colour && cotta ? " " : null}
    {cotta && <span>Cotta: {cotta.label}</span>}
  </span>;
}
