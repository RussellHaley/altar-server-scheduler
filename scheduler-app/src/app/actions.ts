"use server";

import { invitationPresentation, newInvitationCredential, newProfileFields } from "@/lib/account-invitation";
import { queueReviewedTexts } from "@/lib/urgent-texts";
import { recordPublicationNotice } from "@/lib/schedule-notices";
import { checkAdminPassword } from "@/lib/admin-password";
import { createHash } from "node:crypto";
import { importCalendar } from "@/lib/calendar-import";
import { calendarUploadLimits } from "@/lib/calendar-upload-limits";

import { QualificationValidationError, setQualification } from "@/lib/qualification-management";

import { adminMassCalendarHref, monthLabel } from "@/lib/calendar-month";
import { standardTorchbearerCount, extendedTorchbearerCount, torchbearerPairSize } from "../../prisma/staffing-rules";
import { daysPerWeek } from "@/lib/calendar-date";
import { minutesPerHour } from "@/lib/time-units";
import { inputLimits, monthlyLimits } from "@/lib/input-limits";

import { volunteerSignInHref } from "@/lib/sign-in-destination";

import { cancelReviewedMass } from "@/lib/mass-cancellation";
import { deleteRotaRecord } from "@/lib/rota-deletion";
import { deleteMassRecord } from "@/lib/mass-deletion";
import { existingMonthlyRota } from "@/lib/monthly-rota-reservation";
import { changeTorchbearerPair } from "@/lib/torchbearer-pairs";

import { volunteerOptions, volunteerForPosition } from "@/lib/volunteering";
import { withdrawalOptions, withdrawAssignment, undoWithdrawal, withdrawalUndoAvailable } from "@/lib/assignment-withdrawal";
import { z } from "zod";
import { massAppearanceSchema } from "@/lib/mass-appearance";
import { unpublishRotaRecord } from "@/lib/rota-publication";
import { confirmMassUnavailability, setServiceUnavailability } from "@/lib/service-unavailability";
import { localInvitationLoginEnabled } from "@/lib/sign-in-configuration";
import { cancelInvitation, completeEnrollment } from "@/lib/enrollment-management";
import { parishDateKey } from "@/lib/parish-time";
import { publishableRotaStates } from "@/lib/rota-state";
import { accountNameMissing } from "@/lib/account-name";
import { AssignmentValidationError, clearPositionAssignment, savePositionAssignment } from "@/lib/assignment-management";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { hashEnrollmentToken, isInvitationUsable } from "@/lib/enrollment";
import { prisma } from "@/lib/prisma";
import { ensureStarterConfiguration } from "../../prisma/starter-configuration";
import { Prisma } from "@prisma/client";
import { buildMonthPlan, configurationFromRows, dateSchema, monthBounds, plannedMassSchema, timeSchema } from "@/lib/monthly-schedule";
import { serviceInstant } from "@/lib/zoned-time";
import { createServiceWithSlots, lockMass, updateServiceDetails, updateServiceAppearance } from "@/lib/service-management";

async function requireAdmin() {
  const session = await auth();
  if (!session?.user?.id || !session.user.isAdministrator) throw new Error("Administrator access required");
  return session.user.id;
}

async function requireAccount() {
  const session = await auth();
  if (!session?.user?.id) throw new Error("Account access required");
  return session.user.id;
}

async function audit(actorId: string, entityType: string, entityId: string, action: string, summary: string, metadata?: object) {
  await prisma.auditEvent.create({ data: { actorId, entityType, entityId, action, summary, metadata } });
}

function optionalText(value: FormDataEntryValue | null) {
  const text = String(value ?? "").trim();
  return text.length > 0 ? text : null;
}

function minutesFromTime(value: FormDataEntryValue | null) {
  const text = optionalText(value);
  if (!text) return null;
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(text);
  if (!match) throw new Error("Availability time must use HH:MM format");
  return Number(match[1]) * minutesPerHour + Number(match[2]);
}

async function assertManagedProfile(accountId: string, profileId: string) {
  const profile = await prisma.serverProfile.findFirst({
    where: {
      id: profileId,
      OR: [
        { kind: "ADULT", accountId },
        { kind: "MINOR", managerId: accountId },
      ],
    },
  });
  if (!profile) throw new Error("You can only manage availability for your own household");
  return profile;
}

type ProfileActionState = { success: boolean; message: string; profileId?: string; fieldErrors?: Partial<Record<"firstName" | "lastName" | "dateOfBirth" | "kind" | "managerId" | "accountId", string>> };
class ProfileInputError extends Error { constructor(message: string, readonly field: "managerId" | "accountId") { super(message); } }
export async function createProfile(_: ProfileActionState, formData: FormData): Promise<ProfileActionState> {
  try {
    const actorId = await requireAdmin();
    const parsed = z.object({ firstName: z.string().trim().min(1, "Enter a first name.").max(inputLimits.profileName), lastName: z.string().trim().min(1, "Enter a last name.").max(inputLimits.profileName), dateOfBirth: dateSchema, kind: z.enum(["ADULT", "MINOR"]), managerId: z.string().optional(), accountId: z.string().optional() }).safeParse(Object.fromEntries(formData));
    if (!parsed.success) return { success: false, message: "Check the highlighted fields.", fieldErrors: Object.fromEntries(parsed.error.issues.map((issue) => [String(issue.path[0]), issue.path[0] === "dateOfBirth" ? "Enter a valid date of birth." : issue.message])) };
    const data = parsed.data;
    if (data.dateOfBirth > parishDateKey(new Date())) return { success: false, message: "The date of birth cannot be in the future.", fieldErrors: { dateOfBirth: "Choose today or an earlier date." } };
    if (data.kind === "MINOR" && !data.managerId) return { success: false, message: "Choose a parent or guardian account for this child.", fieldErrors: { managerId: "A parent or guardian account is required." } };
    const profile = await prisma.$transaction(async (tx) => {
      if (data.kind === "ADULT" && data.accountId) {
        const account = await tx.userAccount.findUnique({ where: { id: data.accountId }, include: { adultProfile: true } });
        if (!account) throw new ProfileInputError("Choose an existing account or link it later.", "accountId");
        if (account.adultProfile) throw new ProfileInputError("This account already has a server profile. Choose another account or link it later.", "accountId");
      }
      if (data.kind === "MINOR" && !await tx.userAccount.findUnique({ where: { id: data.managerId! } })) throw new ProfileInputError("Choose an existing parent or guardian account.", "managerId");
      const created = await tx.serverProfile.create({ data: { firstName: data.firstName, lastName: data.lastName, dateOfBirth: new Date(`${data.dateOfBirth}T00:00:00Z`), kind: data.kind, managerId: data.kind === "MINOR" ? data.managerId : undefined, accountId: data.kind === "ADULT" && data.accountId ? data.accountId : undefined } });
      await tx.auditEvent.create({ data: { actorId, entityType: "ServerProfile", entityId: created.id, action: "create", summary: `Created ${created.firstName} ${created.lastName}` } });
      return created;
    });
    for (const path of ["/admin/servers", "/admin/accounts", "/account", "/account/settings"]) revalidatePath(path);
    return { success: true, message: "Server added.", profileId: profile.id };
  } catch (error) {
    if (error instanceof ProfileInputError) return { success: false, message: error.message, fieldErrors: { [error.field]: error.message } };
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") return { success: false, message: "That account is already linked to a server. Choose another account or link it later.", fieldErrors: { accountId: "This account is already linked." } };
    return { success: false, message: "The server could not be added. Please try again." };
  }
}

