import type { Prisma } from "@prisma/client";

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
