import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { createPrismaClient } from "../prisma/client";
import { existingMonthlyRota } from "../src/lib/monthly-rota-reservation";

assert.ok(new URL(process.env.DATABASE_URL ?? "").pathname.endsWith("_test"), "Use an isolated database ending in _test");
const db = createPrismaClient(), prefix = `month-reservation-${randomUUID()}-`;
async function main() {
  try {
    for (const [month, state] of [["2030-12", "PUBLISHED"], ["2031-01", "DRAFT"]] as const) {
      const existing = await db.rota.create({ data: { name: prefix + month, state, startDate: new Date(`${month}-17`), endDate: new Date(`${month}-28`) } });
      const found = await db.$transaction((tx) => existingMonthlyRota(tx, month));
      assert.equal(found?.id, existing.id, "non-builder rotas covering even part of a month must prevent duplicates");
    }
    const results = await Promise.all([1, 2].map(() => db.$transaction(async (tx) => {
      const existing = await existingMonthlyRota(tx, "2031-02");
      if (existing) return existing.id;
      return (await tx.rota.create({ data: { name: prefix + "concurrent", state: "DRAFT", sourceId: "monthly:2031-02", startDate: new Date("2031-02-01"), endDate: new Date("2031-02-28") } })).id;
    })));
    assert.equal(results[0], results[1]);
    assert.equal(await db.rota.count({ where: { name: prefix + "concurrent" } }), 1, "concurrent month creation must create one rota");
    console.log("PASS: existing published/draft manual rotas are preserved and concurrent monthly requests reserve one rota.");
  } finally {
    await db.rota.deleteMany({ where: { name: { startsWith: prefix } } });
    await db.$disconnect();
  }
}
main().catch((error) => { console.error(error); process.exitCode = 1; });
