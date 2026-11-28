import { invitationStatus } from "./enrollment-policy";
import { millisecondsPerDay } from "./time-units";
import { createHash, randomBytes } from "crypto";

const enrollmentTokenBytes = 32;

export function createEnrollmentToken() {
  return randomBytes(enrollmentTokenBytes).toString("base64url");
}

export function hashEnrollmentToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export function addDays(date: Date, days: number) {
  return new Date(date.getTime() + days * millisecondsPerDay);
}

export function isInvitationUsable(invitation: { usedAt: Date | null; cancelledAt: Date | null; expiresAt: Date }, now = new Date()) {
  return invitationStatus(invitation, now) === "Pending";
}
