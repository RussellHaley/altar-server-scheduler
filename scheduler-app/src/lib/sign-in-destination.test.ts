import assert from "node:assert/strict";
import test from "node:test";
import { signInDestination, volunteerSignInHref } from "./sign-in-destination";

test("sign-in retains a Mass volunteering destination", () => {
  assert.equal(signInDestination("/volunteer/cm123_ABC-456"), "/volunteer/cm123_ABC-456");
  const href = new URL(volunteerSignInHref("cm123"), "https://parish.example");
  assert.equal(signInDestination(href.searchParams.get("returnTo")), "/volunteer/cm123");
});

test("untrusted sign-in destinations fall back to the serving schedule", () => {
  for (const value of [undefined, null, [], "", "https://other.example/volunteer/cm123", "//other.example", "/\\other.example", "/admin", "/volunteer/../admin", "/volunteer/%2fother", "/volunteer/id?next=bad", "/volunteer/id#fragment", "/volunteer/", `/volunteer/${"a".repeat(129)}`, "/volunteer/id\n"]) assert.equal(signInDestination(value), "/account");
});
