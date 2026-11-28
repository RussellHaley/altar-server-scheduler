export const torchbearerPairSize = 2;
export const standardTorchbearerCount = 2;
export const extendedTorchbearerCount = 4;
export const lowMassMinimumServers = 1;
export const lowMassPreferredServers = 2;

export const clergyRoles = ["CE", "DE", "SD"];
export const ordinaryServerRoles = ["AC", "TH", "CR", "TB", "MC", "BB"];
export const fullMassStaffing = [["AC", 2], ["TH", 1], ["CR", 1], ["TB", standardTorchbearerCount], ["MC", 1], ["BB", 1]] as const;
export const massStaffingRules: Record<string, readonly (readonly [string, number])[]> = {
  "daily-mass": [["AC", lowMassPreferredServers]],
  "low-mass": [["AC", lowMassPreferredServers]],
  "sung-mass": fullMassStaffing,
  "solemn-mass": fullMassStaffing,
  "solemn-high-mass": fullMassStaffing.map(([role, count]) => [role, role === "TB" ? extendedTorchbearerCount : count] as const),
};
export function isLowMass(templateKey: string | null | undefined) { return templateKey === "daily-mass" || templateKey === "low-mass"; }


export function assertTorchbearerCount(count: number): asserts count is 2 | 4 {
  if (count !== standardTorchbearerCount && count !== extendedTorchbearerCount) throw new Error("Torchbearers must be configured as two or four positions, changed in pairs.");
}
