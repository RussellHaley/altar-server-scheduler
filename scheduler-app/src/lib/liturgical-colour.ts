import { liturgicalColourOptions } from "./mass-appearance-options";

export function liturgicalColour(value: string | null | undefined) {
  const key = value?.trim().toLowerCase();
  const option = liturgicalColourOptions.find((item) => item.value === key);
  return option ? { key: option.value, label: option.label } : null;
}
