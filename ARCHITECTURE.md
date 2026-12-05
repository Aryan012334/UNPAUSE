# UNPAUSE — Architecture

This document describes the actual implemented architecture of the running UNPAUSE application.

---

## High-level system diagram

```
┌─────────────────────────────────────────────────────────────────┐
│  Browser / Device A                                             │
│  ┌──────────────┐   ┌──────────────┐   ┌────────────────────┐  │
│  │ Workspace UI │   │  Recovery    │   │  IndexedDB (local) │  │
│  │  (React/Yjs) │──▶│  Capture     │──▶│  checkpoint store  │  │
│  └──────────────┘   └──────┬───────┘   └────────────────────┘  │
│                            │ POST /api/recovery/checkpoints      │
└────────────────────────────┼────────────────────────────────────┘
                             │ (authenticated, online only)
                             ▼
┌─────────────────────────────────────────────────────────────────┐
│  UNPAUSE Server (Next.js 16, Node.js ≥ 24)                     │
│  ┌────────────────────────────────────────────────────────────┐ │
│  │  API: /api/recovery/checkpoints                            │ │
│  │  - Auth check (session cookie)                             │ │
│  │  - Zod validation                                          │ │
│  │  - Size guard (64 KB max)                                  │ │
│  │  - Forbidden key check                                     │ │
│  │  - Upsert with revision counter                            │ │
│  │  - Prune old checkpoints (max 20 per user)                 │ │
│  └───────────────────────┬────────────────────────────────────┘ │
│                          │                                       │
│  ┌───────────────────────▼────────────────────────────────────┐ │
│  │  Database: recovery_checkpoints (schema 146)               │ │
│  │  SQLite (default) · PostgreSQL (optional)                  │ │
│  │  Private per user_id · Indexed by user+workspace+time      │ │
│  └───────────────────────┬────────────────────────────────────┘ │
└──────────────────────────┼──────────────────────────────────────┘
                           │ GET /api/recovery/checkpoints/latest
                           ▼
┌─────────────────────────────────────────────────────────────────┐
│  Browser / Device B                                             │
│  ┌──────────────┐   ┌──────────────────────────────────────┐   │
│  │  Resume      │◀──│  Permission revalidation              │   │
│  │  Panel       │   │  - Workspace membership check         │   │
│  └──────┬───────┘   │  - Page access check                 │   │
│         │           │  - Skipped fields reported            │   │
│         ▼           └──────────────────────────────────────┘   │
│  ┌──────────────┐                                               │
│  │  Restored    │                                               │
│  │  Workspace   │                                               │
│  └──────────────┘                                               │
└─────────────────────────────────────────────────────────────────┘
```

---

## Frontend / runtime architecture

**Framework:** Next.js 16 App Router, Turbopack by default.

**Key patterns:**
- Server Components for data-heavy pages (workspace bootstrap, metadata).
- Client Components (`"use client"`) for interactive UI, editors, real-time collaboration.
- Route handlers under `app/api/[...path]/route.ts` — a single catch-all that dispatches to `handler.ts` files to avoid per-route bundle duplication.
- `app/page.tsx` — central auth/routing hub: anonymous visitors without special params get the UNPAUSE landing page; visitors with invite/setup params get the sign-in form; authenticated users get the workspace.

**Editor:** Tiptap 3 with Yjs for CRDT-based collaborative editing.

---

## Database / storage architecture

**Default:** SQLite via Node.js built-in `node:sqlite` (synchronous API wrapped in an async adapter).  
**Optional:** PostgreSQL (`DATABASE_URL` environment variable).

**Schema version:** 146  
**Migration:** `migrate()` function in `lib/db.ts`, runs at startup, additive only.

### Recovery Engine schema (schema 146)

```sql
CREATE TABLE recovery_checkpoints (
  id                TEXT PRIMARY KEY,
  user_id           TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  workspace_id      TEXT,
  device_session_id TEXT NOT NULL,
  schema_version    INTEGER NOT NULL DEFAULT 1,
  revision          INTEGER NOT NULL DEFAULT 1,
  base_revision     INTEGER,
  context_json      TEXT NOT NULL,       -- validated JSON, max 64 KB
  captured_at       INTEGER NOT NULL,    -- Unix ms UTC
  synchronized_at   INTEGER,             -- set after server ack
  status            TEXT NOT NULL DEFAULT 'local',  -- local|synced|conflict
  source            TEXT NOT NULL DEFAULT 'automatic',
  device_label      TEXT,
  device_class      TEXT,
  app_version       TEXT,
  created_at        INTEGER NOT NULL DEFAULT 0
);
-- Indexes for efficient per-user queries
CREATE INDEX recovery_checkpoints_user ON recovery_checkpoints(user_id, captured_at DESC);
CREATE INDEX recovery_checkpoints_device ON recovery_checkpoints(user_id, device_session_id, captured_at DESC);
CREATE INDEX recovery_checkpoints_workspace ON recovery_checkpoints(user_id, workspace_id, captured_at DESC);
```

---

## Authentication and permission boundary

