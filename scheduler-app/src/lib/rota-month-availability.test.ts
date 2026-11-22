import { test } from "node:test";
import assert from "node:assert/strict";
import { findRotaForMonth, nextUnscheduledMonth } from "./rota-month-availability";

test("new month skips existing draft, published, partial-month and multi-month rotas", () => {
  const rotas = [
    { id: "published", startDate: "2026-12-01", endDate: "2026-12-31" },
    { id: "draft", startDate: new Date("2027-01-17"), endDate: new Date("2027-01-31") },
    { id: "range", startDate: "2027-02-01", endDate: "2027-03-31" },
  ];
  assert.equal(nextUnscheduledMonth("2026-12", rotas), "2027-04");
  assert.equal(nextUnscheduledMonth("2026-11", rotas), "2026-11", "available gaps remain eligible");
  assert.equal(findRotaForMonth("2027-01", rotas)?.id, "draft");
  assert.equal(findRotaForMonth("2027-03", rotas)?.id, "range");
  assert.equal(findRotaForMonth("2027-04", rotas), undefined);
  assert.equal(nextUnscheduledMonth("2026-12", []), "2026-12");
});
