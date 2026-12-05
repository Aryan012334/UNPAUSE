# UNPAUSE

**Never lose your flow.**

UNPAUSE is a cross-device workspace continuity product directed and transformed by Aryan Yewale. It builds on the inherited Flowplan application and its existing workspace capabilities. The Recovery Engine captures selected interface context — such as workspace, page, navigation, filters, selection, scroll position, and editor position where available — so an authenticated user can resume their workflow on another device.

Built for WD-01 StateSync Web: Websites That Resume Themselves.

---

## The problem

A saved document is not a saved workflow. When you switch devices or resume after an interruption, your content may be there but your operational context is gone. You start from scratch: navigating back to the right workspace, reopening the right page, reapplying filters, re-selecting the record you were reviewing.

UNPAUSE addresses this by capturing, synchronizing, and restoring supported workspace context — not just a URL.

---

## How it works

1. **Capture** — UNPAUSE saves supported context locally: workspace, page, database view, filters, selected record, open panels, scroll position, and editor position where available.
2. **Synchronize** — When online, the checkpoint is sent to the server and acknowledged. Only authenticated devices belonging to your account can retrieve it.
3. **Resume** — On another device, sign in and choose a checkpoint. UNPAUSE revalidates your permissions and restores the supported context. Checkpoints may contain draft references, but do not store draft text; draft restoration has not been verified here.

### The offline truth

A laptop with no internet cannot send new changes to the server. The phone can only access the most recent checkpoint that was **successfully synchronized before the interruption**. New laptop-only edits remain local until connectivity returns.

---

## Recovery Engine

The Recovery Engine is the core of UNPAUSE's StateSync implementation.

### Context captured by the current UI

- Workspace and page reference
- Route and navigation location
- Scroll position
- Editor selection where available

The checkpoint schema can represent other context such as database views, filters, records and panels, but those fields are not all wired into automatic capture yet. Draft text is not stored.

### Never persisted

- Passwords, tokens, API keys, secrets
- Authentication cookies
- Sensitive form fields
- Draft text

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

### Try the sample workspace

After signing in, choose **Create sample space** from the getting-started flow to add a private **UNPAUSE Engineering** space with a project database, wiki, meeting note, and whiteboard. It uses regular workspace records and works with the normal editor and database features. Creating it again returns the existing sample space instead of duplicating it. You can remove the sample later; pages you added yourself are kept.

The sample space is optional. It is not a demo account and does not bypass authentication or workspace permissions.

---

## Cross-device recovery walkthrough

1. Open UNPAUSE in Browser A and sign in.
2. Navigate to a workspace, open a database, apply filters, select a record.
3. Wait for the sync indicator to confirm the server acknowledged the checkpoint.
4. Open UNPAUSE in Browser B (different profile or device), sign in with the same account.
5. The Resume panel lists available synchronized checkpoints.
6. Choose a checkpoint and resume — accessible workspace and page context is restored after permissions are checked again.

The Device A to Device B Resume flow is covered by `tests/browser/recovery-cross-device.spec.ts`.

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

## Product direction and provenance

Product direction and the UNPAUSE transformation: Aryan Yewale. This codebase incorporates the [Flowplan upstream project](https://github.com/yannicschuller/flowplan) and third-party components; this attribution does not claim authorship of all inherited modules.

The `package.json` metadata declares `AGPL-3.0-only`. The rebrand has not changed that metadata. Retain applicable upstream and third-party notices when modifying or redistributing the project.
