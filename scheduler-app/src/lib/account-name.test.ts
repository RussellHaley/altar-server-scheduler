import assert from "node:assert/strict";
import test from "node:test";
import { accountName, accountNameMissing } from "./account-name";

test("invitation creators use a saved personal name instead of a role or development label", () => {
  const account = { displayName: "Development Administrator", email: "admin@example.test" };
  assert.equal(accountName(account), "admin@example.test");
  assert.equal(accountName({ ...account, adultProfile: { firstName: "Mary", lastName: "Jones" } }), "Mary Jones");
  assert.equal(accountName({ ...account, authUser: { name: "Robert Jones" } }), "Robert Jones");
  assert.equal(accountName({ ...account, displayName: "Bob Jones", authUser: { name: "Robert Jones" } }), "Bob Jones");
});
test("a missing name uses the accurate email fallback, without guessing a name", () => {
  for (const displayName of ["", "Administrator", "Bootstrap Administrator", "Development Administrator", "admin@example.test"]) {
    assert.equal(accountNameMissing(displayName, "admin@example.test"), true);
    assert.equal(accountName({ displayName, email: "admin@example.test" }), "admin@example.test");
  }
  assert.equal(accountNameMissing("Mary Jones", "admin@example.test"), false);
});
