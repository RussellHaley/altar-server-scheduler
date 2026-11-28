import assert from "node:assert/strict";
import test from "node:test";
import { googleSignInConfigured, localInvitationLoginEnabled } from "./sign-in-configuration";
import { developmentLoginEmails } from "./development-login";

test("Google sign-in requires a client ID and secret, excluding placeholders", () => {
  for (const environment of [{}, { AUTH_GOOGLE_ID: "" }, { AUTH_GOOGLE_ID: "placeholder", AUTH_GOOGLE_SECRET: "placeholder" }, { AUTH_GOOGLE_ID: "123.apps.googleusercontent.com", AUTH_GOOGLE_SECRET: "replace-me" }, { AUTH_GOOGLE_ID: "123.apps.googleusercontent.com" }]) assert.equal(googleSignInConfigured(environment), false);
  assert.equal(googleSignInConfigured({ AUTH_GOOGLE_ID: "123.apps.googleusercontent.com", AUTH_GOOGLE_SECRET: "GOCSPX-fixture-value" }), true);
});

test("local invitation and existing-account login require explicitly enabled local mode", () => {
  assert.equal(localInvitationLoginEnabled({ APP_ENV: "local", AUTH_DEV_MODE: "true", NODE_ENV: "development" }), true);
  for (const environment of [{}, { APP_ENV: "local" }, { APP_ENV: "local", AUTH_DEV_MODE: "false" }, { APP_ENV: "staging", AUTH_DEV_MODE: "true" }, { APP_ENV: "production", AUTH_DEV_MODE: "true" }, { APP_ENV: "local", AUTH_DEV_MODE: "true", NODE_ENV: "production" }]) assert.equal(localInvitationLoginEnabled(environment), false);
});

test("production runtime disables configured development identities even with a local APP_ENV", () => {
  assert.deepEqual(developmentLoginEmails({ APP_ENV: "local", NODE_ENV: "production", AUTH_DEV_MODE: "true", AUTH_DEV_EMAIL: "admin@example.test" }), []);
});
