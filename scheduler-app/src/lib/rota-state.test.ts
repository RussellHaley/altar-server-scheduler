import assert from "node:assert/strict";
import test from "node:test";
import { canDeleteRota, canEditRota, canPublishRota, rotaStateInfo } from "./rota-state";

test("draft-like states remain administrator-only until publication", () => {
  for (const state of ["DRAFT", "GENERATED", "UNDER_REVIEW"]) {
    assert.ok(canPublishRota(state)); assert.ok(canEditRota(state));
    assert.match(rotaStateInfo(state).description, /Only administrators can see/i);
  }
});
test("published visibility distinguishes public Mass times from signed-in serving assignments", () => {
  const info = rotaStateInfo("PUBLISHED");
  assert.match(info.description, /Mass dates and times are visible to everyone/);
  assert.match(info.description, /Signed-in parish users can view serving assignments/);
  assert.equal(canPublishRota("PUBLISHED"), false); assert.equal(canEditRota("PUBLISHED"), true);
});
test("closed rotas cannot be edited or republished and are hidden from parish schedules", () => {
  for (const state of ["ARCHIVED", "CANCELLED", "REPLACED"]) {
    assert.equal(canEditRota(state), false); assert.equal(canPublishRota(state), false);
    assert.match(rotaStateInfo(state).description, /hidden from the parish calendar and server schedules/);
  }
});

test("known rota states support administrator-confirmed deletion", () => {
  for (const state of ["DRAFT", "GENERATED", "UNDER_REVIEW", "PUBLISHED", "ARCHIVED", "CANCELLED", "REPLACED"]) assert.equal(canDeleteRota(state), true);
  assert.equal(canDeleteRota("UNKNOWN"), false);
});
