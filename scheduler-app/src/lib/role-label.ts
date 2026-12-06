export function roleLabel(role: { name: string; abbreviation: string }) {
  return role.abbreviation === "VI" ? "Mitre / crozier bearer (bishop’s Mass)" : role.name;
}

const bishopBearerPositions = ["Mitre Bearer", "Crozier Bearer"] as const;

export function positionLabel(slot: { slotNumber: number; requirement: { requiredCount: number; role: { name: string; abbreviation: string } } }) {
  if (slot.requirement.role.abbreviation === "VI" && slot.requirement.requiredCount === bishopBearerPositions.length) {
    const title = bishopBearerPositions[slot.slotNumber - 1];
    if (title) return title;
  }
  return roleLabel(slot.requirement.role) + (slot.requirement.requiredCount > 1 ? ` ${slot.slotNumber}` : "");
}

export function qualificationColumnLabel(role: { name: string; abbreviation: string }) {
  const labels: Record<string, string> = { MC: "MC", BB: "Boat", TB: "Torch", VI: "Mitre / Crozier" };
  return labels[role.abbreviation] ?? roleLabel(role);
}
