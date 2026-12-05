// Recovery Engine — context capture and checkpoint lifecycle (browser).
// Integrates with existing navigation and workspace state to build a
// typed checkpoint without duplicating stored content.
//
// Design principles:
// - Debounce rapid state changes.
// - Capture on important navigation events.
// - Never block UI or store sensitive data.
// - Use a dirty flag to avoid re-capturing identical state.

import type { RecoveryCheckpointV1, RecoveryContext } from "./types";
import type { CheckpointStatus } from "./types";
export type { CheckpointStatus };
import { saveLocalCheckpoint, clearOldLocalCheckpoints, getLocalCheckpoints, markLocalCheckpointSynced } from "./local-store";
import { DEVICE_SESSION_KEY } from "./device-session";

// --- Device session ID ---
// Generated once per browser/device, persisted in localStorage.
function getDeviceSessionId(): string {
  if (typeof localStorage === "undefined") return "unknown";
  try {
    let id = localStorage.getItem(DEVICE_SESSION_KEY);
    if (!id) {
      id = (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function")
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
      localStorage.setItem(DEVICE_SESSION_KEY, id);
    }
    return id;
  } catch {
    return typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  }
}

// --- State ---
let lastCapturedContext: string | null = null;
let debounceTimer: ReturnType<typeof setTimeout> | null = null;
let syncTimer: ReturnType<typeof setTimeout> | null = null;
let retryDelayMs = 2000;
let currentStatus: CheckpointStatus = "local";
let activeEditorPosition: { pageId: string; anchor: number; head: number } | null = null;

function newCheckpointId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") return crypto.randomUUID();
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (character) => {
    const random = Math.floor(Math.random() * 16);
    return (character === "x" ? random : (random & 0x3) | 0x8).toString(16);
  });
}

function checkpointIdFor(userId: string, workspaceId: string, source: RecoveryCheckpointV1["metadata"]["source"]): string {
  // Manual captures represent distinct timeline entries (for example the
  // pre-restore state), while automatic captures update the device/workspace
  // slot and remain naturally idempotent.
  if (source === "manual") {
    return newCheckpointId();
  }
  const key = `unpause:recovery:checkpoint:${userId}:${workspaceId}`;
  try {
    const existing = localStorage.getItem(key);
    if (existing && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(existing)) return existing;
    const id = newCheckpointId();
    localStorage.setItem(key, id);
    return id;
  } catch {
    return newCheckpointId();
  }
}

function baseRevisionFor(userId: string, workspaceId: string): number {
  try {
    const value = Number(localStorage.getItem(`unpause:recovery:base:${userId}:${workspaceId}`) ?? 0);
    return Number.isSafeInteger(value) && value >= 0 ? value : 0;
  } catch {
    return 0;
  }
}

export function setRecoveryBaseRevision(userId: string, workspaceId: string, revision: number): void {
  if (!Number.isSafeInteger(revision) || revision < 0) return;
  try {
    localStorage.setItem(`unpause:recovery:base:${userId}:${workspaceId}`, String(revision));
  } catch {}
}

export function setActiveEditorPosition(position: { pageId: string; anchor: number; head: number }): void {
  activeEditorPosition = position;
}

export function editorPositionFor(pageId: string | null): { pageId: string; anchor: number; head: number } | undefined {
  return pageId && activeEditorPosition?.pageId === pageId ? activeEditorPosition : undefined;
}

// Listeners for status changes (e.g. the sync indicator component).
type StatusListener = (status: CheckpointStatus) => void;
const statusListeners: Set<StatusListener> = new Set();

export function onCheckpointStatusChange(listener: StatusListener): () => void {
  statusListeners.add(listener);
  listener(currentStatus);
  return () => statusListeners.delete(listener);
}

function setStatus(status: CheckpointStatus) {
  if (currentStatus === status) return;
  currentStatus = status;
  for (const l of statusListeners) l(status);
}

// --- Capture ---
// Build a checkpoint from the current application context.
// Caller provides the context fields they know about; the capture module
// stamps the metadata and device info.
export function buildCheckpoint(
  userId: string,
  context: RecoveryContext,
  source: RecoveryCheckpointV1["metadata"]["source"] = "automatic",
): RecoveryCheckpointV1 {
  const deviceSession = getDeviceSessionId();
  const appVersion: string | undefined = (typeof window !== "undefined" && (window as { __NEXT_DATA__?: { buildId?: string } }).__NEXT_DATA__?.buildId) || undefined;
  return {
    schemaVersion: 1,
    checkpointId: checkpointIdFor(userId, context.workspaceId, source),
    userId,
    workspaceId: context.workspaceId,
    deviceSessionId: deviceSession,
    capturedAt: new Date().toISOString(),
    baseRevision: baseRevisionFor(userId, context.workspaceId),
    revision: baseRevisionFor(userId, context.workspaceId) + 1,
    context,
    metadata: {
      deviceLabel: undefined, // user can set this in settings
      deviceClass: guessMobileClass(),
      appVersion,
      source,
    },
  };
}

