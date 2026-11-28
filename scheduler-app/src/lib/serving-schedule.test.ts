import assert from "node:assert/strict";
import test from "node:test";
import { serviceInstant } from "./zoned-time";
import { parishWeek } from "./parish-time";
import { groupByMass, splitServingSchedule } from "./serving-schedule";

const assignment = (id: string, serviceId: string, startsAt: string) => ({ id, slot: { service: { id: serviceId, startsAt: new Date(startsAt) } } });

test("the parish week stays Monday–Sunday at the Sunday/Monday boundary", () => {
  assert.equal(parishWeek(new Date("2026-01-19T07:59:00Z")).start, "2026-01-12");
  assert.equal(parishWeek(new Date("2026-01-19T08:00:00Z")).start, "2026-01-19");
});

test("week boundaries handle daylight saving and a change of year", () => {
  const spring = parishWeek(new Date("2026-03-08T20:00:00Z"));
  assert.deepEqual([spring.start, spring.end, spring.nextStart], ["2026-03-02", "2026-03-08", "2026-03-09"]);
  const newYear = parishWeek(new Date("2026-01-01T20:00:00Z"));
  assert.deepEqual([newYear.start, newYear.end, newYear.nextStart], ["2025-12-29", "2026-01-04", "2026-01-05"]);
});

test("Sunday assignments remain this week and Monday assignments move to next week", () => {
  const sunday = assignment("sunday", "one", "2026-01-19T07:59:00Z");
  const monday = assignment("monday", "two", "2026-01-19T08:00:00Z");
  const past = assignment("past", "past", "2026-01-16T19:00:00Z");
  const result = splitServingSchedule([monday, past, sunday], new Date("2026-01-16T20:00:00Z"));
  assert.deepEqual(result.thisWeek.flatMap((mass) => mass.assignments.map((a) => a.id)), ["sunday"]);
  assert.deepEqual(result.nextWeek.flatMap((mass) => mass.assignments.map((a) => a.id)), ["monday"]);
});

test("household roles share one Mass entry and input order is not mutated", () => {
  const late = assignment("late", "later", "2026-01-20T18:00:00Z");
  const adult = assignment("adult", "shared", "2026-01-18T18:30:00Z");
  const minor = assignment("minor", "shared", "2026-01-18T18:30:00Z");
  const input = [late, adult, minor];
  const result = groupByMass(input);
  assert.deepEqual(result.map((mass) => mass.service.id), ["shared", "later"]);
  assert.deepEqual(result[0].assignments.map((a) => a.id), ["adult", "minor"]);
  assert.deepEqual(input.map((a) => a.id), ["late", "adult", "minor"]);
});

test("an unscheduled week can still have future assignments", () => {
  const result = splitServingSchedule([assignment("later", "later", "2026-01-20T18:00:00Z")], new Date("2026-01-16T20:00:00Z"));
  assert.equal(result.thisWeek.length, 0);
  assert.equal(result.nextWeek.length, 1);
  assert.equal(result.later.length, 0);
  assert.deepEqual(splitServingSchedule([], new Date("2026-01-16T20:00:00Z")).thisWeek, []);
});


test("three schedule groups have disjoint parish-local boundaries and retain household grouping", () => {
  const local = (id: string, mass: string, day: string, time: string) => assignment(id, mass, serviceInstant(day, time).toISOString());
  const fixtures = [local("past", "past", "2026-11-19", "10:00"), local("this", "this", "2026-11-22", "23:59"), local("next-adult", "next", "2026-11-23", "00:00"), local("next-child", "next", "2026-11-23", "00:00"), local("next-sunday", "next-sunday", "2026-11-29", "23:59"), local("later", "later", "2026-11-30", "00:00")];
  const result = splitServingSchedule(fixtures.reverse(), new Date("2026-11-19T20:00:00Z"));
  assert.deepEqual(result.thisWeek.map((mass) => mass.service.id), ["this"]);
  assert.deepEqual(result.nextWeek.map((mass) => mass.service.id), ["next", "next-sunday"]);
  assert.equal(result.nextWeek[0].assignments.length, 2);
  assert.deepEqual(result.later.map((mass) => mass.service.id), ["later"]);
  const ids = [...result.thisWeek, ...result.nextWeek, ...result.later].flatMap((mass) => mass.assignments.map((entry) => entry.id));
  assert.equal(ids.length, 5);
  assert.equal(new Set(ids).size, 5);
});

test("next-week boundaries follow parish dates across daylight saving and New Year", () => {
  for (const [today, monday, followingMonday] of [["2025-03-02", "2025-03-03", "2025-03-10"], ["2025-10-26", "2025-10-27", "2025-11-03"], ["2026-12-27", "2026-12-28", "2027-01-04"]]) {
    const result = splitServingSchedule([assignment("next", "next", serviceInstant(monday, "00:00").toISOString()), assignment("later", "later", serviceInstant(followingMonday, "00:00").toISOString())], serviceInstant(today, "12:00"));
    assert.deepEqual(result.nextWeek.map((mass) => mass.service.id), ["next"]);
    assert.deepEqual(result.later.map((mass) => mass.service.id), ["later"]);
  }
});
