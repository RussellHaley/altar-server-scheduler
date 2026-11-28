import assert from "node:assert/strict";
import test from "node:test";
import { invitationStatus } from "./enrollment-policy";
import { isInvitationUsable } from "./enrollment";

const now = new Date("2026-11-21T12:00:00Z");
test("invitation display and acceptance agree at the exact expiry boundary", () => {
  for (const [offset, expected] of [[-1, "Expired"], [0, "Expired"], [1, "Pending"]] as const) {
    const invitation = { expiresAt: new Date(now.getTime() + offset), usedAt: null, cancelledAt: null };
    assert.equal(invitationStatus(invitation, now), expected);
    assert.equal(isInvitationUsable(invitation, now), expected === "Pending");
  }
});
test("consumed, cancelled and invalid-expiry invitations cannot become usable", () => {
  const base = { expiresAt: new Date("2026-11-30T12:00:00Z"), usedAt: null, cancelledAt: null };
  for (const invitation of [{ ...base, usedAt: now }, { ...base, cancelledAt: now }, { ...base, usedAt: now, cancelledAt: now }, { ...base, expiresAt: new Date(NaN) }]) assert.equal(isInvitationUsable(invitation, now), false);
  assert.equal(invitationStatus({ ...base, usedAt: now, cancelledAt: now }, now), "Used");
});
