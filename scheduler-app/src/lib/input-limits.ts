// Shared validation limits keep browser controls and server-side schemas in agreement.
export const inputLimits = {
  profileName: 100,
  accountName: 120,
  phone: 40,
  massName: 200,
  rotaName: 200,
  availabilityNote: 300,
  search: 200,
  assignmentSnapshot: 2000,
} as const;

export const monthlyLimits = {
  key: 100,
  plannedKey: 250,
  templateKey: 100,
  rules: 50,
  exceptions: 200,
  additionalMasses: 200,
  editedMasses: 500,
  maximumWeekdayOccurrences: 5,
  minimumYear: 1000,
  configurationBytes: 256 * 1024,
  transactionMilliseconds: 30_000,
} as const;
