const millisecondsPerHour = 60 * 60 * 1000;
const offsetProbeHours = [-36, 0, 36];

function zonedParts(date: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23",
  }).formatToParts(date);
  const value = (type: Intl.DateTimeFormatPartTypes) => Number(parts.find((part) => part.type === type)?.value);
  return [value("year"), value("month"), value("day"), value("hour"), value("minute"), value("second")];
}

export function zonedLocalDateTimeToUtc(value: string, timeZone: string): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(value);
  if (!match) throw new Error("Enter a valid date and time.");
  const expected = match.slice(1).map((part) => Number(part ?? 0));
  const [year, month, day, hour, minute, second] = expected;
  const wall = Date.UTC(year, month - 1, day, hour, minute, second);
  if (year < 1000 || month < 1 || month > 12 || day < 1 || hour > 23 || minute > 59 || second > 59
    || new Date(wall).toISOString().slice(0, 10) !== value.slice(0, 10)) throw new Error("Enter a valid date and time.");

  // Probe both sides of a clock change; one valid wall time must identify exactly one instant.
  const candidates = new Set<number>();
  for (const hours of offsetProbeHours) {
    const probe = wall + hours * millisecondsPerHour;
    const [y, m, d, h, min, sec] = zonedParts(new Date(probe), timeZone);
    const offset = Date.UTC(y, m - 1, d, h, min, sec) - probe;
    const instant = wall - offset;
    if (zonedParts(new Date(instant), timeZone).every((part, index) => part === expected[index])) candidates.add(instant);
  }
  if (candidates.size === 0) throw new Error("That local time does not exist because the clocks change. Choose another time.");
  if (candidates.size > 1) throw new Error("That local time occurs twice because the clocks change. Choose another time.");
  return new Date([...candidates][0]);
}

