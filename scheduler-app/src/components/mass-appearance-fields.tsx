"use client";

import { cottaStyleOptions, liturgicalColourOptions } from "@/lib/mass-appearance-options";

export function MassAppearanceFields({ colour, cottaStyle, onColourChange, onCottaChange }: {
  colour: string; cottaStyle: string; onColourChange: (value: string) => void; onCottaChange: (value: string) => void;
}) {
  return <>
    <label>Liturgical Colour<select name="liturgicalColor" value={colour} onChange={(event) => onColourChange(event.target.value)}><option value="">Not specified</option>{liturgicalColourOptions.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}</select></label>
    <label>Cotta Style<select name="cottaStyle" value={cottaStyle} onChange={(event) => onCottaChange(event.target.value)}><option value="">Not specified</option>{cottaStyleOptions.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}</select></label>
  </>;
}
