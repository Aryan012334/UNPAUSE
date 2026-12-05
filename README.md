# UNPAUSE

**Never lose your flow.**

UNPAUSE is a cross-device workspace continuity platform built by Aryan Yewale. It captures your working context — the page you had open, the filters you applied, the task you were reviewing, the draft you were writing — and helps you resume that exact context on any authenticated device.

Built for WD-01 StateSync Web: Websites That Resume Themselves.

---

## The problem

A saved document is not a saved workflow. When you switch devices or resume after an interruption, your content may be there but your operational context is gone. You start from scratch: navigating back to the right workspace, reopening the right page, reapplying filters, re-selecting the record you were reviewing.

UNPAUSE solves this by capturing, synchronizing, and restoring the full working context — not just a URL.

---

## How it works

1. **Capture** — UNPAUSE automatically saves your working context locally: workspace, page, database view, filters, selected record, open panels, scroll position, unfinished draft.
2. **Synchronize** — When online, the checkpoint is sent to the server and acknowledged. Only authenticated devices belonging to your account can retrieve it.
3. **Resume** — On another device, sign in and choose Resume. UNPAUSE retrieves the last synchronized checkpoint, revalidates your permissions, and restores the workspace.

### The offline truth

A laptop with no internet cannot send new changes to the server. The phone can only access the most recent checkpoint that was **successfully synchronized before the interruption**. New laptop-only edits remain local until connectivity returns.

---

## Recovery Engine

The Recovery Engine is the core of UNPAUSE's StateSync implementation.

### Context captured

- Workspace and page reference
- Route and navigation location
- Database view, filters, sorting
- Selected record or task
- Open tabs, panels, sidebar state
- Scroll position
- Draft data references
- Workflow stage

### Never persisted

- Passwords, tokens, API keys, secrets
- Authentication cookies
- Sensitive form fields

### Checkpoint lifecycle

```
Local capture → IndexedDB → Authenticated API → Server (SQLite/PostgreSQL)
                                                       ↓
                                              Revision validation
                                                       ↓
                                           Permission revalidation
                                                       ↓
                                              Restore on Device B
```

---

## Technology stack

- **Framework:** Next.js 16 (App Router, Turbopack)
- **Frontend:** React 19, TypeScript 7
- **Editor:** Tiptap 3 with Yjs CRDT collaboration
- **Database:** SQLite (default) · PostgreSQL (optional)
- **3D:** Three.js 0.187
- **Auth:** Password, Passkeys (WebAuthn), OIDC/SSO
- **Offline:** IndexedDB, service worker, offline queue
- **Validation:** Zod 4
- **Testing:** Node.js built-in test runner, Playwright

---

## Local install and run

Requirements: **Node.js ≥ 24**, npm.

```bash
cd unpause-main
npm ci
npm run dev
```

App starts at: **http://127.0.0.1:3000**

No external services required. SQLite initializes automatically on first request.

---

## First-run setup

On first visit, create the initial administrator account through the secure setup form. This is a one-time flow — once an administrator exists, the form is no longer accessible.

---

## Cross-device recovery walkthrough

1. Open UNPAUSE in Browser A and sign in.
2. Navigate to a workspace, open a database, apply filters, select a record.
3. Watch the sync indicator show "Synced across devices."
4. Open UNPAUSE in Browser B (different profile or device), sign in with the same account.
5. The Resume panel shows the latest synchronized checkpoint.
6. Click Resume — workspace, page, view, filters, and selection are restored.

---

## Commands

```bash
npm run dev          # Development server
npm run build        # Production build
npm run typecheck    # TypeScript check
npm run test         # Unit tests
npm run test:db      # Database tests
npm run test:e2e     # End-to-end tests
```

---

## Made by Aryan Yewale
