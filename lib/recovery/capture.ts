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
  let id = localStorage.getItem(DEVICE_SESSION_KEY);
  if (!id) {
    // Use the browser's crypto.randomUUID (polyfilled by uuid-polyfill.ts).
    id = (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function")
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    localStorage.setItem(DEVICE_SESSION_KEY, id);
  }
  return id;
}

// --- State ---
let lastCapturedContext: string | null = null;
let debounceTimer: ReturnType<typeof setTimeout> | null = null;
let syncTimer: ReturnType<typeof setTimeout> | null = null;
let retryDelayMs = 2000;
let currentStatus: CheckpointStatus = "local";
let lastRevision = 0;
let activeEditorPosition: { pageId: string; anchor: number; head: number } | null = null;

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
  const id = typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`;

  return {
    schemaVersion: 1,
    checkpointId: id,
    userId,
    workspaceId: context.workspaceId,
    deviceSessionId: deviceSession,
    capturedAt: new Date().toISOString(),
    revision: lastRevision + 1,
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
): Promise<void> {
  // Dirty check: skip if context is unchanged.
  const contextStr = JSON.stringify(context);
  if (contextStr === lastCapturedContext) return;
  lastCapturedContext = contextStr;

  const checkpoint = buildCheckpoint(userId, context, source);
  setStatus("local");

  await saveLocalCheckpoint(checkpoint);
  await clearOldLocalCheckpoints(5);

  // Schedule background sync.
  scheduleSync();
}

// Debounced capture: coalesces rapid changes into a single capture.
export function scheduleCapture(
  userId: string,
  getContext: () => RecoveryContext,
  delayMs = 2000,
): void {
  if (debounceTimer) clearTimeout(debounceTimer);
  debounceTimer = setTimeout(() => {
    void captureCheckpoint(userId, getContext(), "automatic");
  }, delayMs);
}

// Immediate capture (manual save or navigation event).
export async function captureNow(
  userId: string,
  context: RecoveryContext,
  source: RecoveryCheckpointV1["metadata"]["source"] = "manual",
): Promise<void> {
  if (debounceTimer) clearTimeout(debounceTimer);
  await captureCheckpoint(userId, context, source);
}

// --- Sync ---
function scheduleSync() {
  if (syncTimer) clearTimeout(syncTimer);
  // Sync after a short delay to batch multiple rapid saves.
  syncTimer = setTimeout(() => {
    // A newer capture may have replaced this timer; flush every local-first
    // checkpoint so offline work is not stranded behind the newest one.
    void syncPendingCheckpoints();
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
      const data = await res.json() as { revision?: number; synchronizedAt?: string };
      lastRevision = data.revision ?? lastRevision + 1;
      await markLocalCheckpointSynced(checkpoint.checkpointId, lastRevision, data.synchronizedAt ?? new Date().toISOString());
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
export async function syncPendingCheckpoints(): Promise<void> {
  if (typeof navigator === "undefined" || !navigator.onLine) return;
  const pending = (await getLocalCheckpoints()).filter((checkpoint) => !checkpoint.synchronizedAt);
  for (const checkpoint of pending) {
    if (!(await syncCheckpoint(checkpoint))) break;
  }
}

export function getCurrentStatus(): CheckpointStatus {
  return currentStatus;
}
