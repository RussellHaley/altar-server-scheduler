import type { Prisma } from "@prisma/client";
import { profileDisplayName } from "../household";
import { parishDateKey } from "../parish-time";
import { setQualification } from "../qualification-management";
import { serverImport } from "./input";
import { issue, plan, result, type Row } from "./plan-types";

export async function planServers(db: Prisma.TransactionClient, input: unknown) {
  const data = serverImport.parse(input);
  const preview = plan();
  const newProfiles = new Map(data.profiles.map((row) => [row.rowId, row]));
  const existing = await db.serverProfile.findMany({
    where: { OR: [
      { id: { in: data.qualifications.flatMap((row) => row.profileId ? [row.profileId] : []) } },
      ...data.profiles.map((row) => ({
        firstName: { equals: row.firstName, mode: "insensitive" as const },
        lastName: { equals: row.lastName, mode: "insensitive" as const },
      })),
    ] },
    select: { id: true, firstName: true, lastName: true, kind: true, status: true, qualifications: { select: { roleId: true } }, dateOfBirth: true },
  });
  const existingById = new Map(existing.map((profile) => [profile.id, profile]));
  const guardians = new Set((await db.userAccount.findMany({
    where: { id: { in: data.profiles.flatMap((row) => row.managerId ? [row.managerId] : []) } }, select: { id: true },
  })).map(({ id }) => id));
  const roles = new Map((await db.role.findMany({ where: { abbreviation: { in: data.qualifications.map((q) => q.roleCode) }, isActive: true } }))
    .map((role) => [role.abbreviation, role]));
  const names = new Set<string>();
  const counts = new Set<string>();
  if (!data.profiles.length && !data.qualifications.length) issue(preview, "EMPTY_BATCH", "Add at least one profile or qualification.");
  for (const row of data.profiles) {
    const name = JSON.stringify([row.firstName.toLocaleLowerCase(), row.lastName.toLocaleLowerCase(), row.dateOfBirth]);
    if (names.has(name) || counts.has(row.rowId)) issue(preview, "DUPLICATE_PROFILE", "Check repeated names and source row IDs.", row.rowId);
    names.add(name);
    counts.add(row.rowId);
    if (!row.dateOfBirth) issue(preview, "PROFILE_DETAILS_REQUIRED", "Enter the date of birth on the scheduler review page.", row.rowId);
    else if (row.dateOfBirth > parishDateKey(new Date())) issue(preview, "INVALID_BIRTH_DATE", "Enter a date of birth that is today or earlier.", row.rowId);
    if (row.kind === "MINOR" && (!row.managerId || !guardians.has(row.managerId))) issue(preview, "PROFILE_DETAILS_REQUIRED", "Choose an existing guardian on the scheduler review page.", row.rowId);
    if (existing.some((profile) => profile.firstName.toLocaleLowerCase() === row.firstName.toLocaleLowerCase() &&
        profile.lastName.toLocaleLowerCase() === row.lastName.toLocaleLowerCase() && profile.dateOfBirth.toISOString().slice(0, 10) === row.dateOfBirth)) {
      issue(preview, "POSSIBLE_DUPLICATE", "An existing profile has the same name and birth date. Select that profile or correct the details.", row.rowId);
    }
    preview.changes.push({ rowId: row.rowId, action: "Create profile", name: profileDisplayName(row), kind: row.kind });
  }
  const grants: { row: typeof data.qualifications[number]; role: { id: string; abbreviation: string } }[] = [];
  const pairs = new Set<string>();
  for (const row of data.qualifications) {
    const role = roles.get(row.roleCode);
    const profile = row.profileId ? existingById.get(row.profileId) : newProfiles.get(row.profileRowId!);
    if (!profile || ("status" in profile && profile.status !== "ACTIVE") || !role) {
      issue(preview, "INVALID_QUALIFICATION", "Choose an active role and an active or newly created server.", row.rowId);
      continue;
    }
    const pair = JSON.stringify([row.profileId ?? null, row.profileRowId ?? null, role.id]);
    if (pairs.has(pair) || counts.has(row.rowId)) { issue(preview, "DUPLICATE_QUALIFICATION", "The grant or source row ID is repeated.", row.rowId); continue; }
    counts.add(row.rowId);
    pairs.add(pair);
    const description = { rowId: row.rowId, action: "Grant qualification", name: profileDisplayName(profile),
      profileId: row.profileId ?? null, profileRowId: row.profileRowId ?? null, role: role.name, roleCode: role.abbreviation };
    if ("qualifications" in profile && profile.qualifications.some((q) => q.roleId === role.id)) preview.unchanged.push(description);
    else {
      preview.changes.push(description);
      grants.push({ row, role });
    }
  }
  // The fingerprint covers sensitive inputs through their digest. The preview contains display names only.
  preview.revision = [...roles.values()].sort((a, b) => a.id.localeCompare(b.id)).map(({ id, abbreviation }) => ({ id, abbreviation }));
  return result(preview, async (tx, actorId) => {
    const receipts: Row[] = [];
    const ids = new Map<string, string>();
    for (const row of data.profiles) {
      const profile = await tx.serverProfile.create({ data: {
        firstName: row.firstName, lastName: row.lastName, kind: row.kind, dateOfBirth: new Date(row.dateOfBirth!),
        managerId: row.kind === "MINOR" ? row.managerId : undefined,
      } });
      ids.set(row.rowId, profile.id);
      receipts.push({ rowId: row.rowId, profileId: profile.id, action: "created" });
      await tx.auditEvent.create({ data: { actorId, entityType: "ServerProfile", entityId: profile.id, action: "create",
        summary: "Created server profile in a reviewed batch" } });
    }
    for (const { row, role } of grants) {
      const profileId = row.profileId ?? ids.get(row.profileRowId!)!;
      await setQualification(tx, actorId, { profileId, roleId: role.id, expected: false, enabled: true });
      receipts.push({ rowId: row.rowId, profileId, roleCode: role.abbreviation, action: "granted" });
    }
    return receipts;
  });
}
