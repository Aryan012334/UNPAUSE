// Recovery Engine unit tests.
// Tests schema validation, sensitive key exclusion, size rejection,
// and checkpoint lifecycle.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { validateCheckpointInput, MAX_CONTEXT_BYTES } from "../lib/recovery/schema";
import type { RecoveryCheckpointInput } from "../lib/recovery/schema";
import { guessDeviceClass } from "../lib/recovery/device-session";

process.env.UNPAUSE_DATA_DIR = mkdtempSync(join(tmpdir(), "unpause-recovery-"));
const { id, one, run } = await import("../lib/db");
const { createWorkspace } = await import("../lib/seed");
const { upsertCheckpoint, getCheckpoint, resolveCheckpoint } = await import("../lib/recovery/checkpoint-service");
const { checkPageAccess, validateForRestore } = await import("../lib/recovery/permissions");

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

test("workspace mismatch is rejected", () => {
  const bad = { ...validCheckpoint, context: { ...validCheckpoint.context, workspaceId: "a0000009-0000-4000-8000-000000000009" } };
  assert.equal(validateCheckpointInput(bad).ok, false);
});

test("stale device contexts become a retained conflict branch that can be resolved", async () => {
  const userId = id();
  await run("INSERT INTO users(id,subject,name,email) VALUES(?,?,?,?)", userId, userId, "Recovery", "recovery@example.test");
  const user = { id: userId, name: "Recovery", email: "recovery@example.test", groups: [], isAdmin: false, disabled: 0, created_at: "" } as never;
  const workspaceId = await createWorkspace(userId, "Recovery workspace");
  const stamp = new Date().toISOString();
  const checkpoint = (deviceSessionId: string, checkpointId: string, baseRevision: number, route: string): RecoveryCheckpointInput => ({
    ...validCheckpoint,
    checkpointId,
    workspaceId,
    deviceSessionId,
    capturedAt: stamp,
    baseRevision,
    context: { route, workspaceId },
  });
  const aId = "a1000001-0000-4000-8000-000000000001";
  const bId = "a1000002-0000-4000-8000-000000000002";
  const first = await upsertCheckpoint(userId, checkpoint("device-a", aId, 0, "/?tab=home"));
  assert.deepEqual({ status: first.status, revision: first.revision }, { status: "synced", revision: 1 });
  const branch = await upsertCheckpoint(userId, checkpoint("device-b", bId, 0, "/?tab=projects"));
  assert.equal(branch.status, "conflict");
  const untouchedHead = await getCheckpoint(userId, aId);
  assert.equal(untouchedHead?.context.route, "/?tab=home");
  const resolved = await resolveCheckpoint(userId, branch.checkpointId);
  assert.equal(resolved?.revision, 2);
  const next = await upsertCheckpoint(userId, checkpoint("device-b", bId, 2, "/?tab=projects&panel=open"));
  assert.deepEqual({ status: next.status, revision: next.revision }, { status: "synced", revision: 3 });
  const retry = await upsertCheckpoint(userId, checkpoint("device-b", bId, 2, "/?tab=projects&panel=open"));
  assert.deepEqual({ status: retry.status, revision: retry.revision }, { status: "synced", revision: 3 });
});

test("restore permission checks reject pages in private spaces without a page grant", async () => {
  const userId = id();
  const otherId = id();
  const memberId = id();
  await run("INSERT INTO users(id,subject,name,email) VALUES(?,?,?,?)", userId, userId, "Member", "member@example.test");
  await run("INSERT INTO users(id,subject,name,email) VALUES(?,?,?,?)", otherId, otherId, "Private owner", "private-owner@example.test");
  await run("INSERT INTO users(id,subject,name,email) VALUES(?,?,?,?)", memberId, memberId, "Workspace member", "workspace-member@example.test");
  const workspaceId = await createWorkspace(userId, "Private recovery workspace");
  await run("INSERT INTO members(workspace_id,user_id,role) VALUES(?,?,'viewer')", workspaceId, memberId);
  const spaceId = id();
  const pageId = id();
  await run("INSERT INTO spaces(id,workspace_id,name,icon,visibility,owner_id) VALUES(?,?,?,'folder','private',?)", spaceId, workspaceId, "Private", otherId);
  await run("INSERT INTO pages(id,workspace_id,space_id,title,kind,created_by) VALUES(?,?,?,?,'document',?)", pageId, workspaceId, spaceId, "Private page", otherId);
  const identity = { id: memberId, name: "Workspace member", email: "workspace-member@example.test", groups: [], isAdmin: false, disabled: 0, created_at: "" } as never;
  assert.equal(await checkPageAccess(identity, pageId, workspaceId), false);

  const teamSpace = await one<{ id: string }>("SELECT id FROM spaces WHERE workspace_id=? AND visibility='team' LIMIT 1", workspaceId);
  assert.ok(teamSpace);
  const databaseId = id();
  const rowId = id();
  await run("INSERT INTO pages(id,workspace_id,space_id,title,kind,created_by) VALUES(?,?,?,?,'database',?)", databaseId, workspaceId, teamSpace.id, "Shared database", userId);
  await run("INSERT INTO rows(id,page_id,cells,created_by,access) VALUES(?,?, '{}',?,'private')", rowId, databaseId, otherId);
  const checkpoint = {
    ...validCheckpoint,
    workspaceId,
    context: {
      route: `/workspace/${workspaceId}#${rowId}`,
      workspaceId,
      pageId: databaseId,
      databaseId,
      selectedRecordId: rowId,
      panels: { detail: "open" },
    },
  } as never;
  const candidate = await validateForRestore(identity, checkpoint);
  assert.equal(candidate.pageAccessible, true);
  assert.equal(candidate.checkpoint.context.selectedRecordId, undefined);
  assert.equal(candidate.checkpoint.context.panels, undefined);
  assert.equal(candidate.checkpoint.context.route, `/workspace/${workspaceId}`);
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

test("nested secret-shaped keys are rejected", () => {
  const bad = {
    ...validCheckpoint,
    context: { ...validCheckpoint.context, temporaryState: { auth: { access_token: "private" } } },
  };
  assert.equal(validateCheckpointInput(bad).ok, false);
});

test("overly deep nested context is rejected", () => {
  let temporaryState: unknown = "value";
  for (let i = 0; i < 30; i++) temporaryState = { nested: temporaryState };
  const result = validateCheckpointInput({ ...validCheckpoint, context: { ...validCheckpoint.context, temporaryState } });
  assert.equal(result.ok, false);
  if (!result.ok) assert.ok(result.error.includes("nesting"));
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
