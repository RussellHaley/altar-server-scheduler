import { z } from "zod";
import { cottaStyleValues, liturgicalColourValues } from "./mass-appearance-options";

export const massAppearanceSchema = z.object({
  liturgicalColor: z.preprocess((value) => value === "" ? null : value, z.enum(liturgicalColourValues).nullable().optional()),
  cottaStyle: z.preprocess((value) => value === "" ? null : value, z.enum(cottaStyleValues).nullable().optional()),
});
export type MassAppearance = z.infer<typeof massAppearanceSchema>;
