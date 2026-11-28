import { test } from "node:test";
import assert from "node:assert/strict";
import { calendarDays, calendarServices, parseMonth, calendarMonth, calendarMonthChoices, calendarMonthRotas, shiftMonth } from "./calendar-month";

test("overlapping monthly and year-long rotas retain every distinct Mass and its parent rota", () => {
  const november = { id: "november", services: [{ id: "custom", name: "Custom Mass", startsAt: new Date("2026-11-22T01:30:00Z") }] };
  const imported = { id: "year", services: [{ id: "advent", name: "Advent Sunday", startsAt: new Date("2026-11-29T14:30:00Z") }] };
  assert.deepEqual(calendarServices([imported, november]), [
    { ...imported.services[0], rotaId: imported.id },
    { ...november.services[0], rotaId: november.id },
  ]);
  assert.deepEqual(calendarServices([november]), [{ ...november.services[0], rotaId: november.id }]);
  assert.deepEqual(calendarServices([]), []);
});

test("calendar combination deduplicates IDs without conflating separate Masses at the same time", () => {
  const startsAt = new Date("2026-12-06T14:30:00Z");
  const rota = { id: "month", services: [{ id: "first", startsAt }, { id: "second", startsAt }] };
  assert.equal(calendarServices([rota, rota]).length, 2);
});

test("calendar uses only complete Monday–Sunday weeks needed by the month", () => {
  for (const [month, count] of [["2027-02", 28], ["2026-12", 35], ["2026-03", 42]] as const) {
    const days = calendarDays(month);
    assert.equal(days.length, count);
    assert.equal(days[0].date.getUTCDay(), 1);
    assert.equal(days.at(-1)!.date.getUTCDay(), 0);
    assert.equal(new Set(days.map((day) => day.key)).size, count);
    assert.equal(days.filter((day) => day.inMonth).length, new Date(Number(month.slice(0, 4)), Number(month.slice(5)), 0).getDate());
  }
});

test("calendar month navigation is independent of a rota link or missing rota records", () => {
  const november = { id: "november", startDate: new Date("2026-11-17Z"), endDate: new Date("2026-11-30Z") };
  const december = { id: "december", startDate: new Date("2026-12-01Z"), endDate: new Date("2026-12-31Z") };
  const rotas = [december, november];
  assert.equal(calendarMonth(rotas, undefined, undefined, "2026-11"), "2026-11");
  assert.equal(calendarMonth(rotas, november.id, "2026-12", "2026-11"), "2026-12");
  assert.equal(calendarMonth(rotas, december.id, undefined, "2026-11"), "2026-12");
  assert.equal(calendarMonth(rotas, november.id, "2027-01", "2026-11"), "2027-01");
  assert.equal(calendarMonth([], undefined, "2027-01", "2026-11"), "2027-01");
  assert.equal(calendarMonth(rotas, "unknown", "invalid", "2026-11"), "2026-11");
});

test("month choices include empty months and surrounding years, without requiring rota records", () => {
  const choices = calendarMonthChoices([{ id: "year", startDate: new Date("2026-11-01Z"), endDate: new Date("2027-11-30Z") }], "2026-11", "2026-11");
  assert.equal(choices[0], "2025-01");
  assert.equal(choices.at(-1), "2028-12");
  assert.equal(new Set(choices).size, choices.length);
  assert.ok(choices.includes("2027-02"));
  assert.ok(calendarMonthChoices([], "2030-02", "2026-11").includes("2030-02"));
});

test("month status sources retain overlapping and empty rotas, and use parish dates for exceptional Masses", () => {
  const november = { id: "november", startDate: new Date("2026-11-01Z"), endDate: new Date("2026-11-30Z"), state: "PUBLISHED", services: [] };
  const december = { ...november, id: "december", startDate: new Date("2026-12-01Z"), endDate: new Date("2026-12-31Z"), state: "GENERATED" };
  const overlapping = { ...november, id: "custom", services: [{ startsAt: new Date("2026-12-01T03:00:00Z") }] };
  const moved = { ...december, id: "moved", services: overlapping.services };
  assert.deepEqual(calendarMonthRotas([november, december, overlapping, moved], "2026-11").map((rota) => rota.id), ["november", "custom", "moved"]);
  assert.deepEqual(calendarMonthRotas([november, december], "2026-12").map((rota) => rota.state), ["GENERATED"]);
  assert.deepEqual(calendarMonthRotas([november, december], "2027-01"), []);
});
test("month navigation handles year boundaries and rejects invalid month input", () => {
  assert.equal(shiftMonth("2026-12", 1), "2027-01");
  assert.equal(shiftMonth("2027-01", -1), "2026-12");
  assert.equal(parseMonth("2026-13", "2026-12"), "2026-12");
});