export async function updateOwnAccountContact(formData: FormData) {
  const accountId = await requireAccount();
  const data = z.object({
    displayName: z.string().trim().min(1).max(inputLimits.accountName),
    phonePrimary: z.string().trim().max(inputLimits.phone).optional(),
    phoneSecondary: z.string().trim().max(inputLimits.phone).optional(),
  }).parse(Object.fromEntries(formData));
  const account = await prisma.userAccount.update({
    where: { id: accountId },
    data: {
      displayName: data.displayName,
      phonePrimary: optionalText(formData.get("phonePrimary")),
      phoneSecondary: optionalText(formData.get("phoneSecondary")),
    },
  });
  await audit(accountId, "UserAccount", account.id, "contact", "Updated own contact details");
  revalidatePath("/");
  revalidatePath("/account");
  revalidatePath("/account/settings");
}

export async function updateAvailabilityRule(formData: FormData) {
  const accountId = await requireAccount();
  const data = z.object({
    profileId: z.string().min(1),
    dayOfWeek: z.coerce.number().int().min(0).max(daysPerWeek - 1),
    isAvailable: z.enum(["true", "false"]),
  }).parse(Object.fromEntries(formData));
  await assertManagedProfile(accountId, data.profileId);
  const fromMinutes = minutesFromTime(formData.get("availableFrom"));
  const untilMinutes = minutesFromTime(formData.get("availableUntil"));
  if (fromMinutes !== null && untilMinutes !== null && untilMinutes <= fromMinutes) throw new Error("Availability end time must be after start time");
  const rule = await prisma.availabilityRule.upsert({
    where: { profileId_dayOfWeek: { profileId: data.profileId, dayOfWeek: data.dayOfWeek } },
    update: {
      isAvailable: data.isAvailable === "true",
      availableFromMinutes: data.isAvailable === "true" ? fromMinutes : null,
      availableUntilMinutes: data.isAvailable === "true" ? untilMinutes : null,
    },
    create: {
      profileId: data.profileId,
      dayOfWeek: data.dayOfWeek,
      isAvailable: data.isAvailable === "true",
      availableFromMinutes: data.isAvailable === "true" ? fromMinutes : null,
      availableUntilMinutes: data.isAvailable === "true" ? untilMinutes : null,
    },
  });
  await audit(accountId, "AvailabilityRule", rule.id, "upsert", "Updated recurring availability");
  revalidatePath("/account");
  revalidatePath("/account/settings");
}

export async function updateWeekdayPreference(formData: FormData) {
  const accountId = await requireAccount();
  const data = z.object({
    profileId: z.string().min(1),
    dayOfWeek: z.coerce.number().int().min(0).max(daysPerWeek - 1),
  }).parse(Object.fromEntries(formData));
  const preferred = formData.get("preferred") === "true";
  await assertManagedProfile(accountId, data.profileId);
  const from = minutesFromTime(formData.get("preferredFrom"));
  const until = minutesFromTime(formData.get("preferredUntil"));
  if (preferred && ((from === null) !== (until === null) || (from !== null && until !== null && until <= from))) {
    throw new Error("Choose both preference times, with the end after the start, or leave both blank.");
  }
  if (!preferred) {
    await prisma.weekdayPreference.deleteMany({ where: { profileId: data.profileId, dayOfWeek: data.dayOfWeek } });
  } else {
    await prisma.weekdayPreference.upsert({
      where: { profileId_dayOfWeek: { profileId: data.profileId, dayOfWeek: data.dayOfWeek } },
      update: { preferredFromMinutes: from, preferredUntilMinutes: until },
      create: { profileId: data.profileId, dayOfWeek: data.dayOfWeek, preferredFromMinutes: from, preferredUntilMinutes: until },
    });
  }
  await audit(accountId, "WeekdayPreference", data.profileId, "upsert", "Updated weekday serving preference", { dayOfWeek: data.dayOfWeek, preferred });
  revalidatePath("/account");
  revalidatePath("/account/settings");
}

export async function createAvailabilityOverride(_previousState: { message: string; success: boolean }, formData: FormData) {
  try {
    const accountId = await requireAccount();
    const data = z.object({
      profileId: z.string().min(1),
      startsAt: z.coerce.date(),
      endsAt: z.coerce.date(),
      isAvailable: z.enum(["true", "false"]),
      reason: z.string().trim().max(inputLimits.availabilityNote).optional(),
    }).safeParse(Object.fromEntries(formData));
    if (!data.success) return { message: `Enter valid start and end dates and a note of at most ${inputLimits.availabilityNote} characters.`, success: false };
    if (data.data.endsAt < data.data.startsAt) return { message: "End date must be on or after the start date.", success: false };
    const values = data.data;
    const available = values.isAvailable === "true";
    await assertManagedProfile(accountId, values.profileId);
    const override = await prisma.availabilityOverride.create({
      data: {
        profileId: values.profileId,
        startsAt: values.startsAt,
        endsAt: values.endsAt,
        isAvailable: available,
        reason: optionalText(formData.get("reason")),
        createdById: accountId,
      },
    });
    await audit(accountId, "AvailabilityOverride", override.id, "create", "Created availability override");
    revalidatePath("/account");
    revalidatePath("/account/settings");
    return { message: available ? "Available dates saved." : "Unavailable dates saved.", success: true };
  } catch (error) { return { message: scheduleError(error), success: false }; }
}

export async function deleteAvailabilityOverride(formData: FormData) {
  const accountId = await requireAccount();
  const overrideId = z.string().min(1).parse(formData.get("overrideId"));
  const override = await prisma.availabilityOverride.findFirst({ where: { id: overrideId, createdById: accountId } });
  if (!override) throw new Error("Availability override not found");
  await assertManagedProfile(accountId, override.profileId);
  await prisma.availabilityOverride.delete({ where: { id: override.id } });
  await audit(accountId, "AvailabilityOverride", override.id, "delete", "Deleted availability override");
  revalidatePath("/account");
  revalidatePath("/account/settings");
}

