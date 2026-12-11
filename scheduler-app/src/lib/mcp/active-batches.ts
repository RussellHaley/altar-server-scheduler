import { prisma } from "../prisma";

export function activeBatchFilter(actorId: string, environment: string) {
  return { actorId, environment, rejectedAt: null, appliedAt: null, expiresAt: { gt: new Date() } };
}

export function countActiveBatches(actorId: string, environment: string) {
  return prisma.schedulingBatch.count({ where: activeBatchFilter(actorId, environment) });
}
