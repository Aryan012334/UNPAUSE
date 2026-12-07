import assert from "node:assert/strict";
import test from "node:test";
import { checkpointAvailabilityCursor, encodeRecoveryEvent } from "../lib/recovery/events";
import type { CheckpointSummary } from "../lib/recovery/types";

const summary: CheckpointSummary = {
  checkpointId: "private-checkpoint-id",
  workspaceId: "private-workspace-id",
  deviceSessionId: "private-device-id",
  capturedAt: "2026-12-06T12:00:00.000Z",
  synchronizedAt: "2026-12-06T12:00:01.000Z",
  revision: 2,
  status: "synced",
  route: "/workspace/page",
  pageId: "private-page-id",
};

test("availability cursor changes only when checkpoint availability metadata changes", () => {
  const before = checkpointAvailabilityCursor([summary]);
  assert.equal(checkpointAvailabilityCursor([{ ...summary }]), before);
  assert.notEqual(checkpointAvailabilityCursor([{ ...summary, revision: 3 }]), before);
  assert.notEqual(checkpointAvailabilityCursor([]), before);
});

test("availability event frames contain no checkpoint, workspace, device, page, or context data", () => {
  for (const type of ["ready", "changed", "revoked"] as const) {
    const frame = encodeRecoveryEvent(type);
    assert.equal(frame, `data: {"type":"${type}"}\n\n`);
    assert.doesNotMatch(frame, /private-|workspaceId|deviceSessionId|pageId|route|context/);
  }
});
