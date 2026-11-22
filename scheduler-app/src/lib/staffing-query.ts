import type { Prisma } from "@prisma/client";

// Shared selection keeps every Mass display on the same assignment and role data.
export const staffingSelect = {
  state: true,
  assignment: { select: { profileId: true } },
  requirement: { select: { requiredCount: true, role: { select: { abbreviation: true, name: true } } } },
} satisfies Prisma.PositionSlotSelect;