export async function updateUserAccountContact(formData: FormData) {
  const actorId = await requireAdmin();
  const data = z.object({
    accountId: z.string().min(1),
    profileId: z.string().min(1).optional(),
    displayName: z.string().trim().min(1).max(inputLimits.accountName).optional(),
    administratorValue: z.enum(["true", "false"]).optional(),
    phonePrimary: z.string().trim().max(inputLimits.phone).optional(),
    phoneSecondary: z.string().trim().max(inputLimits.phone).optional(),
  }).parse(Object.fromEntries(formData));
  const before = await prisma.userAccount.findUniqueOrThrow({ where: { id: data.accountId } });
  const changeRole = data.administratorValue !== undefined && before.isAdministrator !== (data.administratorValue === "true");
  if (changeRole && !await checkAdminPassword(actorId, formData.get("password"))) throw new Error("Confirm your administrator password to change access.");
  const account = await prisma.userAccount.update({
    where: { id: data.accountId },
    data: {
      ...(data.displayName ? { displayName: data.displayName } : {}),
      ...(changeRole ? { isAdministrator: data.administratorValue === "true" } : {}),
      phonePrimary: optionalText(formData.get("phonePrimary")),
      phoneSecondary: optionalText(formData.get("phoneSecondary")),
    },
  });
  await audit(actorId, "UserAccount", account.id, "contact", `Updated contact details for ${account.displayName}`);
  revalidatePath("/admin/accounts");
  revalidatePath(`/admin/accounts/${account.id}`);
  revalidatePath("/admin/servers");
  if (data.profileId) revalidatePath(`/admin/servers/${data.profileId}`);
}

export async function linkAdultProfileAccount(formData: FormData) {
  const actorId = await requireAdmin();
  const data = z.object({
    profileId: z.string().min(1),
    accountId: z.string().optional(),
    returnTo: z.string().optional(),
  }).parse(Object.fromEntries(formData));
  const accountId = optionalText(formData.get("accountId"));
  const profile = await prisma.serverProfile.findUnique({ where: { id: data.profileId }, include: { account: true } });
  if (!profile) throw new Error("Server profile not found");
  if (profile.kind !== "ADULT") throw new Error("Only adult server profiles can be linked to user accounts");
  if (accountId) {
    const account = await prisma.userAccount.findUnique({ where: { id: accountId }, include: { adultProfile: true } });
    if (!account) throw new Error("User account not found");
    if (account.adultProfile && account.adultProfile.id !== profile.id) throw new Error("That user account is already linked to another adult server profile");
  }
  const updated = await prisma.serverProfile.update({ where: { id: profile.id }, data: { accountId } });
  await audit(actorId, "ServerProfile", updated.id, "account-link", accountId ? "Linked adult server profile to user account" : "Unlinked adult server profile from user account");
  revalidatePath("/admin/accounts");
  if (profile.accountId) revalidatePath(`/admin/accounts/${profile.accountId}`);
  if (accountId) revalidatePath(`/admin/accounts/${accountId}`);
  revalidatePath("/admin/servers");
  revalidatePath(`/admin/servers/${profile.id}`);
  revalidatePath("/account");
  revalidatePath("/account/settings");
  if (data.returnTo === `/admin/servers/${profile.id}`) redirect(data.returnTo);
}

export async function saveOwnAccountName(_: { success: boolean; message: string }, formData: FormData) {
  try {
    const accountId = await requireAccount();
    const name = z.string().trim().min(1).max(inputLimits.accountName).safeParse(formData.get("displayName"));
    if (!name.success) return { success: false, message: `Enter your name (up to ${inputLimits.accountName} characters).` };
    const account = await prisma.userAccount.findUniqueOrThrow({ where: { id: accountId } });
    if (accountNameMissing(name.data, account.email)) return { success: false, message: "Enter your name so people can identify you." };
    await prisma.userAccount.update({ where: { id: accountId }, data: { displayName: name.data } });
    await audit(accountId, "UserAccount", accountId, "name", "Updated own name");
    revalidatePath("/admin/accounts");
    revalidatePath(`/admin/accounts/${accountId}`);
    revalidatePath("/account/settings");
    return { success: true, message: "Name saved." };
  } catch { return { success: false, message: "The name could not be saved. Please try again." }; }
}

type EnrollmentInvitationResult = { success: boolean; message: string; qr?: string; url?: string };

export async function createEnrollmentInvitation(_: EnrollmentInvitationResult, formData: FormData): Promise<EnrollmentInvitationResult> {
  try {
    const actorId = await requireAdmin();
    const email = z.email().max(254).parse(String(formData.get("email") ?? "").trim().toLowerCase());
    const displayName = z.string().trim().min(1).max(inputLimits.accountName).parse(formData.get("displayName"));
    const phone = z.string().trim().max(inputLimits.phone).parse(formData.get("phone") ?? "") || null;
    const mode = z.enum(["account-only", "existing", "new"]).parse(formData.get("profileMode"));
    const newProfile = mode === "new" ? newProfileFields.parse(Object.fromEntries(formData)) : undefined;
    if (newProfile && newProfile.dateOfBirth > parishDateKey(new Date())) throw new Error("The date of birth cannot be in the future.");
    const targetProfileId = mode === "existing" ? z.string().min(1).parse(formData.get("profileId")) : undefined;
    const credential = newInvitationCredential(email);
    const presentation = await invitationPresentation({ email, ...credential });
    await prisma.$transaction(async tx => {
      await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtextextended(${email}, 0))::text`;
      if (await tx.userAccount.count({ where: { email } })) throw new Error("This email already has an account.");
      if (await tx.enrollmentInvitation.count({ where: { email, usedAt: null, cancelledAt: null, expiresAt: { gt: new Date() } } })) {
        throw new Error("There is already a pending invitation for this email. Find it under Invitations to share or replace it.");
      }
      if (targetProfileId && !await tx.serverProfile.count({ where: { id: targetProfileId, kind: "ADULT", accountId: null } })) {
        throw new Error("Choose an adult serving profile that is still unlinked.");
      }
      const invitation = await tx.enrollmentInvitation.create({ data: {
        email, displayName, phone, newProfile, targetProfileId, createdById: actorId, ...credential,
      } });
      await tx.auditEvent.create({ data: { actorId, entityType: "EnrollmentInvitation", entityId: invitation.id, action: "create", summary: "Created a first-sign-in invitation" } });
    });
    revalidatePath("/admin/accounts");
    return { success: true, message: "Share this invitation with the adult. It expires in 15 minutes.", ...presentation };
  } catch (error) { return { success: false, message: scheduleError(error) }; }
}

export async function showEnrollmentInvitation(_: EnrollmentInvitationResult, formData: FormData): Promise<EnrollmentInvitationResult> {
  try {
    const actorId = await requireAdmin();
    const id = z.string().min(1).parse(formData.get("invitationId"));
    if (formData.get("operation") === "reissue") {
      const result = await prisma.$transaction(async tx => {
        const original = await tx.enrollmentInvitation.findUniqueOrThrow({ where: { id } });
        await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtextextended(${original.email}, 0))::text`;
        await tx.$queryRaw`SELECT id FROM "EnrollmentInvitation" WHERE id = ${id} FOR UPDATE`;
        const invitation = await tx.enrollmentInvitation.findUniqueOrThrow({ where: { id } });
        if (invitation.usedAt || invitation.cancelledAt || invitation.invitationType !== "NEW_ADULT_ACCOUNT" ||
            await tx.userAccount.count({ where: { email: invitation.email } })) throw new Error("This invitation can no longer be reissued.");
        if (await tx.enrollmentInvitation.count({ where: { id: { not: id }, email: invitation.email, usedAt: null, cancelledAt: null, expiresAt: { gt: new Date() } } })) {
          throw new Error("There is already a pending invitation for this email.");
        }
        const displayName = invitation.displayName ?? z.string().trim().min(1).max(inputLimits.accountName).parse(formData.get("displayName"));
        const credential = newInvitationCredential(invitation.email);
        const presentation = await invitationPresentation({ email: invitation.email, ...credential });
        await tx.enrollmentInvitation.update({ where: { id }, data: { ...credential, displayName } });
        await tx.auditEvent.create({ data: { actorId, entityType: "EnrollmentInvitation", entityId: id, action: "reissue", summary: "Replaced a first-sign-in invitation" } });
        return presentation;
      });
      revalidatePath("/admin/accounts");
      return { success: true, message: "Invitation reissued. Any earlier link has stopped working.", ...result };
    }
    const invitation = await prisma.enrollmentInvitation.findUniqueOrThrow({ where: { id } });
    if (!isInvitationUsable(invitation)) throw new Error("This invitation is no longer pending.");
    return { success: true, message: "Share this link or QR code with the invited adult.", ...await invitationPresentation(invitation) };
  } catch (error) { return { success: false, message: scheduleError(error) }; }
}

