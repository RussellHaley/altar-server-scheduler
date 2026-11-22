export const liturgicalColourOptions = [
  { value: "white", label: "White" },
  { value: "red", label: "Red" },
  { value: "violet", label: "Violet" },
  { value: "green", label: "Green" },
  { value: "black", label: "Black" },
  { value: "rose", label: "Rose" },
] as const;
export const cottaStyleOptions = [{ value: "plain", label: "Plain" }, { value: "lace", label: "Lace" }] as const;
export const liturgicalColourValues = liturgicalColourOptions.map((option) => option.value);
export const cottaStyleValues = cottaStyleOptions.map((option) => option.value);

export function cottaStyleOption(value: string | null | undefined) {
  const key = value?.trim().toLowerCase();
  return cottaStyleOptions.find((option) => option.value === key) ?? null;
}
