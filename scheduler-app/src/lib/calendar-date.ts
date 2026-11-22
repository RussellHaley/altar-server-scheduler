export const isoDateFormat = { dateLength: 10, monthLength: 7, yearDigits: 4, monthDayDigits: 2, monthStart: 5, dayStart: 8 } as const;
export const daysPerWeek = 7;
export const calendarMonths = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"] as const;
export const monthsPerYear = calendarMonths.length;

// These helpers preserve UTC date-only records; service instants use parishDateKey instead.
export function utcDateKey(date: Date) { return date.toISOString().slice(0, isoDateFormat.dateLength); }
export function utcMonthKey(date: Date) { return date.toISOString().slice(0, isoDateFormat.monthLength); }

export function mondayWeekdayIndex(date: Date) { return (date.getUTCDay() + daysPerWeek - 1) % daysPerWeek; }

export const calendarYearRange = { minimum: 1, maximum: 9999 } as const;