export async function cancelEnrollmentInvitation(_: { success: boolean; message: string }, formData: FormData) {
  try {
    const actorId = await requireAdmin();
    const invitationId = z.string().min(1).parse(formData.get("invitationId"));
    await prisma.$transaction(tx => cancelInvitation(tx, actorId, invitationId));
    revalidatePath("/admin/accounts");
    return { success: true, message: "Invitation cancelled. Its link can no longer be used." };
  } catch (error) { return { success: false, message: scheduleError(error) }; }
}

export async function deleteEnrollmentInvitation(_: { success: boolean; message: string }, formData: FormData) {
  try {
    const actorId = await requireAdmin();
    const invitationId = z.string().min(1).parse(formData.get("invitationId"));
    await prisma.$transaction(async (tx) => {
      const invitation = await tx.enrollmentInvitation.findUnique({ where: { id: invitationId } });
      if (!invitation) return;
      await tx.enrollmentInvitation.delete({ where: { id: invitationId } });
      await tx.auditEvent.create({ data: { actorId, entityType: "EnrollmentInvitation", entityId: invitationId, action: "delete", summary: `Deleted invitation for ${invitation.email}` } });
    });
    revalidatePath("/admin/accounts");
    return { success: true, message: "Invitation deleted. Existing accounts and profiles have been kept." };
  } catch { return { success: false, message: "The invitation could not be deleted. Please try again." }; }
}

export async function acceptEnrollmentInvitation(_: { success: boolean; message: string }, formData: FormData) {
  try {
    const session = await auth();
    if (!session?.user?.email) throw new Error("Sign in with the invited Google account before accepting this invitation");
    const data = z.object({
      token: z.string().min(1),
      phonePrimary: z.string().trim().max(inputLimits.phone).optional(),
      phoneSecondary: z.string().trim().max(inputLimits.phone).optional(),
    }).parse(Object.fromEntries(formData));
    const email = session.user.email.toLowerCase();
    const invitation = await prisma.enrollmentInvitation.findUnique({ where: { tokenHash: hashEnrollmentToken(data.token) } });
    if (!invitation || invitation.displayName || !isInvitationUsable(invitation)) throw new Error("Invitation is invalid or has expired");
    if (invitation.email.toLowerCase() !== email) throw new Error("This invitation belongs to a different email address");
    const authUser = await prisma.user.findUnique({ where: { email } });
    if (!authUser && !(session.user.localSignIn && localInvitationLoginEnabled())) throw new Error("Sign in again to accept this invitation.");
    await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "EnrollmentInvitation" WHERE id = ${invitation.id} FOR UPDATE`;
      const current = await tx.enrollmentInvitation.findUnique({ where: { id: invitation.id } });
      if (!current || current.displayName || current.tokenHash !== invitation.tokenHash || !isInvitationUsable(current)) {
        throw new Error("This invitation is no longer available.");
      }

      const userAccount = await tx.userAccount.upsert({
        where: { email },
        update: {
          displayName: session.user.name || email,
          ...(authUser ? { authUserId: authUser.id } : {}),
          phonePrimary: optionalText(formData.get("phonePrimary")),
          phoneSecondary: optionalText(formData.get("phoneSecondary")),
        },
        create: {
          email,
          displayName: session.user.name || email,
          ...(authUser ? { authUserId: authUser.id } : {}),
          phonePrimary: optionalText(formData.get("phonePrimary")),
          phoneSecondary: optionalText(formData.get("phoneSecondary")),
        },
      });
      if (userAccount.disabledAt) throw new Error("Account unavailable");
      if (!session.user.id && session.user.deviceSessionId) await tx.deviceSession.create({ data: {
        id: session.user.deviceSessionId, accountId: userAccount.id, expiresAt: new Date(Date.now() + 30 * 86400_000),
      } });
      await completeEnrollment(tx, invitation.id, userAccount.id);
    });
    revalidatePath("/");
    revalidatePath("/admin/accounts");
    revalidatePath("/account");
    revalidatePath("/admin/servers");
  } catch (error) { return { success: false, message: scheduleError(error) }; }
  redirect("/account");
}

export async function createRota(formData: FormData) {
  const actorId = await requireAdmin();
  const data = z.object({ name: z.string().trim().min(1).max(inputLimits.rotaName), startDate: z.coerce.date(), endDate: z.coerce.date() }).parse(Object.fromEntries(formData));
  if (data.endDate < data.startDate) throw new Error("End date must not precede start date");
  const rota = await prisma.rota.create({ data: { ...data, createdById: actorId } });
  await audit(actorId, "Rota", rota.id, "create", `Created rota ${rota.name}`);
  revalidatePath("/");
  revalidatePath("/admin/calendar");
  revalidatePath("/admin/rota");
  revalidatePath("/admin/rota/new-month");
  return rota.id;
}

export async function createCustomRota(_: { success: boolean; message: string }, formData: FormData) {
  let rotaId: string;
  try { rotaId = await createRota(formData); }
  catch (error) { return { success: false, message: scheduleError(error) }; }
  redirect(`/admin/rota/${rotaId}`);
}

export async function toggleServerQualification(input: { profileId: string; roleId: string; enabled: boolean; expected: boolean }) {
  try {
    const session = await auth();
    if (!session?.user?.id || !session.user.isAdministrator) return { success: false, message: "Administrator access required. Sign in again." };
    const actorId = session.user.id;
    const data = z.object({ profileId: z.string().min(1), roleId: z.string().min(1), enabled: z.boolean(), expected: z.boolean() }).parse(input);
    await prisma.$transaction((tx) => setQualification(tx, actorId, data));
    revalidatePath("/admin/servers");
    revalidatePath(`/admin/servers/${data.profileId}`);
    revalidatePath("/admin/services", "layout");
    return { success: true, message: "Qualification saved." };
  } catch (error) {
    return { success: false, message: error instanceof QualificationValidationError ? error.message : "Could not save the qualification. Try again." };
  }
}

export async function grantQualification(formData: FormData) {
  const actorId = await requireAdmin();
  const data = z.object({ profileId: z.string().min(1), roleId: z.string().min(1) }).parse(Object.fromEntries(formData));
  const qualification = await prisma.roleQualification.upsert({
    where: { profileId_roleId: data },
    update: { grantedById: actorId },
    create: { ...data, grantedById: actorId },
  });
  await audit(actorId, "RoleQualification", qualification.id, "grant", "Granted role qualification");
  revalidatePath("/admin/servers");
  revalidatePath(`/admin/servers/${data.profileId}`);
}

export async function revokeQualification(formData: FormData) {
  const actorId = await requireAdmin();
  const data = z.object({ qualificationId: z.string().min(1), profileId: z.string().min(1) }).parse(Object.fromEntries(formData));
  const qualification = await prisma.roleQualification.findFirst({ where: { id: data.qualificationId, profileId: data.profileId }, include: { role: true } });
  if (!qualification) throw new Error("Qualification not found for this server profile");
  await prisma.roleQualification.delete({ where: { id: qualification.id } });
  await audit(actorId, "RoleQualification", qualification.id, "revoke", `Revoked ${qualification.role.name} qualification`);
  revalidatePath("/admin/servers");
  revalidatePath(`/admin/servers/${data.profileId}`);
}

export async function updateProfileStatus(formData: FormData) {
  const actorId = await requireAdmin();
  const data = z.object({ profileId: z.string().min(1), status: z.enum(["ACTIVE", "INACTIVE"]) }).parse(Object.fromEntries(formData));
  const profile = await prisma.serverProfile.update({ where: { id: data.profileId }, data: { status: data.status } });
  await audit(actorId, "ServerProfile", profile.id, "status", `Set ${profile.firstName} ${profile.lastName} to ${profile.status.toLowerCase()}`);
  revalidatePath("/admin/servers");
  revalidatePath(`/admin/servers/${data.profileId}`);
}

export async function loadStarterTemplates() {
  const actorId = await requireAdmin();
  await ensureStarterConfiguration(prisma);
  await audit(actorId, "ServiceTemplate", "starter-configuration", "initialize", "Loaded missing starter roles and service templates");
  revalidatePath("/admin/rota");
  revalidatePath("/admin/servers");
}

function scheduleError(error: unknown) {
  if (error instanceof z.ZodError) return error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`).slice(0, 3).join(" ");
  if (error instanceof SyntaxError) return "The configuration file is not valid JSON.";
  if (error instanceof Prisma.PrismaClientKnownRequestError) return error.code === "P2002" ? "This month or Mass already exists. Refresh the page to open it." : "The change could not be saved. Please try again.";
  return error instanceof Error ? error.message : "The change could not be saved.";
}

