import { clergyRoles, lowMassMinimumServers, lowMassPreferredServers, isLowMass, massStaffingRules, ordinaryServerRoles } from "../../prisma/staffing-rules";

export type StaffingSlot = { state?: string; assignment: { profileId: string } | null; requirement: { requiredCount: number; role: { abbreviation: string; name: string } } };
type StaffingTeam = { assigned: number; total: number; additionalRoles: string[]; additionalAssigned: number; additionalTotal: number };
export type StaffingStatus = { severity: "error" | "warning" | "complete"; missing: number; detail: string; shortages: { role: string; count: number }[]; note?: string; team: StaffingTeam };
const roleNames: Record<string, string> = { AC: "Acolyte", TH: "Thurifer", CR: "Crucifer", TB: "Torchbearer", MC: "Master of Ceremonies", BB: "Boat Bearer" };

function teamCoverage(total: number, missing: number, teamRoles: readonly string[], slots: StaffingSlot[], assigned: Map<string, number>): StaffingTeam {
  const additional = slots.filter((slot) => slot.state !== "CANCELLED" && !clergyRoles.includes(slot.requirement.role.abbreviation) && !teamRoles.includes(slot.requirement.role.abbreviation));
  const additionalRoles = [...new Set(additional.map((slot) => slot.requirement.role.abbreviation))];
  return { assigned: total - missing, total, additionalRoles, additionalAssigned: additionalRoles.reduce((sum, role) => sum + (assigned.get(role) ?? 0), 0), additionalTotal: additional.length };
}

export function massStaffing(templateKey: string | null | undefined, slots: StaffingSlot[]): StaffingStatus {
  const assigned = new Map<string, number>();
  const profiles = new Set<string>();
  const configured = new Map<string, number>();
  for (const slot of slots) {
    const role = slot.requirement.role.abbreviation;
    if (clergyRoles.includes(role)) continue;
    configured.set(role, Math.max(configured.get(role) ?? 0, slot.requirement.requiredCount));
    if (slot.assignment && slot.state !== "CANCELLED" && !profiles.has(slot.assignment.profileId)) {
      profiles.add(slot.assignment.profileId);
      assigned.set(role, (assigned.get(role) ?? 0) + 1);
    }
  }
  if (isLowMass(templateKey)) {
    const servers = ordinaryServerRoles.reduce((count, role) => count + (assigned.get(role) ?? 0), 0);
    const team = teamCoverage(lowMassPreferredServers, Math.max(0, lowMassPreferredServers - servers), ordinaryServerRoles, slots, assigned);
    if (servers >= lowMassPreferredServers) return { severity: "complete", missing: 0, detail: "Two servers assigned.", shortages: [], team };
    return servers === lowMassMinimumServers
      ? { severity: "warning", missing: lowMassPreferredServers - lowMassMinimumServers, detail: "One server assigned. The minimum is met; a second server is preferred.", shortages: [{ role: "Altar Server", count: lowMassPreferredServers - lowMassMinimumServers }], note: "Minimum met. A second server is preferred.", team }
      : { severity: "error", missing: lowMassPreferredServers, detail: "No altar servers assigned. At least one is required; two are preferred. Two preferred positions are unfilled.", shortages: [{ role: "Altar Server", count: lowMassPreferredServers }], note: "At least one server is required; two are preferred.", team };
  }
  const cancelledTorchbearers = slots.filter((slot) => slot.requirement.role.abbreviation === "TB" && slot.state === "CANCELLED").length;
  const defaults = massStaffingRules[templateKey ?? ""];
  const requirements = defaults ? defaults.map(([role, count]) => [role, Math.max(count, configured.get(role) ?? 0)] as const) : [...configured];
  // A retired extra pair is an explicit per-Mass reduction, including on four-torchbearer templates.
  const effectiveRequirements = requirements.map(([role, count]) => [role, role === "TB" ? Math.max(0, count - cancelledTorchbearers) : count] as const);
  const gaps = effectiveRequirements.map(([role, count]) => ({ role, count: Math.max(0, count - (assigned.get(role) ?? 0)) })).filter((gap) => gap.count > 0);
  const missing = gaps.reduce((count, gap) => count + gap.count, 0);
  const team = teamCoverage(effectiveRequirements.reduce((sum, [, count]) => sum + count, 0), missing, effectiveRequirements.map(([role]) => role), slots, assigned);
  if (!missing) return { severity: "complete", missing: 0, detail: "All altar-server positions filled.", shortages: [], team };
  const boatOnly = gaps.every((gap) => gap.role === "BB") && (assigned.get("TH") ?? 0) >= 1;
  const shortages = gaps.map((gap) => ({ count: gap.count, role: roleNames[gap.role] ?? slots.find((slot) => slot.requirement.role.abbreviation === gap.role)?.requirement.role.name ?? gap.role }));
  const detail = shortages.map((gap) => `${gap.count} ${gap.role}`).join(", ");
  return { severity: boatOnly ? "warning" : "error", missing, shortages, team, note: boatOnly ? "The thurifer can carry the boat; a separate boat bearer is preferred." : undefined, detail: boatOnly ? `${detail} unfilled. The thurifer can handle the boat; a separate boat bearer is preferred.` : `${missing} altar-server position${missing === 1 ? "" : "s"} unfilled: ${detail}.` };
}
