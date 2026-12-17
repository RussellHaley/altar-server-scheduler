import assert from "node:assert/strict";
import { test } from "node:test";
import { schedulerChatFailureMessage } from "./scheduler-chat/telemetry";

test("Scheduling Assistant distinguishes provider quota, access, and outages", () => {
  assert.match(schedulerChatFailureMessage({ reason: "provider_http_error", providerStatus: 429 }), /rate-limiting/);
  assert.match(schedulerChatFailureMessage({ reason: "provider_http_error", providerStatus: 401 }), /credentials/);
  assert.match(schedulerChatFailureMessage({ reason: "provider_http_error", providerStatus: 503 }), /server error/);
});

test("Scheduling Assistant gives different next steps for malformed replies and scheduler storage failures", () => {
  assert.match(schedulerChatFailureMessage({ reason: "invalid_tool_json" }), /one Mass/);
  assert.match(schedulerChatFailureMessage({ reason: "scheduler_lookup_failed" }), /couldn’t read the schedule/);
  assert.match(schedulerChatFailureMessage({ reason: "history_storage_failed" }), /Reopen the chat/);
});