function refreshSchedule(rotaId: string, serviceId?: string) {
  for (const path of ["/", "/account", "/account/settings", "/admin/rota", "/admin/rota/new-month", "/admin/calendar", `/admin/rota/${rotaId}`]) revalidatePath(path);
  if (serviceId) {
    revalidatePath(`/admin/services/${serviceId}`);
    revalidatePath(`/volunteer/${serviceId}`);
  }
}

const serviceInputSchema = z.object({ ...massAppearanceSchema.shape, location: z.string().trim().max(120).optional(), name: z.string().trim().min(1).max(inputLimits.massName), date: dateSchema, time: timeSchema, templateId: z.string().min(1) });

export async function createServiceFromTemplate(_previous: { success: boolean; message: string }, formData: FormData) {
  try {
    const actorId = await requireAdmin();
    const data = serviceInputSchema.extend({ rotaId: z.string().min(1) }).parse(Object.fromEntries(formData));
    const service = await prisma.$transaction((tx) => createServiceWithSlots(tx, { rotaId: data.rotaId, name: data.name, location: data.location, templateId: data.templateId, liturgicalColor: data.liturgicalColor, cottaStyle: data.cottaStyle, startsAt: serviceInstant(data.date, data.time) }));
    await audit(actorId, "Service", service.id, "create", `Created service ${service.name}`);
    refreshSchedule(service.rotaId, service.id);
    return { success: true, message: "Mass added.", serviceId: service.id };
  } catch (error) { return { success: false, message: scheduleError(error) }; }
}

export async function editService(_previous: { success: boolean; message: string }, formData: FormData) {
  try {
    const actorId = await requireAdmin();
    const data = serviceInputSchema.extend({ serviceId: z.string().min(1) }).parse(Object.fromEntries(formData));
    const saved = await prisma.$transaction((tx) => updateServiceDetails(tx, { id: data.serviceId, name: data.name, location: data.location, templateId: data.templateId, liturgicalColor: data.liturgicalColor, cottaStyle: data.cottaStyle, startsAt: serviceInstant(data.date, data.time) }, actorId));
    refreshSchedule(saved.rotaId, saved.id);
    return { success: true, message: "Changes saved. Existing assignments have been kept.", serviceId: saved.id };
  } catch (error) { return { success: false, message: scheduleError(error) }; }
}

