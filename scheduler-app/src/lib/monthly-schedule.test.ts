import assert from "node:assert/strict";
import test from "node:test";
import template from "../../prisma/monthly-template.json";
import { buildMonthPlan, configurationForMonth, configurationFromRows, monthlyConfigurationSchema, nextMonth } from "./monthly-schedule";

function configured(month = "2026-11") {
  const value = monthlyConfigurationSchema.parse(structuredClone(template));
  value.month = month;
  return value;
}
const signatures = (rows: ReturnType<typeof buildMonthPlan>["services"]) => rows.map(({ date, time, name, templateKey }) => ({ date, time, name, templateKey })).sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)));

test("colour and cotta selections survive preview/export/reload without becoming recurring defaults", () => {
  const config = configured();
  const rows = buildMonthPlan(config).services;
  rows[0] = { ...rows[0], liturgicalColor: "violet", cottaStyle: "plain" };
  rows.push({ key: "extra:appearance", date: "2026-11-21", time: "18:30", name: "Custom Mass", templateKey: "solemn-mass", liturgicalColor: "red", cottaStyle: "lace" });
  const saved = configurationFromRows(config, rows);
  const restored = buildMonthPlan(JSON.parse(JSON.stringify(saved))).services;
  for (const row of [rows[0], rows.at(-1)!]) {
    const result = restored.find((candidate) => candidate.date === row.date && candidate.time === row.time)!;
    assert.equal(result.liturgicalColor, row.liturgicalColor);
    assert.equal(result.cottaStyle, row.cottaStyle);
  }
  assert.ok(buildMonthPlan(configurationForMonth(saved, "2026-12")).services.every((row) => !row.liturgicalColor && !row.cottaStyle));
  assert.throws(() => buildMonthPlan({ ...saved, additionalServices: [{ ...saved.additionalServices[0], liturgicalColor: "invented" }] }));
});

test("weekday, Friday, weekend and first-Sunday defaults generate one month", () => {
  const { services } = buildMonthPlan(configured());
  assert.equal(services.length, 35);
  assert.equal(services.find((row) => row.ruleId === "sunday-low" && row.date === "2026-11-01")?.time, "07:30");
  assert.equal(services.find((row) => row.ruleId === "sunday-afternoon")?.templateKey, "solemn-mass");
  assert.equal(services.find((row) => row.ruleId === "weekday-daily" && row.date === "2026-11-02")?.time, "09:30");
  assert.equal(services.find((row) => row.ruleId === "friday-daily" && row.date === "2026-11-06")?.time, "10:00");
  assert.equal(services.find((row) => row.ruleId === "saturday-low" && row.date === "2026-11-07")?.time, "09:30");
  assert.equal(services.find((row) => row.ruleId === "sunday-afternoon" && row.date === "2026-11-01")?.time, "15:30");
  assert.equal(services.find((row) => row.ruleId === "sunday-afternoon" && row.date === "2026-11-08")?.time, "14:30");
});

test("incomplete configuration is rejected rather than inventing a missing time", () => {
  const config = configured(); config.rules[0].time = null;
  assert.throws(() => buildMonthPlan(config), /Set the usual time/);
});

test("date overrides, cancellations and two additional Masses on one date", () => {
  const config = configured();
  config.exceptions = [{ ruleId: "friday-daily", date: "2026-11-06", time: "18:00" }, { ruleId: "sunday-low", date: "2026-11-08", cancelled: true }];
  config.additionalServices = [
    { id: "feast-one", date: "2026-11-08", time: "17:00", name: "Feast Mass", templateKey: "solemn-mass" },
    { id: "feast-two", date: "2026-11-08", time: "19:00", name: "Extra Low Mass", templateKey: "low-mass" },
  ];
  const rows = buildMonthPlan(config).services;
  assert.equal(rows.find((row) => row.ruleId === "friday-daily" && row.date === "2026-11-06")?.time, "18:00");
  assert.ok(!rows.some((row) => row.ruleId === "sunday-low" && row.date === "2026-11-08"));
  assert.equal(rows.filter((row) => row.date === "2026-11-08").length, 3);
});

test("next month retains recurring rules, recalculates first Sunday and drops one-off dates", () => {
  const config = configured(); config.exceptions = [{ ruleId: "friday-daily", date: "2026-11-06", time: "18:00" }];
  config.additionalServices = [{ id: "extra", date: "2026-11-08", time: "19:00", name: "Extra", templateKey: "low-mass" }];
  const next = configurationForMonth(config, "2026-12");
  assert.deepEqual(next.exceptions, []); assert.equal(next.additionalServices.length, 1); assert.equal(next.additionalServices[0].date, "2026-12-25"); assert.equal(next.additionalServices[0].time, "18:30");
  assert.equal(buildMonthPlan(next).services.find((row) => row.ruleId === "sunday-afternoon" && row.date === "2026-12-06")?.time, "15:30");
  assert.equal(nextMonth("2026-12"), "2027-01");
  assert.equal(buildMonthPlan(configured("2028-02")).services.filter((row) => row.date === "2028-02-29").length, 1);
});

test("row edits, moves and removals round-trip through the JSON configuration", () => {
  const config = configured();
  const rows = buildMonthPlan(config).services.filter((row) => row.key !== "rule:weekday-daily:2026-11-02");
  const moved = rows.find((row) => row.key === "rule:sunday-low:2026-11-08")!; moved.date = "2026-11-07"; moved.time = "12:00";
  const changed = rows.find((row) => row.key === "rule:sunday-afternoon:2026-11-15")!; changed.time = "16:00"; changed.templateKey = "solemn-mass";
  rows.push({ key: "extra:feast", date: "2026-11-08", time: "18:00", name: "Special feast", templateKey: "solemn-high-mass" });
  const saved = configurationFromRows(config, rows);
  assert.deepEqual(signatures(buildMonthPlan(JSON.parse(JSON.stringify(saved))).services), signatures(rows));
  assert.equal(config.exceptions.length, 0);
});

test("invalid dates, out-of-month exceptions, duplicate IDs and duplicate Mass times are rejected", () => {
  const invalidDate = configured(); invalidDate.additionalServices = [{ id: "bad", date: "2026-11-31", time: "18:00", name: "Invalid", templateKey: "low-mass" }];
  assert.throws(() => buildMonthPlan(invalidDate));
  const outOfMonth = configured(); outOfMonth.exceptions = [{ ruleId: "friday-daily", date: "2026-12-04", time: "18:00" }];
  assert.throws(() => buildMonthPlan(outOfMonth), /this month/);
  const duplicate = configured(); duplicate.rules.push(duplicate.rules[0]); assert.throws(() => buildMonthPlan(duplicate), /Duplicate pattern/);
  const duplicateTime = configured(); duplicateTime.rules.find((rule) => rule.id === "sunday-low")!.time = "14:30"; assert.throws(() => buildMonthPlan(duplicateTime), /Two Masses/);
});

test("Sunday afternoon patterns reject a Low Mass form", () => {
  const config = configured(); config.rules.find((rule) => rule.id === "sunday-afternoon")!.templateKey = "low-mass";
  assert.throws(() => buildMonthPlan(config), /allowed Mass form/);
});
