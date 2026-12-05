import { test } from "node:test";
import assert from "node:assert/strict";
import { MAX_CONTEXT_BYTES, validateCheckpointInput } from "../lib/recovery/schema";
import { MAX_EDITOR_DRAFT_BYTES, snapshotEditorDraft } from "../lib/recovery/editor-draft";
import { buildCheckpoint } from "../lib/recovery/capture";

const userId = "a0000000-0000-4000-8000-000000000001";
const workspaceId = "a0000000-0000-4000-8000-000000000002";
const context = { route: "/", workspaceId };

test("editor snapshots preserve valid TipTap document JSON", () => {
  const input = { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "unsaved words" }] }] };
  const result = snapshotEditorDraft(input);
  assert.deepEqual(result, { editorDraft: input, editorDraftOmitted: false });
});

test("oversized editor snapshots are omitted without truncation", () => {
  const input = { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "x".repeat(MAX_EDITOR_DRAFT_BYTES) }] }] };
  const result = snapshotEditorDraft(input);
  assert.deepEqual(result, { editorDraftOmitted: true });
  assert.equal(result.editorDraft, undefined);
});

test("checkpoint schema accepts a normal multi-block editor draft", () => {
  const editorDraft = {
    type: "doc",
    content: Array.from({ length: 250 }, (_, index) => ({
      type: "paragraph",
      content: [{ type: "text", text: `Recovered paragraph ${index}` }],
    })),
  };
  const checkpoint = {
    schemaVersion: 1,
    checkpointId: "a0000000-0000-4000-8000-000000000003",
    workspaceId,
    deviceSessionId: "editor-test-device",
    capturedAt: new Date().toISOString(),
    context: { ...context, pageId: "a0000000-0000-4000-8000-000000000004", editorDraft },
    metadata: { deviceClass: "desktop", source: "automatic" },
  };
  const result = validateCheckpointInput(checkpoint);
  assert.equal(result.ok, true);
});

test("checkpoint schema rejects oversized or secret-bearing editor drafts", () => {
  const base = {
    schemaVersion: 1 as const,
    checkpointId: "a0000000-0000-4000-8000-000000000005",
    workspaceId,
    deviceSessionId: "editor-test-device",
    capturedAt: new Date().toISOString(),
    context,
    metadata: { source: "automatic" as const },
  };
  const oversized = {
    ...base,
    context: { ...context, editorDraft: { type: "doc", content: [{ text: "x".repeat(MAX_CONTEXT_BYTES) }] } },
  };
  const oversizedResult = validateCheckpointInput(oversized);
  assert.equal(oversizedResult.ok, false);
  const secret = {
    ...base,
    context: { ...context, editorDraft: { type: "doc", content: [], attrs: { password: "should-not-sync" } } },
  };
  assert.equal(validateCheckpointInput(secret).ok, false);
});

test("manual checkpoints get distinct IDs while automatic checkpoints keep a stable device slot", () => {
  const values = new Map<string, string>();
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => values.set(key, value),
    },
  });
  try {
    const automaticA = buildCheckpoint(userId, context, "automatic");
    const automaticB = buildCheckpoint(userId, context, "automatic");
    const manualA = buildCheckpoint(userId, context, "manual");
    const manualB = buildCheckpoint(userId, context, "manual");
    assert.equal(automaticA.checkpointId, automaticB.checkpointId);
    assert.notEqual(manualA.checkpointId, manualB.checkpointId);
  } finally {
    if (descriptor) Object.defineProperty(globalThis, "localStorage", descriptor);
    else delete (globalThis as { localStorage?: unknown }).localStorage;
  }
});
