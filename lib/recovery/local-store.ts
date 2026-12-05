// Recovery Engine — local checkpoint persistence using IndexedDB.
// Keeps the latest checkpoint for the current device session, plus a small
// recent history. Local checkpoints survive page reloads and browser restarts.
// Never stores passwords, tokens, or sensitive form data.
//
// This module only runs in the browser.

import type { RecoveryCheckpointV1 } from "./types";

const DB_NAME = "unpause_recovery";
const STORE_NAME = "checkpoints";
const DB_VERSION = 1;

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = (e) => {
      const db = (e.target as IDBOpenDBRequest).result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: "checkpointId" });
        store.createIndex("capturedAt", "capturedAt");
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveLocalCheckpoint(checkpoint: RecoveryCheckpointV1): Promise<void> {
  try {
    const db = await openDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).put(checkpoint);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch (err) {
    // The local copy is the only guaranteed recovery copy when offline. Let
    // capture report the failure instead of claiming a save that did not occur.
    console.warn("[recovery] Could not save local checkpoint:", err);
    throw err;
  }
}

export async function getLocalCheckpoints(userId?: string): Promise<RecoveryCheckpointV1[]> {
  try {
    const db = await openDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const req = tx.objectStore(STORE_NAME).index("capturedAt").getAll();
      req.onsuccess = () => {
        const checkpoints = (req.result as RecoveryCheckpointV1[]).reverse();
        resolve(userId ? checkpoints.filter((checkpoint) => checkpoint.userId === userId) : checkpoints);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

export async function getLatestLocalCheckpoint(): Promise<RecoveryCheckpointV1 | null> {
  const all = await getLocalCheckpoints();
  return all[0] ?? null;
}

export async function markLocalCheckpointSynced(
  checkpointId: string,
  revision: number,
  synchronizedAt: string,
  acknowledgedCaptureAt: string,
  status: "synced" | "conflict" = "synced",
  serverCheckpointId = checkpointId,
): Promise<void> {
  try {
    const db = await openDb();
    const tx = db.transaction(STORE_NAME, "readwrite");
    const store = tx.objectStore(STORE_NAME);
    const request = store.get(checkpointId);
    request.onsuccess = () => {
      const checkpoint = request.result as RecoveryCheckpointV1 | undefined;
      // A newer capture may have replaced the same stable workspace key while
      // this request was in flight. Never mark that newer local context synced
      // when the server acknowledged an older payload.
      if (checkpoint && checkpoint.capturedAt === acknowledgedCaptureAt) {
        if (serverCheckpointId !== checkpointId) store.delete(checkpointId);
        store.put({ ...checkpoint, checkpointId: serverCheckpointId, revision, synchronizedAt, status });
      }
    };
    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // The server copy is authoritative; a local bookkeeping failure is safe.
  }
}

export async function clearOldLocalCheckpoints(keepCount = 5): Promise<void> {
  try {
    const db = await openDb();
    const all: RecoveryCheckpointV1[] = await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const req = tx.objectStore(STORE_NAME).index("capturedAt").getAll();
      req.onsuccess = () => resolve((req.result as RecoveryCheckpointV1[]).reverse());
      req.onerror = () => reject(req.error);
    });
    // Unsynchronized entries are the only copy of offline work and must never
    // be evicted by local history cleanup. Apply the retention limit only to
    // checkpoints already acknowledged by the server.
    const synchronized = all.filter((checkpoint) => checkpoint.synchronizedAt);
    const toDelete = synchronized.slice(keepCount);
    if (!toDelete.length) return;
    const tx = db.transaction(STORE_NAME, "readwrite");
    for (const cp of toDelete) tx.objectStore(STORE_NAME).delete(cp.checkpointId);
    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Non-critical.
  }
}