**Session:** HTTP-only cookie, server-validated on every request.  
**User ID:** Always derived from the authenticated session — never from request body.  
**Recovery API:** Every endpoint requires authentication. `currentUser()` is called first.  
**Permission revalidation:** At restore time (not just capture time), workspace membership and page access are re-checked via `lib/recovery/permissions.ts`.  
**IDOR protection:** Checkpoint IDs are always combined with `user_id` in queries. Cross-user access returns 404.

---

## Offline queue architecture

The inherited offline queue (`lib/offline-*.ts`) handles content mutations (document edits, database record changes) independently of the Recovery Engine. The Recovery Engine:

- Does **not** duplicate the offline queue.
- Uses its own IndexedDB store (`lib/recovery/local-store.ts`) for context snapshots only.
- References existing content by ID — never clones content.
- Marks checkpoints `local` until server acknowledgement, `synced` after.

---

## Recovery context lifecycle

```
User navigates / changes state
         │
         ▼ (debounced, 2s)
lib/recovery/capture.ts: captureCheckpoint()
         │
         ├──▶ saveLocalCheckpoint() → IndexedDB (always)
         │
         └──▶ scheduleSync() → 3s delay
                    │
                    ▼ (if online)
         POST /api/recovery/checkpoints
                    │
                    ├── Auth check
                    ├── Zod validation (schema + size + forbidden keys)
                    ├── DB upsert with revision+1
                    ├── Prune to max 20 per user
                    └── Return { checkpointId, revision, synchronizedAt }
                              │
                              ▼
                    setStatus("synced") → SyncIndicator updates
```

---

## Device / session model

**Device session ID:** A UUID generated once per browser/device, stored in `localStorage` under `unpause_device_session`. Not a stable fingerprint — can be cleared by the user.

**Device class:** Inferred from user-agent (`desktop | tablet | phone | unknown`). Optional label is user-editable.

**Privacy:** No unnecessary device data is persisted. Device session IDs are per-user-session, not cross-account.

---

## Checkpoint persistence model

| Field | Type | Notes |
|---|---|---|
| id | UUID | Client-generated, stable across retries |
| user_id | TEXT | From authenticated session, never client-supplied |
| workspace_id | UUID | Copied from context.workspaceId |
| device_session_id | TEXT | From client localStorage |
| schema_version | INTEGER | Currently 1 |
| revision | INTEGER | Incremented on each update |
| base_revision | INTEGER | Used for conflict detection |
| context_json | TEXT | Validated, max 64 KB |
| captured_at | INTEGER | UTC ms, from client |
| synchronized_at | INTEGER | UTC ms, set by server on ack |
| status | TEXT | local → synced (or conflict) |

---

## Revision and conflict rules

- Each upsert increments `revision`.
- `base_revision` is the client's last known server revision.
- Conflict detection: if `base_revision < current server revision`, the client's view is stale — a conflict is possible. Currently the server accepts the write but marks status `conflict` when two devices have diverged from the same base. The UI presents resolution options.
- For automatic/background checkpoints, last-write-wins is acceptable for non-critical UI state (scroll position, panel state). For selected records or page navigation, the conflict UI is shown.

---

## Restoration flow

```
User opens Resume panel on Device B
         │
         ▼
GET /api/recovery/checkpoints/latest
         │
         ├── Auth check
         ├── Fetch latest synced checkpoint for user
         └── validateForRestore():
               ├── checkWorkspaceAccess(userId, workspaceId)
               ├── checkPageAccess(userId, pageId, workspaceId) [if pageId]
               └── Build RecoveryCandidate with skippedFields[]
                         │
                         ▼
         ResumePanel shows candidate with accessible/skipped summary
                         │
                         ▼ (user confirms)
         POST /api/recovery/checkpoints/:id/restore
         recordRestoreEvent()
                         │
                         ▼
         App navigates to checkpoint.context.route
         Restores: view, filters, sorting, selected record, panels
         Skips: inaccessible page, deleted record, revoked workspace
```

---

## Data lifecycle and retention

- **Maximum checkpoints per user:** 20 (server-side pruning on new writes).
- **Local checkpoints:** 5 retained in IndexedDB (pruned after each capture).
- **Soft delete:** Checkpoints are hard-deleted (no soft-delete currently).
- **User deletion:** `ON DELETE CASCADE` on `user_id` — all checkpoints purged when user is deleted.
- **Workspace deletion:** Workspace ID is a reference only; deletion does not cascade (checkpoints remain with inaccessible workspace — marked at restore time).

---

## Known limitations

- **No real-time push on new checkpoint:** Device B polls or manually opens the Resume panel; no WebSocket push for new checkpoint availability.
- **Draft content:** Only draft references (IDs) are stored, not draft text. Full draft restoration requires the referenced draft to still exist in the application's existing draft storage.
- **Conflict resolution UI:** Conflict detection is implemented; the full branch-diff UI is a placeholder (shows the two timestamps and device labels).
- **Scroll restoration:** Best-effort; works when the target content loads at the same DOM height.
- **Demo mode:** Fully removed from UNPAUSE — `app/demo` redirects to `/login`.
- **Non-English locales:** UI always serves English. Catalogues remain on disk for server-side email/notification generation.
- **Windows path separator:** `tests/api-routes.test.ts` has a pre-existing failure on Windows due to `\` vs `/` path separators in regex matching. This is not introduced by UNPAUSE changes.

---

*Architecture reflects the state of UNPAUSE as of December 2025.*
