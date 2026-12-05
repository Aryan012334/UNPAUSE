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
    // Storage quota or init failure: log but do not break the app.
    console.warn("[recovery] Could not save local checkpoint:", err);
  }
}

export async function getLocalCheckpoints(): Promise<RecoveryCheckpointV1[]> {
  try {
    const db = await openDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const req = tx.objectStore(STORE_NAME).index("capturedAt").getAll();
      req.onsuccess = () => resolve((req.result as RecoveryCheckpointV1[]).reverse());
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

export async function markLocalCheckpointSynced(checkpointId: string, revision: number, synchronizedAt: string): Promise<void> {
  try {
    const db = await openDb();
    const tx = db.transaction(STORE_NAME, "readwrite");
    const store = tx.objectStore(STORE_NAME);
    const request = store.get(checkpointId);
    request.onsuccess = () => {
      const checkpoint = request.result as RecoveryCheckpointV1 | undefined;
      if (checkpoint) store.put({ ...checkpoint, revision, synchronizedAt });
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
    const toDelete = all.slice(keepCount);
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
