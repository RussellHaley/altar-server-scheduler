import type { Prisma } from "@prisma/client";
import { monthBounds } from "./monthly-schedule";

export async function existingMonthlyRota(tx: Prisma.TransactionClient, month: string) {
  const bounds = monthBounds(month);
  // Serialize month-builder submissions, including concurrent requests with different source histories.
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`monthly-rota:${month}`}))`;
  return tx.rota.findFirst({
    where: { OR: [{ sourceId: `monthly:${month}` }, { startDate: { lte: new Date(`${bounds.end}T00:00:00Z`) }, endDate: { gte: new Date(`${bounds.start}T00:00:00Z`) } }] },
    orderBy: [{ startDate: "asc" }, { id: "asc" }],
  });
}
