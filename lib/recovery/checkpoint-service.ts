// Recovery Engine — server-side checkpoint persistence and retrieval.
// All operations require an authenticated userId derived from the session;
// client-supplied userIds are never trusted.
import { randomUUID } from "node:crypto";
import { all, one, run, transaction } from "@/lib/db";
import type { CheckpointSummary, RecoveryCheckpointV1, CheckpointStatus } from "./types";
import { validateCheckpointInput, type RecoveryCheckpointInput } from "./schema";
import { guessDeviceClass } from "./device-session";

// Maximum server-side checkpoints retained per user. Older ones are pruned.
const MAX_CHECKPOINTS_PER_USER = 20;

// --- DB row shape ---
interface CheckpointRow {
  id: string;
  user_id: string;
  workspace_id: string | null;
  device_session_id: string;
  schema_version: number;
  revision: number;
  base_revision: number | null;
  context_json: string;
  captured_at: number;
  synchronized_at: number | null;
  status: string;
  source: string;
  device_label: string | null;
  device_class: string | null;
  app_version: string | null;
  created_at: number;
}

function rowToFull(row: CheckpointRow): RecoveryCheckpointV1 {
  const ctx = JSON.parse(row.context_json) as RecoveryCheckpointV1["context"];
  return {
    schemaVersion: 1,
    checkpointId: row.id,
    userId: row.user_id,
    workspaceId: row.workspace_id ?? ctx.workspaceId,
    deviceSessionId: row.device_session_id,
    capturedAt: new Date(row.captured_at).toISOString(),
    synchronizedAt: row.synchronized_at ? new Date(row.synchronized_at).toISOString() : undefined,
    baseRevision: row.base_revision ?? undefined,
    revision: row.revision,
    status: row.status as CheckpointStatus,
    context: ctx,
    metadata: {
      deviceLabel: row.device_label ?? undefined,
      deviceClass: (row.device_class as RecoveryCheckpointV1["metadata"]["deviceClass"]) ?? undefined,
      appVersion: row.app_version ?? undefined,
      source: (row.source as RecoveryCheckpointV1["metadata"]["source"]) ?? undefined,
    },
  };
}

function rowToSummary(row: CheckpointRow): CheckpointSummary {
  const ctx = JSON.parse(row.context_json) as { route: string; pageId?: string };
  return {
    checkpointId: row.id,
    workspaceId: row.workspace_id ?? "",
    deviceSessionId: row.device_session_id,
    deviceLabel: row.device_label ?? undefined,
    deviceClass: (row.device_class as CheckpointSummary["deviceClass"]) ?? undefined,
    capturedAt: new Date(row.captured_at).toISOString(),
    synchronizedAt: row.synchronized_at ? new Date(row.synchronized_at).toISOString() : undefined,
    revision: row.revision,
    status: row.status as CheckpointStatus,
    route: ctx.route,
    pageId: ctx.pageId,
  };
}

