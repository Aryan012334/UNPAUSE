# UNPAUSE

**Never lose your flow.**

UNPAUSE is a cross-device workspace continuity product directed by Aryan Yewale. It preserves the productivity workspace while adding a Recovery Engine that captures the active workspace, page, route, scroll position, editor selection, and a bounded TipTap document snapshot for authenticated cross-device resume.

Built for WD-01 StateSync Web: Websites That Resume Themselves.

---

## The problem

A saved document is not a saved workflow. When you switch devices or resume after an interruption, your content may be there but your operational context is gone. You start from scratch: navigating back to the right workspace, reopening the right page, reapplying filters, re-selecting the record you were reviewing.

UNPAUSE addresses this by capturing, synchronizing, and restoring supported workspace context — not just a URL.

---

## How it works

1. **Capture** — UNPAUSE saves supported context locally, including workspace, page, route, scroll position, cursor/selection, and a bounded serialized editor draft when available.
2. **Synchronize** — When online, the checkpoint is sent to the server and acknowledged. Only authenticated devices belonging to your account can retrieve it.
3. **Resume** — On another device, sign in and choose a checkpoint. UNPAUSE revalidates your permissions and restores the supported editor draft and location when the resource remains accessible. Oversized drafts are omitted rather than truncated; the current document is left unchanged if the saved draft cannot be validated.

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
- TipTap document JSON up to 48 KB; larger snapshots are explicitly omitted

The checkpoint schema can represent other context such as database views, filters, records and panels, but those fields are not all wired into automatic capture yet. Editor snapshots are stored only inside an authenticated checkpoint, are limited to 48 KB, and omit sensitive form fields.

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

### Test on a phone over your private Wi-Fi

The laptop runs the only server and owns the shared SQLite database. Keep the laptop and phone on the same trusted Wi-Fi network. Find the laptop's private IPv4 address with `ipconfig` on Windows or `ip addr` on Linux/macOS. Then start a LAN-only development server, replacing the example address with that private IPv4 address:

```powershell
$env:UNPAUSE_LAN_HOST = "192.168.1.42"
$env:APP_URL = "http://192.168.1.42:3000"
npm run dev:lan
```

Open that same `http://192.168.1.42:3000` address on both laptop and phone, create/sign in to the same authorized account, and use the Recovery Center. If Windows Firewall prompts, allow Node.js only on the **Private** network. Stop the server with Ctrl+C when finished. The regular `npm run dev` remains bound to localhost.

Plain HTTP on a LAN is for a trusted local demo only. Passkeys/WebAuthn and other secure-context browser APIs may require HTTPS and may not work at the phone's private-IP origin. Authentication and origin checks remain enabled; do not expose this development server to public networks.

---

## First-run setup

On first visit, create the initial administrator account through the secure setup form. This is a one-time flow — once an administrator exists, the form is no longer accessible.

### Try the sample workspace

After signing in, choose **Create sample space** from the getting-started flow to add a private **UNPAUSE Engineering** space with project and sprint databases, engineering decisions, a wiki, architecture and recovery documents, a whiteboard, and a guided runbook. It uses regular workspace records and works with the normal editor and database features. Creating it again returns the existing sample space instead of duplicating it. You can remove the sample later; pages you added yourself are kept.

The sample space is optional. It is not a demo account and does not bypass authentication or workspace permissions.

---

## Cross-device recovery walkthrough

1. Open UNPAUSE in Browser A and sign in.
2. Open an editable document and make a visible text change.
3. Wait for the debounced local capture and server sync indicator.
4. Open UNPAUSE in Browser B (different profile or device), sign in with the same account, and open Recovery Lab or Resume.
5. Select the checkpoint from Browser A and preview its actual saved context.
6. Resume; the app rechecks permissions, preserves the current draft as a separate local checkpoint, and restores the saved editor content and location where supported.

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