export async function addMonthlyRota(_previous: { success: boolean; message: string }, formData: FormData) {
  const actorId = await requireAdmin();
  try {
    const raw = String(formData.get("configuration") ?? "");
    const rawServices = String(formData.get("services") ?? "");
    if (raw.length > monthlyLimits.configurationBytes || rawServices.length > monthlyLimits.configurationBytes) throw new Error("The monthly configuration is too large.");
    const initial = buildMonthPlan(JSON.parse(raw));
    const editedRows = z.array(plannedMassSchema).min(1).max(monthlyLimits.editedMasses).parse(JSON.parse(rawServices));
    const configuration = configurationFromRows(initial.configuration, editedRows);
    const plan = buildMonthPlan(configuration);
    const sourceId = `monthly:${configuration.month}`;
    const bounds = monthBounds(configuration.month);
    const name = monthLabel(configuration.month);
    const result = await prisma.$transaction(async (tx) => {
      const existing = await existingMonthlyRota(tx, configuration.month);
      if (existing) return { rota: existing, created: false };
      const templates = await tx.serviceTemplate.findMany({ where: { key: { in: [...new Set(plan.services.map((service) => service.templateKey))] }, isActive: true, requirements: { some: {} } } });
      const byKey = new Map(templates.map((template) => [template.key, template.id]));
      for (const service of plan.services) if (!byKey.has(service.templateKey)) throw new Error(`The Mass form ${service.templateKey} is not available. Load Mass forms first.`);
      const created = await tx.rota.create({ data: { name, startDate: new Date(`${bounds.start}T00:00:00Z`), endDate: new Date(`${bounds.end}T00:00:00Z`), state: "DRAFT", sourceId, createdById: actorId, sourceMetadata: { monthlyConfiguration: JSON.parse(JSON.stringify(configuration)) as Prisma.InputJsonValue } } });
      for (const service of plan.services) await createServiceWithSlots(tx, { rotaId: created.id, name: service.name, startsAt: serviceInstant(service.date, service.time), templateId: byKey.get(service.templateKey)!, liturgicalColor: service.liturgicalColor, cottaStyle: service.cottaStyle, sourceId: `${sourceId}:${service.key}`, sourceMetadata: { ruleId: service.ruleId ?? null, originalDate: service.date } });
      await tx.auditEvent.create({ data: { actorId, entityType: "Rota", entityId: created.id, action: "monthly-create", summary: `Created ${name} with ${plan.services.length} Masses` } });
      return { rota: created, created: true };
    }, { timeout: monthlyLimits.transactionMilliseconds });
    refreshSchedule(result.rota.id);
    return { success: true, message: result.created ? `${plan.services.length} Masses added as a draft.` : "This month already exists. Its Masses and edits have been kept.", rotaId: result.rota.id };
  } catch (error) { return { success: false, message: scheduleError(error) }; }
}

export async function saveMonthEdits(_previous: { success: boolean; message: string }, formData: FormData) {
  const actorId = await requireAdmin();
  try {
    const rotaId = z.string().min(1).parse(formData.get("rotaId"));
    const raw = String(formData.get("changes") ?? "");
    if (raw.length > monthlyLimits.configurationBytes) throw new Error("There are too many changes to save at once.");
    const changes = z.array(serviceInputSchema.extend({ id: z.string().min(1) })).min(1).max(monthlyLimits.editedMasses).parse(JSON.parse(raw));
    if (new Set(changes.map((change) => change.id)).size !== changes.length) throw new Error("The same Mass was edited twice.");
    await prisma.$transaction(async (tx) => {
      const count = await tx.service.count({ where: { id: { in: changes.map((change) => change.id) }, rotaId } });
      if (count !== changes.length) throw new Error("One of these Masses does not belong to this rota. Refresh and try again.");
      for (const change of changes) await updateServiceDetails(tx, { id: change.id, name: change.name, startsAt: serviceInstant(change.date, change.time), templateId: change.templateId }, actorId);
    }, { timeout: monthlyLimits.transactionMilliseconds });
    refreshSchedule(rotaId);
    for (const change of changes) revalidatePath(`/admin/services/${change.id}`);
    return { success: true, message: "Changes saved. Existing assignments have been kept." };
  } catch (error) { return { success: false, message: scheduleError(error) }; }
}

type AssignmentActionState = { success: boolean; message: string };

function assignmentError(error: unknown) {
  if (error instanceof AssignmentValidationError) {
    if (error.serviceId) revalidatePath(`/admin/services/${error.serviceId}`);
    return error.message;
  }
  if (error instanceof z.ZodError) return "Choose a server and try again.";
  console.error("Could not update a serving assignment", error);
  return "The assignment could not be saved. Refresh the page and try again.";
}

function refreshAssignments(serviceId: string, ...profileIds: (string | undefined)[]) {
  revalidatePath(`/volunteer/${serviceId}`);
  revalidatePath("/");
  revalidatePath("/account");
  revalidatePath("/admin/calendar");
  revalidatePath("/admin/rota");
  revalidatePath("/admin/rota/[id]", "page");
  revalidatePath("/admin/servers");
  revalidatePath(`/admin/services/${serviceId}`);
  for (const profileId of new Set(profileIds)) if (profileId) revalidatePath(`/admin/servers/${profileId}`);
}

export async function publishRota(_: { success: boolean; message: string }, formData: FormData) {
  try {
    const actorId = await requireAdmin();
    const rotaId = z.string().min(1).parse(formData.get("rotaId"));
    await prisma.$transaction(async (tx) => {
      const changed = await tx.rota.updateMany({ where: { id: rotaId, state: { in: [...publishableRotaStates] } }, data: { state: "PUBLISHED", publishedById: actorId, publishedAt: new Date() } });
      if (changed.count) {
        await recordPublicationNotice(tx, rotaId);
        await tx.auditEvent.create({ data: { actorId, entityType: "Rota", entityId: rotaId, action: "publish", summary: "Published rota for the parish" } });
      } else {
        const rota = await tx.rota.findUnique({ where: { id: rotaId } });
        if (!rota) throw new Error("This rota no longer exists. Refresh the page.");
        if (rota.state !== "PUBLISHED") throw new Error("This rota is closed and cannot be published.");
      }
    });
    for (const path of ["/", "/account", "/account/settings", "/admin/rota", "/admin/calendar", `/admin/rota/${rotaId}`]) revalidatePath(path);
    return { success: true, message: "Rota published. It is now visible to the parish." };
  } catch (error) { return { success: false, message: scheduleError(error) }; }
}

export async function cancelMass(input: { id: string; revision: string; smsRevision?: string; confirmation: "cancel" }) {
  try {
    const actorId = await requireAdmin();
    const data = z.object({ id: z.string().min(1), revision: z.string().length(64), smsRevision: z.string().length(64).optional(), confirmation: z.literal("cancel") }).parse(input);
    const rotaId = await prisma.$transaction(async tx => {
      const rota = await cancelReviewedMass(tx, actorId, data.id, data.revision);
      if (data.smsRevision) {
        const event = await tx.scheduleNotice.findUniqueOrThrow({ where: { eventKey: "cancel/" + data.id } });
        await queueReviewedTexts(tx, event.id, data.smsRevision);
      }
      return rota;
    });
    refreshSchedule(rotaId, data.id);
    revalidatePath("/admin/servers/[id]", "page");
    return { success: true, message: "Mass cancelled." };
  } catch (error) { return { success: false, message: scheduleError(error) }; }
}

export async function deleteRota(_: { success: boolean; message: string }, formData: FormData) {
  let rotaId: string;
  try {
    const actorId = await requireAdmin();
    const result = await prisma.$transaction((tx) => deleteRotaRecord(tx, actorId, Object.fromEntries(formData)), { timeout: monthlyLimits.transactionMilliseconds });
    rotaId = result.rotaId;
  } catch (error) { return { success: false, message: scheduleError(error) }; }
  refreshSchedule(rotaId);
  revalidatePath("/admin/services/[id]", "page");
  revalidatePath("/volunteer/[id]", "page");
  redirect("/admin/rota?deleted=1");
}

