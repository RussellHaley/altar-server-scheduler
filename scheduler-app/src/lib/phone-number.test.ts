import assert from "node:assert/strict";
import test from "node:test";
import { formatPhoneNumber } from "./phone-number";

test("Canadian phone display accepts pasted digits and common punctuation", () => {
  for (const number of ["2505550123", "250-555-0123", "1 250 555 0123", " (250) 555-0123 "]) assert.equal(formatPhoneNumber(number), "(250) 555-0123");
  assert.equal(formatPhoneNumber("(250) 555-0123"), "(250) 555-0123");
});
test("international display preserves the country code", () => {
  assert.equal(formatPhoneNumber("+12505550123"), "+1 250 555 0123");
  assert.equal(formatPhoneNumber("+442079460958"), "+44 20 7946 0958");
  assert.equal(formatPhoneNumber("011442079460958"), "+44 20 7946 0958");
});
test("formatting preserves extensions and does not exceed the existing storage limit", () => {
  assert.equal(formatPhoneNumber("2505550123 x42"), "(250) 555-0123 ext. 42");
  const extended = "2505550123 x12345678901234567890123456";
  assert.equal(formatPhoneNumber(extended), extended);
});
test("blank, incomplete and non-phone entries are not silently stripped or rewritten", () => {
  assert.equal(formatPhoneNumber("   "), "");
  for (const text of ["250", "250-555", "+44", "Call 2505550123", "2505550123 or 2505550124", "not a phone number"]) assert.equal(formatPhoneNumber(text), text);
});