function guessMobileClass(): RecoveryCheckpointV1["metadata"]["deviceClass"] {
  if (typeof navigator === "undefined") return "unknown";
  const ua = navigator.userAgent.toLowerCase();
  if (/ipad|tablet/.test(ua)) return "tablet";
  if (/mobile|android|iphone/.test(ua)) return "phone";
  return "desktop";
}

// Save the checkpoint locally and schedule a server sync.
export async function captureCheckpoint(
  userId: string,
  context: RecoveryContext,
  source: RecoveryCheckpointV1["metadata"]["source"] = "automatic",
): Promise<RecoveryCheckpointV1 | null> {
  // Dirty check: skip if context is unchanged.
  const contextStr = JSON.stringify(context);
  if (contextStr === lastCapturedContext && source !== "manual") return null;

  const checkpoint = buildCheckpoint(userId, context, source);
  setStatus("local");

  try {
    await saveLocalCheckpoint(checkpoint);
  } catch (error) {
    setStatus("sync_failed");
    throw error;
  }
  lastCapturedContext = contextStr;
  await clearOldLocalCheckpoints(5);

  // Schedule background sync.
  scheduleSync(userId);
  return checkpoint;
}

// Debounced capture: coalesces rapid changes into a single capture.
export function scheduleCapture(
  userId: string,
  getContext: () => RecoveryContext | null,
  delayMs = 2000,
): void {
  if (debounceTimer) clearTimeout(debounceTimer);
  debounceTimer = setTimeout(() => {
    const context = getContext();
    if (context) void captureCheckpoint(userId, context, "automatic").catch((error) => {
      console.warn("[recovery] Automatic local capture failed:", error);
    });
  }, delayMs);
}

// Immediate capture (manual save or navigation event).
export async function captureNow(
  userId: string,
  context: RecoveryContext,
  source: RecoveryCheckpointV1["metadata"]["source"] = "manual",
): Promise<RecoveryCheckpointV1> {
  if (debounceTimer) clearTimeout(debounceTimer);
  const checkpoint = await captureCheckpoint(userId, context, source);
  if (!checkpoint) throw new Error("Checkpoint capture did not produce a new local checkpoint.");
  return checkpoint;
}

// --- Sync ---
function scheduleSync(userId: string) {
  if (syncTimer) clearTimeout(syncTimer);
  // Sync after a short delay to batch multiple rapid saves.
  syncTimer = setTimeout(() => {
    // A newer capture may have replaced this timer; flush every local-first
    // checkpoint so offline work is not stranded behind the newest one.
    void syncPendingCheckpoints(userId);
  }, 3000);
}

export async function syncCheckpoint(checkpoint: RecoveryCheckpointV1): Promise<boolean> {
  if (!navigator.onLine) {
    setStatus("local");
    return false;
  }

  setStatus("syncing");
  try {
    const res = await fetch("/api/recovery/checkpoints", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(checkpoint),
    });

    if (res.ok) {
      const data = await res.json() as { checkpointId?: string; revision?: number; synchronizedAt?: string; status?: "synced" | "conflict" };
      const revision = data.revision ?? checkpoint.revision;
      await markLocalCheckpointSynced(
        checkpoint.checkpointId,
        revision,
        data.synchronizedAt ?? new Date().toISOString(),
        checkpoint.capturedAt,
        data.status === "conflict" ? "conflict" : "synced",
        data.checkpointId ?? checkpoint.checkpointId,
      );
      if (data.status === "conflict") {
        setStatus("conflict");
        // The server accepted and retained this branch. Keep flushing other
        // pending checkpoints; a conflict is not a transport failure.
        retryDelayMs = 2000;
        return true;
      }
      setRecoveryBaseRevision(checkpoint.userId, checkpoint.workspaceId, revision);
      retryDelayMs = 2000;
      setStatus("synced");
      return true;
    } else {
      console.warn("[recovery] Sync failed:", res.status);
      setStatus("sync_failed");
      if (res.status === 429 || res.status >= 500) retryCheckpoint(checkpoint);
      return false;
    }
  } catch (err) {
    console.warn("[recovery] Sync error:", err);
    setStatus("sync_failed");
    retryCheckpoint(checkpoint);
    return false;
  }
}

function retryCheckpoint(checkpoint: RecoveryCheckpointV1): void {
  if (syncTimer) clearTimeout(syncTimer);
  syncTimer = setTimeout(() => void syncCheckpoint(checkpoint), retryDelayMs);
  retryDelayMs = Math.min(60_000, retryDelayMs * 2);
}

// Flush the latest local-first checkpoints after connectivity returns.
export async function syncPendingCheckpoints(userId: string): Promise<void> {
  if (typeof navigator === "undefined" || !navigator.onLine) return;
  const pending = (await getLocalCheckpoints(userId)).filter((checkpoint) => !checkpoint.synchronizedAt);
  for (const checkpoint of pending) {
    if (!(await syncCheckpoint(checkpoint))) break;
  }
}

export function getCurrentStatus(): CheckpointStatus {
  return currentStatus;
}
