import assert from "node:assert/strict";
import test from "node:test";
import template from "../../prisma/monthly-template.json";
import { buildMonthPlan, monthlyConfigurationSchema, newMonthConfiguration } from "./monthly-schedule";
import { weeklyMassGroups } from "./weekly-mass-groups";

const isDaily = (row: { templateKey: string }) => ["low-mass", "daily-mass"].includes(row.templateKey);
function plan(month: string) {
  return buildMonthPlan(newMonthConfiguration(monthlyConfigurationSchema.parse(template), month)).services;
}

test("Christmas and Sunday Masses share a visible section in calendar and time order", () => {
  const rows = plan("2026-12");
  const week = weeklyMassGroups([...rows].reverse(), isDaily).find((week) => week.monday === "2026-12-21")!;
  assert.deepEqual(week.highlighted.map((group) => group.date), ["2026-12-25", "2026-12-27"]);
  assert.deepEqual(week.highlighted[1].services.map((row) => row.ruleId), ["sunday-low", "sunday-afternoon"]);
  assert.equal(week.highlighted[0].feast?.name, "The Nativity of the Lord (Christmas)");
  assert.ok(week.highlighted[0].services.some((row) => row.time === "18:30"));
  assert.deepEqual(week.highlighted[0].services.map((row) => row.time), ["10:00", "18:30"]);
  assert.deepEqual(week.highlighted[1].services.map((row) => row.time), ["07:30", "14:30"]);
  assert.equal(week.daily.length, 5);
  assert.ok(week.daily.every((row) => row.date !== "2026-12-25" && row.date !== "2026-12-27"));
});

test("a feast on Sunday retains its Sunday identity and never duplicates or hides a Mass", () => {
  const rows = plan("2022-12");
  const weeks = weeklyMassGroups(rows, isDaily);
  const christmas = weeks.flatMap((week) => week.highlighted).find((group) => group.date === "2022-12-25")!;
  assert.equal(christmas.sunday, true); assert.ok(christmas.feast);
  assert.equal(christmas.services.length, 2);
  const groupedKeys = weeks.flatMap((week) => [...week.daily, ...week.highlighted.flatMap((group) => group.services)]).map((row) => row.key).sort();
  assert.deepEqual(groupedKeys, rows.map((row) => row.key).sort());
});

test("partial weeks keep only in-month Masses, and weekday extras remain visible", () => {
  const rows = plan("2026-12");
  rows.push({ key: "extra:special", date: "2026-12-30", time: "18:30", name: "Additional Low Mass", templateKey: "low-mass" });
  const weeks = weeklyMassGroups(rows, (row) => !row.key.startsWith("extra:") && isDaily(row));
  const last = weeks.at(-1)!;
  assert.equal(last.start, "2026-12-28"); assert.equal(last.end, "2026-12-31");
  assert.ok(!last.highlighted.some((group) => group.sunday));
  assert.deepEqual(last.highlighted.map((group) => group.date), ["2026-12-30"]);
  assert.ok(weeks.every((week) => week.services.every((row) => row.date.startsWith("2026-12-"))));
});
