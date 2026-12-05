// Recovery Engine unit tests.
// Tests schema validation, sensitive key exclusion, size rejection,
// and checkpoint lifecycle.
import { test } from "node:test";
import assert from "node:assert/strict";
import { validateCheckpointInput, MAX_CONTEXT_BYTES } from "../lib/recovery/schema";
import type { RecoveryCheckpointInput } from "../lib/recovery/schema";
import { guessDeviceClass } from "../lib/recovery/device-session";

const validCheckpoint: RecoveryCheckpointInput = {
  schemaVersion: 1,
  checkpointId: "a0000001-0000-4000-8000-000000000001",
  workspaceId: "a0000002-0000-4000-8000-000000000002",
  deviceSessionId: "test-device-session",
  capturedAt: new Date().toISOString(),
  context: {
    route: "/workspace/a0000002-0000-4000-8000-000000000002",
    workspaceId: "a0000002-0000-4000-8000-000000000002",
    pageId: "a0000003-0000-4000-8000-000000000003",
    scroll: { x: 0, y: 320 },
  },
  metadata: {
    deviceLabel: "Test Laptop",
    deviceClass: "desktop",
    source: "manual",
  },
};

test("valid checkpoint passes schema validation", () => {
  const result = validateCheckpointInput(validCheckpoint);
  assert.equal(result.ok, true);
  if (result.ok) {
    assert.equal(result.data.schemaVersion, 1);
    assert.equal(result.data.context.workspaceId, "a0000002-0000-4000-8000-000000000002");
  }
});

test("missing required field fails validation", () => {
  const bad = { ...validCheckpoint, checkpointId: undefined };
  const result = validateCheckpointInput(bad);
  assert.equal(result.ok, false);
});

test("invalid schemaVersion fails", () => {
  const bad = { ...validCheckpoint, schemaVersion: 2 };
  const result = validateCheckpointInput(bad);
  assert.equal(result.ok, false);
});

test("invalid workspaceId (not UUID) fails", () => {
  const bad = { ...validCheckpoint, workspaceId: "not-a-uuid" };
  const result = validateCheckpointInput(bad);
  assert.equal(result.ok, false);
});

test("oversized checkpoint is rejected", () => {
  const bigContext = { ...validCheckpoint.context, temporaryState: "x".repeat(MAX_CONTEXT_BYTES) };
  const big = { ...validCheckpoint, context: bigContext };
  const result = validateCheckpointInput(big);
  assert.equal(result.ok, false);
  if (!result.ok) assert.ok(result.error.includes("exceeds maximum size"));
});

test("forbidden key 'password' in context is rejected", () => {
  const bad = {
    ...validCheckpoint,
    context: { ...validCheckpoint.context, password: "supersecret" },
  };
  const result = validateCheckpointInput(bad);
  assert.equal(result.ok, false);
  if (!result.ok) assert.ok(result.error.includes("Forbidden field"));
});

test("forbidden key 'token' in context is rejected", () => {
  const bad = {
    ...validCheckpoint,
    context: { ...validCheckpoint.context, token: "access-token-value" },
  };
  const result = validateCheckpointInput(bad);
  assert.equal(result.ok, false);
});

test("forbidden key 'accessToken' in context is rejected", () => {
  const bad = {
    ...validCheckpoint,
    context: { ...validCheckpoint.context, accessToken: "some-token" },
  };
  const result = validateCheckpointInput(bad);
  assert.equal(result.ok, false);
});

test("null input fails validation", () => {
  const result = validateCheckpointInput(null);
  assert.equal(result.ok, false);
});

test("string input fails validation", () => {
  const result = validateCheckpointInput("not-an-object");
  assert.equal(result.ok, false);
});

test("optional fields are accepted when present", () => {
  const cp = {
    ...validCheckpoint,
    context: {
      ...validCheckpoint.context,
      databaseId: "b0000004-0000-4000-8000-000000000004",
      viewId: "b0000005-0000-4000-8000-000000000005",
      selectedRecordId: "b0000006-0000-4000-8000-000000000006",
      filters: { status: "In Progress" },
      sorting: [{ field: "due", direction: "asc" }],
      panels: { detail: "open" },
    },
    baseRevision: 3,
  };
  const result = validateCheckpointInput(cp);
  assert.equal(result.ok, true);
});

test("draftReferences with too many items fails", () => {
  const cp = {
    ...validCheckpoint,
    context: {
      ...validCheckpoint.context,
      draftReferences: Array.from({ length: 25 }, (_, i) => `c${String(i).padStart(7, "0")}-0000-4000-8000-${String(i).padStart(12, "0")}`),
    },
  };
  const result = validateCheckpointInput(cp);
  assert.equal(result.ok, false);
});

test("draftReferences with valid count passes", () => {
  const cp = {
    ...validCheckpoint,
    context: {
      ...validCheckpoint.context,
      draftReferences: ["d0000007-0000-4000-8000-000000000007"],
    },
  };
  const result = validateCheckpointInput(cp);
  assert.equal(result.ok, true);
});

test("guessDeviceClass — desktop UA", () => {
  assert.equal(guessDeviceClass("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/120"), "desktop");
});

test("guessDeviceClass — phone UA", () => {
  assert.equal(guessDeviceClass("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0) Mobile/15E148"), "phone");
});

test("guessDeviceClass — tablet UA", () => {
  assert.equal(guessDeviceClass("Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15"), "tablet");
});

test("guessDeviceClass — unknown UA", () => {
  assert.equal(guessDeviceClass(null), "unknown");
  assert.equal(guessDeviceClass(undefined), "unknown");
  assert.equal(guessDeviceClass(""), "unknown");
});
