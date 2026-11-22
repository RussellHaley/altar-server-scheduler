import { hoursPerHalfDay, minutesPerHour } from "./time-units";

export type TimePeriod = "AM" | "PM";
export const timePartDigits = 2;
export const timePickerDefault = "09:00";

function canonicalTime(hour: number, minute: number) {
  return `${String(hour).padStart(timePartDigits, "0")}:${String(minute).padStart(timePartDigits, "0")}`;
}

// Time-only values stay independent of dates and time zones.
export function parseTimeInput(text: string): string | null {
  const match = /^(\d{1,2}):(\d{2})(?:\s*([ap])\.?m\.?)?$/i.exec(text.trim());
  if (!match) return null;
  let hour = Number(match[1]);
  const minute = Number(match[2]), period = match[3]?.toUpperCase();
  if (minute >= minutesPerHour) return null;
  if (period) {
    if (hour < 1 || hour > hoursPerHalfDay) return null;
    hour = hour % hoursPerHalfDay + (period === "P" ? hoursPerHalfDay : 0);
  } else if (hour >= hoursPerHalfDay * 2) return null;
  return canonicalTime(hour, minute);
}

export function timePickerParts(value: string) {
  const [hour, minute] = (parseTimeInput(value) ?? timePickerDefault).split(":").map(Number);
  return { hour: String(hour % hoursPerHalfDay || hoursPerHalfDay).padStart(timePartDigits, "0"), minute: String(minute).padStart(timePartDigits, "0"), period: hour >= hoursPerHalfDay ? "PM" as const : "AM" as const };
}

export function timeFromParts(hourText: string, minuteText: string, period: TimePeriod): string | null {
  if (!/^\d{1,2}$/.test(hourText) || !/^\d{1,2}$/.test(minuteText)) return null;
  const hour = Number(hourText), minute = Number(minuteText);
  if (hour < 1 || hour > hoursPerHalfDay || minute >= minutesPerHour) return null;
  return canonicalTime(hour % hoursPerHalfDay + (period === "PM" ? hoursPerHalfDay : 0), minute);
}

export function formatTimeInput(value: string) {
  const parsed = parseTimeInput(value);
  if (!parsed) return value;
  const parts = timePickerParts(parsed);
  return `${Number(parts.hour)}:${parts.minute} ${parts.period.toLowerCase()}`;
}

export function timeWithinRange(value: string, min?: string, max?: string) {
  const parsed = parseTimeInput(value), low = min ? parseTimeInput(min) : null, high = max ? parseTimeInput(max) : null;
  if (!parsed) return false;
  if (low && high && low > high) return parsed >= low || parsed <= high;
  return (!low || parsed >= low) && (!high || parsed <= high);
}

export function timeInputError(text: string, required = false, min?: string, max?: string) {
  if (!text.trim()) return required ? "Choose a time." : "";
  const parsed = parseTimeInput(text);
  return !parsed ? "Enter a time such as 9:30 am or 14:30." : !timeWithinRange(parsed, min, max) ? "Choose a time within the allowed range." : "";
}