export async function deleteMass(_: { message: string }, formData: FormData) {
  let result: Awaited<ReturnType<typeof deleteMassRecord>>;
  try {
    const actorId = await requireAdmin();
    result = await prisma.$transaction((tx) => deleteMassRecord(tx, actorId, Object.fromEntries(formData)));
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2025") {
      return { message: "This Mass no longer exists. Refresh the page to see the current rota." };
    }
    return { message: scheduleError(error) };
  }
  refreshSchedule(result.rotaId, result.serviceId);
  revalidatePath("/admin/services/[id]", "page");
  revalidatePath("/admin/servers");
  revalidatePath("/admin/servers/[id]", "page");
  if (formData.get("returnTo") === "rota") redirect(`/admin/rota/${encodeURIComponent(result.rotaId)}?massDeleted=1`);
  redirect(adminMassCalendarHref(result.rotaId, parishDateKey(result.startsAt), true));
}

export async function unpublishRota(_: { success: boolean; message: string }, formData: FormData) {
  try {
    const actorId = await requireAdmin();
    const data = z.object({ rotaId: z.string().min(1), publishedAt: z.union([z.iso.datetime(), z.literal("")]) }).parse(Object.fromEntries(formData));
    await prisma.$transaction((tx) => unpublishRotaRecord(tx, actorId, data.rotaId, data.publishedAt ? new Date(data.publishedAt) : null));
    refreshSchedule(data.rotaId);
    revalidatePath("/admin/services/[id]", "page");
    return { success: true, message: "Rota unpublished and returned to Under Review. All Masses and assignments have been kept." };
  } catch (error) { return { success: false, message: scheduleError(error) }; }
}

export async function saveAccountDetails(_: { success: boolean; message: string }, formData: FormData) {
  try {
    await updateUserAccountContact(formData);
    return { success: true, message: "Account saved." };
  } catch (error) { return { success: false, message: scheduleError(error) }; }
}

export async function saveAccountProfileLink(_: { success: boolean; message: string }, formData: FormData) {
  try {
    const data = new FormData();
    data.set("profileId", String(formData.get("profileId") ?? ""));
    data.set("accountId", String(formData.get("accountId") ?? ""));
    await linkAdultProfileAccount(data);
    return { success: true, message: data.get("accountId") ? "Server profile linked." : "Server profile unlinked." };
  } catch (error) { return { success: false, message: scheduleError(error) }; }
}

export async function setMassUnavailability(_: { success: boolean; message: string }, formData: FormData) {
  try {
    const actorId = await requireAccount();
    const data = z.object({ profileId: z.string().min(1), serviceId: z.string().min(1), unavailable: z.enum(["true", "false"]) }).parse(Object.fromEntries(formData));
    await prisma.$transaction((tx) => setServiceUnavailability(tx, actorId, data.profileId, data.serviceId, data.unavailable === "true"));
    for (const path of ["/account", "/account/settings", `/admin/services/${data.serviceId}`, "/admin/calendar"]) revalidatePath(path);
    return { success: true, message: data.unavailable === "true" ? "Marked unavailable for this Mass only." : "Mass-only unavailability removed." };
  } catch (error) { return { success: false, message: scheduleError(error) }; }
}

export async function loadMassUnavailabilityOptions(serviceId: string, profileId: string) {
  const actorId = await requireAccount();
  return withdrawalOptions(prisma, actorId, z.string().min(1).parse(serviceId), z.string().min(1).parse(profileId));
}

export async function confirmMassUnavailabilityAction(_: AssignmentActionState, formData: FormData): Promise<AssignmentActionState> {
  try {
    const actorId = await requireAccount();
    const data = z.object({ profileId: z.string().min(1), serviceId: z.string().min(1), assignmentId: z.string().min(1), replacementProfileId: z.string().optional(), replacementAgreed: z.enum(["true"]).optional() }).parse(Object.fromEntries(formData));
    await prisma.$transaction((tx) => confirmMassUnavailability(tx, actorId, data.profileId, data.serviceId, data.assignmentId, { profileId: data.replacementProfileId || undefined, agreed: data.replacementAgreed === "true" }));
    refreshAssignments(data.serviceId, data.profileId, data.replacementProfileId);
    revalidatePath("/account/settings");
    return { success: true, message: data.replacementProfileId ? "Your agreed replacement is now assigned to this Mass." : "Marked unavailable for this Mass. Contact the scheduler to arrange a replacement." };
  } catch (error) { return { success: false, message: assignmentError(error) }; }
}

export async function loadVolunteerOptions(serviceId: string) {
  const session = await auth();
  const id = z.string().min(1).parse(serviceId);
  if (!session?.user?.id) redirect(volunteerSignInHref(id));
  return volunteerOptions(prisma, session.user.id, id);
}

export async function volunteerForMass(_previous: { success: boolean; message: string }, formData: FormData) {
  try {
    const actorId = await requireAccount();
    const data = z.object({ serviceId: z.string().min(1), slotId: z.string().min(1) }).parse(Object.fromEntries(formData));
    const result = await prisma.$transaction((tx) => volunteerForPosition(tx, actorId, data.serviceId, data.slotId));
    refreshAssignments(result.serviceId, result.profileId);
    return { success: true, message: `You’re now scheduled as ${result.role}.` };
  } catch (error) { return { success: false, message: assignmentError(error) }; }
}

export async function loadWithdrawalOptions(serviceId: string) {
  const session = await auth();
  return withdrawalOptions(prisma, session?.user?.id, z.string().min(1).parse(serviceId));
}

export async function withdrawFromMass(_previous: { success: boolean; message: string }, formData: FormData) {
  try {
    const actorId = await requireAccount();
    const data = z.object({ serviceId: z.string().min(1), assignmentId: z.string().min(1), replacementProfileId: z.string().optional(), replacementAgreed: z.enum(["true"]).optional() }).parse(Object.fromEntries(formData));
    const result = await prisma.$transaction((tx) => withdrawAssignment(tx, actorId, data.serviceId, data.assignmentId, { profileId: data.replacementProfileId || undefined, agreed: data.replacementAgreed === "true" }));
    refreshAssignments(result.serviceId, result.profileId, result.replacementProfileId);
    return { success: true, message: result.replacementName ? `${result.replacementName} is now assigned to your role.` : "Your assignment has been removed. You can undo this on the calendar while the position remains unfilled." };
  } catch (error) { return { success: false, message: assignmentError(error) }; }
}


export async function loadWithdrawalUndoStatus(withdrawalId: string) {
  const session = await auth();
  return withdrawalUndoAvailable(prisma, session?.user?.id, z.string().min(1).parse(withdrawalId));
}

