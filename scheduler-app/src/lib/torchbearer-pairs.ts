import { Prisma } from "@prisma/client";
import { assertTorchbearerCount, extendedTorchbearerCount, standardTorchbearerCount, torchbearerPairSize } from "../../prisma/staffing-rules";
import { assertRotaEditable } from "./service-management";

export async function changeTorchbearerPair(tx: Prisma.TransactionClient, actorId: string, serviceId: string, expectedCount: number, targetCount: number, expectedAssignments: string[]) {
  assertTorchbearerCount(expectedCount); assertTorchbearerCount(targetCount);
  if (Math.abs(targetCount - expectedCount) !== torchbearerPairSize) throw new Error("Add or remove exactly two torchbearer positions at a time.");
  await tx.$queryRaw(Prisma.sql`SELECT id FROM "Service" WHERE id = ${serviceId} FOR UPDATE`);
  const mass = await tx.service.findUniqueOrThrow({ where: { id: serviceId }, include: { rota: true, requirements: { where: { role: { abbreviation: "TB" } }, include: { slots: { include: { assignment: true }, orderBy: { slotNumber: "asc" } } } } } });
  assertRotaEditable(mass.rota.state);
  const requirement = mass.requirements[0];
  if (!requirement || mass.requirements.length !== 1) throw new Error("This Mass does not have a single configured torchbearer role.");
  const slots = requirement.slots;
  const active = slots.filter((slot) => slot.state !== "CANCELLED");
  if (active.length !== expectedCount) throw new Error("The torchbearer count has changed. Refresh this Mass and try again.");
  if (slots.some((slot, index) => slot.slotNumber !== index + 1) || ![standardTorchbearerCount, extendedTorchbearerCount].includes(slots.length) || active.some((slot, index) => slot.slotNumber !== index + 1)) throw new Error("Torchbearer positions need scheduler review before this pair can be changed.");
  const extras = slots.filter((slot) => slot.slotNumber > standardTorchbearerCount);
  const assigned = extras.flatMap((slot) => slot.assignment ? [slot.assignment.id] : []).sort();
  if (targetCount === standardTorchbearerCount && JSON.stringify(assigned) !== JSON.stringify([...expectedAssignments].sort())) throw new Error("The extra pair’s assignments changed. Close the dialog and review them before removing the pair.");
  if (targetCount === extendedTorchbearerCount) {
    if (extras.length) {
      if (extras.some((slot) => slot.state !== "CANCELLED" || slot.assignment)) throw new Error("The extra pair has changed. Refresh this Mass.");
      await tx.positionSlot.updateMany({ where: { id: { in: extras.map((slot) => slot.id) } }, data: { state: "OPEN" } });
    } else {
      await tx.positionSlot.createMany({ data: Array.from({ length: torchbearerPairSize }, (_, index) => ({ serviceId, requirementId: requirement.id, slotNumber: standardTorchbearerCount + index + 1 })) });
    }
    await tx.positionRequirement.update({ where: { id: requirement.id }, data: { requiredCount: extendedTorchbearerCount } });
  } else {
    const extraIds = extras.map((slot) => slot.id);
    await tx.assignment.deleteMany({ where: { slotId: { in: extraIds } } });
    await tx.assignmentWithdrawal.updateMany({ where: { slotId: { in: extraIds }, closedAt: null }, data: { closedAt: new Date() } });
    // Retiring both slots preserves stable position IDs without allowing volunteer/Undo links to reopen them.
    await tx.positionSlot.updateMany({ where: { id: { in: extraIds } }, data: { state: "CANCELLED" } });
  }
  await tx.auditEvent.create({ data: { actorId, entityType: "Service", entityId: serviceId, action: targetCount === extendedTorchbearerCount ? "add-torchbearer-pair" : "remove-torchbearer-pair", summary: `Changed torchbearers from ${expectedCount} to ${targetCount}`, metadata: { expectedCount, targetCount, removedAssignmentIds: targetCount === standardTorchbearerCount ? assigned : [] } } });
  return { serviceId, rotaId: mass.rotaId };
}
