"use client";

import { TextField } from "./text-field";

import { cottaStyleOptions, liturgicalColourOptions } from "@/lib/mass-appearance-options";

export function MassAppearanceFields({ colour, cottaStyle, onColourChange, onCottaChange }: {
  colour: string; cottaStyle: string; onColourChange: (value: string) => void; onCottaChange: (value: string) => void;
}) {
  return <>
    <TextField select label={"Liturgical Colour"} name="liturgicalColor" value={colour} onChange={(event) => onColourChange(event.target.value)}><option value="">Not specified</option>{liturgicalColourOptions.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}</TextField>
    <TextField select label={"Cotta Style"} name="cottaStyle" value={cottaStyle} onChange={(event) => onCottaChange(event.target.value)}><option value="">Not specified</option>{cottaStyleOptions.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}</TextField>
  </>;
}
