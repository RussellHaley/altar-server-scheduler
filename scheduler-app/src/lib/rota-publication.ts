import { recordPublicationNotice } from "./schedule-notices";
import type { Prisma } from "@prisma/client";
import { loadMasses, massSummary, slotSummary } from "./mcp/schedule";
import { canPublishRota } from "./rota-state";

export async function unpublishRotaRecord(tx: Prisma.TransactionClient, actorId: string, rotaId: string, publishedAt: Date | null) {
  // Match the publication being reviewed so a stale dialog cannot undo a newer publication.
  const result = await tx.rota.updateMany({
    where: { id: rotaId, state: "PUBLISHED", publishedAt },
    data: { state: "UNDER_REVIEW", publishedAt: null, publishedById: null },
  });
  if (!result.count) throw new Error("This rota’s publication has changed. Close the dialog and refresh the page before trying again.");
  await tx.auditEvent.create({ data: {
    actorId, entityType: "Rota", entityId: rotaId, action: "unpublish",
    summary: "Unpublished rota and returned it to Under Review; Masses and assignments retained",
    metadata: { previousPublishedAt: publishedAt?.toISOString() ?? null, previousState: "PUBLISHED", state: "UNDER_REVIEW" },
  } });
}

export async function publishRotaRecord(tx: Prisma.TransactionClient, actorId: string, rotaId: string) {
  await tx.$queryRaw`SELECT id FROM "Rota" WHERE id = ${rotaId} FOR UPDATE`;
  await tx.$queryRaw`SELECT id FROM "Service" WHERE "rotaId" = ${rotaId} ORDER BY id FOR UPDATE`;
  const rota = await tx.rota.findUniqueOrThrow({ where: { id: rotaId } });
  if (rota.state === "PUBLISHED") return false;
  if (!canPublishRota(rota.state)) throw new Error("This rota is closed and cannot be published.");
  const publishedAt = new Date();
  await tx.rota.update({ where: { id: rotaId }, data: { state: "PUBLISHED", publishedById: actorId, publishedAt } });
  await recordPublicationNotice(tx, rotaId);
  await tx.rotaPublication.create({ data: { rotaId, publishedAt, snapshot: await publicationSnapshot(tx, rotaId) } });
  await tx.auditEvent.create({ data: { actorId, entityType: "Rota", entityId: rotaId, action: "publish", summary: "Published rota for the parish" } });
  return true;
}

export async function publicationSnapshot(tx: Prisma.TransactionClient, rotaId: string) {
  const masses = await loadMasses(tx, { rotaId, cancelledAt: null });
  return masses.map((mass) => {
    const { id, name, startsAt, date, time, form, cottaStyle } = massSummary(mass);
    return { id, name, startsAt, date, time, form, cottaStyle, liturgicalColor: mass.liturgicalColor,
      slots: mass.slots.filter((slot) => slot.state !== "CANCELLED").map((slot) => {
        const { id, role, number, profileId, server } = slotSummary(slot);
        return { id, role, number, profileId, server };
      }) };
  });
}