// Save or update a checkpoint for the authenticated user.
// Returns { ok: true, revision, synchronized_at } or throws.
export async function upsertCheckpoint(
  userId: string,
  input: RecoveryCheckpointInput,
  userAgent?: string | null,
): Promise<{ checkpointId: string; revision: number; synchronizedAt: string; status: "synced" | "conflict" }> {
  const validation = validateCheckpointInput(input);
  if (!validation.ok) throw new Error(`Invalid checkpoint: ${validation.error}`);

  const now = Date.now();
  const deviceClass = input.metadata.deviceClass ?? guessDeviceClass(userAgent);
  const synchronizedAt = now;
  const contextJson = JSON.stringify(input.context);
  let result: { checkpointId: string; revision: number; status: "synced" | "conflict" } = {
    checkpointId: input.checkpointId,
    revision: 1,
    status: "synced",
  };

  await transaction(async () => {
    const existing = await one<{ id: string; revision: number; user_id: string; device_session_id: string; context_json: string; captured_at: number; status: string; base_revision: number | null }>(
      "SELECT id,revision,user_id,device_session_id,context_json,captured_at,status,base_revision FROM recovery_checkpoints WHERE id=?",
      input.checkpointId,
    );
    if (existing && existing.user_id !== userId) throw new Error("Forbidden");

    const priorConflict = await one<{ id: string; revision: number }>(
      `SELECT id,revision FROM recovery_checkpoints
       WHERE user_id=? AND workspace_id=? AND device_session_id=? AND status='conflict'
         AND captured_at=? AND context_json=? ORDER BY created_at DESC LIMIT 1`,
      userId,
      input.workspaceId,
      input.deviceSessionId,
      new Date(input.capturedAt).getTime(),
      contextJson,
    );
    if (priorConflict) {
      result = { checkpointId: priorConflict.id, revision: priorConflict.revision, status: "conflict" };
      return;
    }

    // A retry after the server committed but its response was lost is safe.
    const capturedAt = new Date(input.capturedAt).getTime();
    if (existing && existing.device_session_id === input.deviceSessionId && existing.context_json === contextJson && existing.captured_at === capturedAt) {
      result = { checkpointId: existing.id, revision: existing.revision, status: existing.status === "conflict" ? "conflict" : "synced" };
      return;
    }

    const head = await lockWorkspaceHead(userId, input.workspaceId);
    const headRevision = head?.revision ?? 0;
    const expectedRevision = input.baseRevision ?? existing?.base_revision ?? (existing ? headRevision : 0);
    const collision = !!existing && existing.device_session_id !== input.deviceSessionId;
    const conflict = collision || expectedRevision !== headRevision;
    const checkpointId = conflict && existing ? randomUUID() : input.checkpointId;
    const revision = headRevision + 1;

    if (conflict) {
      await run(
        `INSERT INTO recovery_checkpoints(
          id,user_id,workspace_id,device_session_id,schema_version,revision,
          base_revision,context_json,captured_at,synchronized_at,status,source,
          device_label,device_class,app_version,created_at
        ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
        checkpointId,
        userId,
        input.workspaceId,
        input.deviceSessionId,
        1,
        revision,
        expectedRevision,
        contextJson,
        capturedAt,
        synchronizedAt,
        "conflict",
        input.metadata.source ?? "automatic",
        input.metadata.deviceLabel ?? null,
        deviceClass,
        input.metadata.appVersion ?? null,
        now,
      );
      result = { checkpointId, revision, status: "conflict" };
    } else if (existing) {
      await run(
        `UPDATE recovery_checkpoints SET context_json=?,captured_at=?,synchronized_at=?,
         status='synced',base_revision=?,revision=?,device_label=?,device_class=?,app_version=?,source=?
         WHERE id=? AND user_id=? AND device_session_id=?`,
        contextJson,
        capturedAt,
        synchronizedAt,
        headRevision,
        revision,
        input.metadata.deviceLabel ?? null,
        deviceClass,
        input.metadata.appVersion ?? null,
        input.metadata.source ?? "automatic",
        input.checkpointId,
        userId,
        input.deviceSessionId,
      );
      await advanceWorkspaceHead(userId, input.workspaceId, headRevision, revision, input.checkpointId);
      result = { checkpointId: input.checkpointId, revision, status: "synced" };
    } else {
      await run(
        `INSERT INTO recovery_checkpoints(
          id, user_id, workspace_id, device_session_id, schema_version, revision,
          base_revision, context_json, captured_at, synchronized_at, status, source,
          device_label, device_class, app_version, created_at
        ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
        input.checkpointId,
        userId,
        input.workspaceId,
        input.deviceSessionId,
        1,
        revision,
        headRevision,
        contextJson,
        capturedAt,
        synchronizedAt,
        "synced",
        input.metadata.source ?? "automatic",
        input.metadata.deviceLabel ?? null,
        deviceClass,
        input.metadata.appVersion ?? null,
        now,
      );
      await advanceWorkspaceHead(userId, input.workspaceId, headRevision, revision, input.checkpointId);
      result = { checkpointId: input.checkpointId, revision, status: "synced" };
    }
    await pruneOldCheckpoints(userId);
  });

  return {
    ...result,
    synchronizedAt: new Date(synchronizedAt).toISOString(),
  };
}

// Promote the user's chosen conflict branch. The previously synchronized head
// remains in history so choosing a version never destroys the other context.
export async function resolveCheckpoint(userId: string, checkpointId: string): Promise<{ revision: number; synchronizedAt: string } | null> {
  const now = Date.now();
  return await transaction(async () => {
    const selected = await one<{ user_id: string; workspace_id: string | null; status: string }>(
      "SELECT user_id,workspace_id,status FROM recovery_checkpoints WHERE id=?",
      checkpointId,
    );
    if (!selected || selected.user_id !== userId || !selected.workspace_id || selected.status !== "conflict") return null;
    const head = await lockWorkspaceHead(userId, selected.workspace_id);
    const revision = (head?.revision ?? 0) + 1;
    const updated = await run(
      `UPDATE recovery_checkpoints SET status='synced',base_revision=?,revision=?,captured_at=?,synchronized_at=?
       WHERE id=? AND user_id=? AND status='conflict'`,
      head?.revision ?? 0,
      revision,
      now,
      now,
      checkpointId,
      userId,
    );
    if (updated.changes !== 1) return null;
    await advanceWorkspaceHead(userId, selected.workspace_id, head?.revision ?? 0, revision, checkpointId);
    return { revision, synchronizedAt: new Date(now).toISOString() };
  });
}

async function lockWorkspaceHead(userId: string, workspaceId: string): Promise<{ revision: number; checkpoint_id: string | null } | undefined> {
  await run(
    `INSERT INTO recovery_checkpoint_heads(user_id,workspace_id,revision,checkpoint_id)
     VALUES(?,?,0,NULL) ON CONFLICT(user_id,workspace_id) DO NOTHING`,
    userId,
    workspaceId,
  );
  // The no-op update takes a row lock in PostgreSQL and serializes writers
  // alongside SQLite's immediate transaction lock.
  await run(
    "UPDATE recovery_checkpoint_heads SET revision=revision WHERE user_id=? AND workspace_id=?",
    userId,
    workspaceId,
  );
  return await one<{ revision: number; checkpoint_id: string | null }>(
    "SELECT revision,checkpoint_id FROM recovery_checkpoint_heads WHERE user_id=? AND workspace_id=?",
    userId,
    workspaceId,
  );
}

async function advanceWorkspaceHead(userId: string, workspaceId: string, baseRevision: number, revision: number, checkpointId: string): Promise<void> {
  const updated = await run(
    `UPDATE recovery_checkpoint_heads SET revision=?,checkpoint_id=?
     WHERE user_id=? AND workspace_id=? AND revision=?`,
    revision,
    checkpointId,
    userId,
    workspaceId,
    baseRevision,
  );
  if (updated.changes !== 1) throw new Error("Checkpoint revision changed during synchronization");
}

// Prune old checkpoints for a user, keeping only the most recent N.
async function pruneOldCheckpoints(userId: string) {
  const rows = await all<{ id: string }>(
    // Unresolved conflict branches are user work, not ordinary history. Keep
    // them until the user resolves or deletes them explicitly.
    "SELECT id FROM recovery_checkpoints WHERE user_id=? AND status<>'conflict' ORDER BY captured_at DESC",
    userId,
  );
  const toDelete = rows.slice(MAX_CHECKPOINTS_PER_USER);
  for (const row of toDelete) {
    await run("DELETE FROM recovery_checkpoints WHERE id=? AND user_id=?", row.id, userId);
  }
}

// List recent synchronized checkpoints for the user (summaries, no drafts).
export async function listCheckpoints(
  userId: string,
  limit = 10,
): Promise<CheckpointSummary[]> {
  const rows = await all<CheckpointRow>(
    `SELECT * FROM recovery_checkpoints
     WHERE user_id=? AND status IN ('synced','conflict')
       AND EXISTS (SELECT 1 FROM members m WHERE m.user_id=? AND m.workspace_id=recovery_checkpoints.workspace_id)
     ORDER BY captured_at DESC LIMIT ?`,
    userId,
    userId,
    Math.min(limit, 50),
  );
  return rows.map(rowToSummary);
}

// Retrieve the full checkpoint — only the owning user may read it.
export async function getCheckpoint(
  userId: string,
  checkpointId: string,
): Promise<RecoveryCheckpointV1 | null> {
  const row = await one<CheckpointRow>(
    "SELECT * FROM recovery_checkpoints WHERE id=? AND user_id=?",
    checkpointId,
    userId,
  );
  return row ? rowToFull(row) : null;
}

// Get the latest synchronized checkpoint for a user (most recent captured_at).
export async function getLatestCheckpoint(userId: string): Promise<RecoveryCheckpointV1 | null> {
  const row = await one<CheckpointRow>(
    `SELECT * FROM recovery_checkpoints
     WHERE user_id=? AND status IN ('synced','conflict')
       AND EXISTS (SELECT 1 FROM members m WHERE m.user_id=? AND m.workspace_id=recovery_checkpoints.workspace_id)
     ORDER BY synchronized_at DESC,captured_at DESC LIMIT 1`,
    userId,
    userId,
  );
  return row ? rowToFull(row) : null;
}

// Delete a checkpoint — only the owning user may delete their own.
export async function deleteCheckpoint(userId: string, checkpointId: string): Promise<boolean> {
  const existing = await one<{ id: string }>(
    "SELECT id FROM recovery_checkpoints WHERE id=? AND user_id=?",
    checkpointId,
    userId,
  );
  if (!existing) return false;
  await run("DELETE FROM recovery_checkpoints WHERE id=? AND user_id=?", checkpointId, userId);
  return true;
}

// Record that a checkpoint was successfully used to restore a session.
// Keeps an audit note in a lightweight way (updates the row).
export async function recordRestoreEvent(userId: string, checkpointId: string): Promise<void> {
  // For now we just touch the row; a dedicated restore_events table can be
  // added later if analytics are needed.
  await run(
    "UPDATE recovery_checkpoints SET app_version=COALESCE(app_version,'') WHERE id=? AND user_id=?",
    checkpointId,
    userId,
  );
}
