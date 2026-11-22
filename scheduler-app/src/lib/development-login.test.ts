import assert from "node:assert/strict";
import test from "node:test";
import { developmentLoginEmails } from "./development-login";

test("production disables development login even when explicitly enabled", () => {
  assert.deepEqual(developmentLoginEmails({ APP_ENV: "production", AUTH_DEV_MODE: "true", AUTH_DEV_EMAIL: "admin@example.test", AUTH_DEV_EMAILS: "family@example.test" }), []);
});

test("development login must be explicitly enabled", () => {
  for (const mode of [undefined, "false"]) {
    assert.deepEqual(developmentLoginEmails({ APP_ENV: "local", AUTH_DEV_MODE: mode, AUTH_DEV_EMAIL: "admin@example.test" }), []);
  }
});

test("only explicitly configured emails are allowed, normalized and deduplicated", () => {
  assert.deepEqual(developmentLoginEmails({ APP_ENV: "local", AUTH_DEV_MODE: "true", AUTH_DEV_EMAIL: " Admin@Example.Test ", AUTH_DEV_EMAILS: " FAMILY@example.test,admin@example.test, ,server@example.test" }), ["admin@example.test", "family@example.test", "server@example.test"]);
  assert.deepEqual(developmentLoginEmails({ APP_ENV: "local", AUTH_DEV_MODE: "true" }), []);
});
