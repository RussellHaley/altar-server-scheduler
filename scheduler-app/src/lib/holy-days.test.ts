import assert from "node:assert/strict";
import test from "node:test";
import { additionalHolyDayMasses, extraMassDate, holyDaysForMonth } from "./holy-days";
import { buildMonthPlan, configurationFromRows, monthlyConfigurationSchema, newMonthConfiguration } from "./monthly-schedule";
import { parseServiceDate, serviceWeeks, shortServiceDate, weekdayServiceDate } from "./service-date";
import template from "../../prisma/monthly-template.json";

test("Canadian Ordinariate feasts retain Thursday Ascension and Saturday/Monday exemptions", () => {
  assert.equal(holyDaysForMonth("2026-05")[0].date, "2026-05-14");
  assert.equal(holyDaysForMonth("2027-05")[0].date, "2027-05-06");
  assert.equal(holyDaysForMonth("2026-08")[0].obligation, false);
  assert.equal(holyDaysForMonth("2027-11")[0].obligation, false);
  assert.equal(holyDaysForMonth("2026-11")[0].date, "2026-11-01");
  assert.deepEqual(additionalHolyDayMasses("2026-11"), []);
  assert.deepEqual(additionalHolyDayMasses("2026-08"), []);
  assert.equal(additionalHolyDayMasses("2027-12")[0].date, "2027-12-25");
  assert.deepEqual(holyDaysForMonth("2026-12").map((day) => day.date), ["2026-12-25"]);
});

test("new months include editable evening holy-day Masses; removed defaults remain removed in exports", () => {
  const config = newMonthConfiguration(monthlyConfigurationSchema.parse(template), "2026-12");
  const rows = buildMonthPlan(config).services;
  const christmas = rows.filter((row) => row.date === "2026-12-25");
  assert.equal(christmas.length, 2);
  assert.ok(christmas.some((row) => row.time === "18:30" && row.templateKey === "solemn-high-mass"));
  const removed = rows.filter((row) => !row.key.startsWith("extra:holy-day-"));
  assert.equal(buildMonthPlan(configurationFromRows(config, removed)).services.length, rows.length - 1);
  assert.equal(extraMassDate("2026-12-01", "2026-12-31", "2026-12-01"), "2026-12-25");
  assert.equal(extraMassDate("2026-02-01", "2026-02-28", "2026-02-10"), "2026-02-10");
});

test("human date input parses real dates and preserves an unambiguous ISO value", () => {
  assert.equal(shortServiceDate("2026-11-15"), "15 Nov 2026");
  assert.equal(parseServiceDate("15 Nov 2026"), "2026-11-15");
  assert.equal(parseServiceDate("25 December 2026"), "2026-12-25");
  assert.equal(parseServiceDate("2026-11-15"), "2026-11-15");
  assert.equal(parseServiceDate("31 Nov 2026"), null);
  assert.equal(parseServiceDate("29 Feb 2028"), "2028-02-29");
  assert.equal(parseServiceDate("29 Feb 2027"), null);
});

test("weekday dates stay unambiguous and editable while preserving the ISO parish date", () => {
  assert.equal(weekdayServiceDate("2026-12-06"), "Sunday, 6 December 2026");
  assert.equal(weekdayServiceDate("2026-12-06", "short"), "Sun, 6 Dec 2026");
  assert.equal(parseServiceDate("Sunday, 6 December 2026"), "2026-12-06");
  assert.equal(parseServiceDate("Sun, 6 Dec 2026"), "2026-12-06");
  assert.equal(parseServiceDate("Sunday, 7 December 2026"), "2026-12-07");
  assert.equal(weekdayServiceDate("Sunday, 7 December 2026"), "Monday, 7 December 2026");
  assert.equal(parseServiceDate("Tue, 29 Feb 2028"), "2028-02-29");
  assert.equal(parseServiceDate("Mon, 29 Feb 2027"), null);
  assert.equal(parseServiceDate("Friday, 31 November 2026"), null);
  assert.equal(weekdayServiceDate("not a date"), "not a date");
});

test("weeks run Monday through Sunday and include only dates in the actual rows", () => {
  const rows = buildMonthPlan(newMonthConfiguration(monthlyConfigurationSchema.parse(template), "2026-11")).services;
  const weeks = serviceWeeks(rows);
  assert.equal(weeks[0].monday, "2026-10-26");
  assert.equal(weeks[0].start, "2026-11-01"); assert.equal(weeks[0].end, "2026-11-01");
  assert.equal(weeks[1].start, "2026-11-02"); assert.equal(weeks[1].end, "2026-11-08");
  assert.equal(weeks.at(-1)?.start, "2026-11-30"); assert.equal(weeks.at(-1)?.end, "2026-11-30");
  assert.deepEqual(weeks.flatMap((week) => week.services), rows);
});
