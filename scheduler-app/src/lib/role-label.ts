export function roleLabel(role: { name: string; abbreviation: string }) {
  return role.abbreviation === "VI" ? "Mitre / crozier bearer (bishop’s Mass)" : role.name;
}

export function positionLabel(slot: { slotNumber: number; requirement: { requiredCount: number; role: { name: string; abbreviation: string } } }) {
  return roleLabel(slot.requirement.role) + (slot.requirement.requiredCount > 1 ? ` ${slot.slotNumber}` : "");
}

export function qualificationColumnLabel(role: { name: string; abbreviation: string }) {
  const labels: Record<string, string> = { MC: "MC", BB: "Boat", TB: "Torch", VI: "Mitre / Crozier" };
  return labels[role.abbreviation] ?? roleLabel(role);
}
