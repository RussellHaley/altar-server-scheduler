import { parishTimeZone } from "./parish-time";
import { zonedLocalDateTimeToUtc } from "../../prisma/zoned-time";
export { zonedLocalDateTimeToUtc } from "../../prisma/zoned-time";

export function serviceInstant(date: string, time: string) {
  return zonedLocalDateTimeToUtc(`${date}T${time}`, parishTimeZone);
}

export function serviceTimeValue(date: Date) {
  return new Intl.DateTimeFormat("en-GB", { timeZone: parishTimeZone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(date);
}