export async function undoMassWithdrawal(_previous: { success: boolean; message: string }, formData: FormData) {
  try {
    const actorId = await requireAccount();
    const withdrawalId = z.string().min(1).parse(formData.get("withdrawalId"));
    const result = await prisma.$transaction((tx) => undoWithdrawal(tx, actorId, withdrawalId));
    refreshAssignments(result.serviceId, result.profileId);
    return { success: true, message: "Your serving assignment has been restored." };
  } catch (error) { return { success: false, message: assignmentError(error) }; }
}


const torchbearerCountSchema = z.enum([String(standardTorchbearerCount), String(extendedTorchbearerCount)]);

const massPageChangesSchema = z.object({
  smsRevision: z.string().length(64).optional(),
  serviceId: z.string().min(1),
  appearance: massAppearanceSchema.required().optional(),
  details: serviceInputSchema.omit({ liturgicalColor: true, cottaStyle: true }).optional(),
  pair: z.object({
    expectedCount: torchbearerCountSchema,
    targetCount: torchbearerCountSchema,
    extraAssignments: z.array(z.object({ id: z.string(), profileId: z.string() })).max(torchbearerPairSize),
  }).optional(),
  assignments: z.array(z.object({
    slotId: z.string().min(1),
    expectedProfileId: z.string().nullable(),
    profileId: z.string().nullable(),
  })),
});

export async function saveMassPage(_: AssignmentActionState, formData: FormData): Promise<AssignmentActionState> {
  try {
    const actorId = await requireAdmin();
    const data = massPageChangesSchema.parse(JSON.parse(String(formData.get("changes") ?? "")));
    const { serviceId, assignments, pair, details, appearance } = data;
    const result = await prisma.$transaction(async (tx) => {
      await lockMass(tx, serviceId);
      const service = await tx.service.findUniqueOrThrow({ where: { id: serviceId }, include: {
        slots: { include: { assignment: true, requirement: { select: { role: { select: { abbreviation: true } } } } } },
      } });
      const extraSlots = service.slots.filter((slot) => slot.slotNumber > standardTorchbearerCount && slot.requirement.role.abbreviation === "TB");
      const extraAssignments = extraSlots.flatMap(({ assignment }) => assignment ? [assignment] : []);
      if (pair) {
        if (details && details.templateId !== service.templateId) throw new Error("Save the new Mass form before changing its torchbearer positions.");
        if (extraAssignments.length !== pair.extraAssignments.length || extraAssignments.some((assignment) =>
          !pair.extraAssignments.some((expected) => expected.id === assignment.id && expected.profileId === assignment.profileId))) {
          throw new Error("The extra torchbearer assignments have changed. Refresh this Mass and review them.");
        }
        await changeTorchbearerPair(tx, actorId, serviceId, Number(pair.expectedCount), Number(pair.targetCount), pair.extraAssignments.map(({ id }) => id));
      }
      const opened = pair && Number(pair.targetCount) === extendedTorchbearerCount
        ? await tx.positionSlot.findMany({ where: { serviceId, slotNumber: { gt: standardTorchbearerCount }, requirement: { role: { abbreviation: "TB" } } } })
        : [];
      const changes = assignments.map((change) => {
        const added = opened.find((slot) => change.slotId === `new-torchbearer-${slot.slotNumber}`);
        const slot = added ?? service.slots.find((slot) => slot.id === change.slotId);
        const previous = added ? null : service.slots.find((old) => old.id === slot?.id)?.assignment?.profileId ?? null;
        if (!slot || slot.state === "CANCELLED" || previous !== change.expectedProfileId ||
          (pair && Number(pair.targetCount) === standardTorchbearerCount && extraSlots.some((extra) => extra.id === slot.id))) {
          throw new Error("A position or assignment changed while you were editing. Refresh this Mass and review your changes.");
        }
        return { ...change, slotId: slot.id };
      });
      if (new Set(changes.map(({ slotId }) => slotId)).size !== changes.length) throw new Error("A position was edited twice.");

      // Release people moving between positions before validating the new assignments.
      const destinations = new Set(changes.map(({ profileId }) => profileId).filter(Boolean));
      for (const change of changes) {
        if (!change.profileId || (change.expectedProfileId && destinations.has(change.expectedProfileId))) {
          await clearPositionAssignment(tx, change.slotId, actorId);
        }
      }
      if (details) {
        if (details.templateId !== service.templateId && changes.some(({ profileId }) => profileId)) {
          throw new Error("Save the new Mass form before assigning its positions.");
        }
        await updateServiceDetails(tx, { ...details, ...appearance, id: serviceId, startsAt: serviceInstant(details.date, details.time) }, actorId, data.smsRevision);
      } else if (appearance) {
        await updateServiceAppearance(tx, { ...appearance, id: serviceId }, actorId);
      }
      for (const change of changes) {
        if (!change.profileId) continue;
        const saved = await savePositionAssignment(tx, change.slotId, change.profileId, actorId);
        await tx.auditEvent.create({ data: {
          actorId, entityType: "Assignment", entityId: saved.assignment.id,
          action: saved.slotHadAssignment ? "update" : "create", summary: "Saved server assignment from the Mass editor",
        } });
      }
      return { rotaId: service.rotaId, profileIds: [
        ...changes.flatMap(({ profileId, expectedProfileId }) => [profileId ?? undefined, expectedProfileId ?? undefined]),
        ...extraAssignments.map(({ profileId }) => profileId),
      ] };
    });
    refreshSchedule(result.rotaId, serviceId);
    refreshAssignments(serviceId, ...result.profileIds);
    return { success: true, message: "Mass changes saved." };
  } catch (error) {
    return { success: false, message: error instanceof AssignmentValidationError ? assignmentError(error) : scheduleError(error) };
  }
}

export async function importCalendarFile(formData: FormData) {
  try {
    const actorId = await requireAdmin();
    const file = formData.get("calendar");
    if (!(file instanceof File) || !file.size) throw new Error("Choose a calendar JSON file.");
    if (!file.name.toLowerCase().endsWith(".json")) throw new Error("Choose a file ending in .json.");
    if (file.size > calendarUploadLimits.maxBytes) throw new Error(`Choose a JSON file smaller than ${calendarUploadLimits.sizeLabel}.`);
    const contents = await file.text();
    const fingerprint = createHash("sha256").update(contents).digest("hex");
    const dryRun = formData.get("intent") !== "import";
    if (!dryRun && formData.get("fingerprint") !== fingerprint) throw new Error("The file changed. Review the calendar again before importing.");
    const result = await importCalendar(prisma, JSON.parse(contents), dryRun, actorId);
    if (!dryRun) {
      for (const month of result.months) if (month.id) refreshSchedule(month.id);
      revalidatePath("/admin/services/[id]", "page");
      revalidatePath("/volunteer/[id]", "page");
    }
    return { success: true, completed: !dryRun, message: "", fingerprint,
      massCount: result.massCount, months: result.months.map(({ name, massCount, reimport, id }) => ({ name, massCount, reimport, id })) };
  } catch (error) {
    return { success: false, completed: false, message: scheduleError(error), fingerprint: "", massCount: 0, months: [] };
  }
}
