# UNPAUSE

**Never lose your flow.**

[![License: Proprietary](https://img.shields.io/badge/license-proprietary-red.svg)](LICENSE)
[![Node.js](https://img.shields.io/badge/node.js-%E2%89%A524-339933.svg)](package.json)
[![TypeScript](https://img.shields.io/badge/built%20with-TypeScript-3178C6.svg)](tsconfig.json)
[![Platform](https://img.shields.io/badge/platform-web-6295F6.svg)](#technology)

UNPAUSE is a workspace continuity product directed by **Aryan Yewale**. It helps people preserve supported working context, synchronize it when online, and resume an unfinished workflow after an interruption or on another authenticated device.

> **Hackathon track: 01SNH-WD-01 — StateSync Web: Websites That Resume Themselves.** This repository contains a full workspace application and a Recovery Engine implementation. The boundaries and current limits below describe what the code does today.

## Contents

- [At a glance](#at-a-glance)
- [The StateSync problem](#the-statesync-problem)
- [Product capabilities](#product-capabilities)
- [System design](#system-design)
- [Recovery behavior and limits](#recovery-behavior-and-limits)
- [Showcase workspaces](#showcase-workspaces)
- [Run locally](#run-locally)
- [Cross-device demo](#cross-device-demo)
- [Security and privacy](#security-and-privacy)
- [Technology](#technology)
- [Development and verification](#development-and-verification)
- [Available scripts](#available-scripts)
- [Environment variables](#environment-variables)
- [Deployment](#deployment)
- [Project map](#project-map)
- [Known boundaries](#known-boundaries)
- [Author](#author)
- [License](#license)

## At a glance

| | |
|---|---|
| Product | UNPAUSE workspace continuity and recovery |
| Promise | Save supported working context, synchronize it, resume the workflow |
| Challenge | WD-01 StateSync Web |
| Interface | Responsive web application; no standalone native iOS or Android app is included here |
| Local database | SQLite by default; PostgreSQL is supported when configured |
| Authentication | Account sign-in, passkeys/WebAuthn, and configured OIDC/SSO options |
| Offline | Browser-local storage and queued operations, with explicit sync status |
| Sample content | Two seeded showcase workspaces plus the existing engineering sample space |

## The StateSync problem

Websites commonly retain saved document contents but lose the work situation around them: which workspace and page were open, where the user was, what draft was in progress, and what should happen next. StateSync asks for more than reopening a URL. It asks the application to capture supported context, synchronize it safely, and reconstruct the unfinished workflow after a device change, interruption, or offline period.

UNPAUSE's recovery flow separates local capture from server synchronization. An offline device can keep its own pending work; another device can only retrieve checkpoints that reached the server. Conflicting revisions are retained for an explicit choice instead of silently overwriting one another.

## Product capabilities

UNPAUSE is a broad workspace application. Existing modules include:

- **Pages and documents:** rich text editing, nested pages, comments, mentions, version history, search, import/export, and collaborative editing.
- **Structured work:** databases, records, custom fields, views, relations, formulas, filters, task boards, and project planning.
- **Planning and collaboration:** calendars, meetings, sprints, workflows, whiteboards, shared work, notifications, and activity surfaces.
- **Knowledge and learning:** notebooks, flashcards and study tools, reading lists, journals, and reusable templates.
- **Recovery and offline:** checkpoint capture, cross-device retrieval, local storage, queued changes, conflict review, and reconnection handling.
- **Extension points:** configured AI providers, email/calendar services, webhooks, Git and issue-tracker connections, and API integrations. External providers require their own configuration and credentials.

Availability of a particular integration depends on the instance configuration. The sample workspace is real persisted content in the normal application; it is not a fake sign-in or a simulated product shell.

## System design

The diagrams are also seeded as the **UNPAUSE System Design** page in Product Studio, so they can be opened from the running app and explored alongside the actual sample workspace.

### Platform overview

![UNPAUSE platform architecture](docs/architecture/diagrams/01-platform-overview.png)

### StateSync recovery

![UNPAUSE cross-device recovery architecture](docs/architecture/diagrams/02-statesync-recovery.png)

### Workspace capabilities and data

![UNPAUSE workspace capabilities and data architecture](docs/architecture/diagrams/03-capabilities-and-data.png)

The diagrams show the main boundaries: browser UI and local storage; the Next.js application and authenticated API; permission checks; domain services; configured persistence; and optional third-party providers. In-app Mermaid diagrams add the StateSync sequence, recovery lifecycle, conflict branches, privacy boundary, and workspace data relationships.

---

## Architecture diagrams

### 1. Platform overview

```mermaid
graph TD
    subgraph Browser["Browser / Device"]
        UI["Workspace UI\n(React 19 · Tiptap · Yjs)"]
        RC["Recovery Capture\n(debounced, 2 s)"]
        IDB["IndexedDB\nLocal checkpoint store"]
        OQ["Offline Queue\nContent mutations"]
        SW["Service Worker\nOffline shell"]
        UI --> RC
        RC --> IDB
        UI --> OQ
        SW -. "caches assets" .-> UI
    end

    subgraph Server["UNPAUSE Server (Next.js 16 · Node.js ≥ 24)"]
        API["App Router\nAPI Route Handlers"]
        AUTH["Auth layer\nsession · passkeys · OIDC"]
        REC["Recovery Engine\nvalidate · revise · prune"]
        DOMAIN["Domain Services\npages · databases · collab · search"]
        DB["Persistence\nSQLite (default) · PostgreSQL"]
        API --> AUTH
        AUTH --> REC
        AUTH --> DOMAIN
        REC --> DB
        DOMAIN --> DB
    end

    subgraph DeviceB["Browser / Device B"]
        RESUME["Resume Panel"]
        PERM["Permission revalidation\nworkspace · page access"]
        RESTORE["Restored Workspace"]
        RESUME --> PERM
        PERM --> RESTORE
    end

    RC -- "POST /api/recovery/checkpoints\n(online · authenticated)" --> API
    OQ -- "queued mutations\n(online · authenticated)" --> API
    API -- "GET /api/recovery/checkpoints/latest" --> RESUME
```

---

### 2. StateSync cross-device recovery flow

```mermaid
sequenceDiagram
    participant DA as Device A (browser)
    participant IDB as IndexedDB
    participant SRV as UNPAUSE Server
    participant DB as Database
    participant DB2 as Device B (browser)

    DA->>IDB: saveLocalCheckpoint(context)
    Note over DA,IDB: always local-first, status = "local"
    DA-->>SRV: POST /api/recovery/checkpoints (online only)
    SRV->>SRV: Auth check · Zod validation · size guard
    SRV->>SRV: Compare base_revision vs workspace head
    alt revision matches
        SRV->>DB: upsert checkpoint, advance head revision
        SRV->>DB: prune oldest if > 20 per user
        SRV-->>DA: { checkpointId, revision, synchronizedAt }
        DA->>IDB: setStatus("synced")
    else stale revision
        SRV->>DB: store as status = "conflict"
        SRV-->>DA: { conflict: true }
    end

    DB2->>SRV: GET /api/recovery/checkpoints/latest
    SRV->>DB: fetch latest synced checkpoint for user
    SRV->>SRV: validateForRestore()\ncheckWorkspaceAccess · checkPageAccess
    SRV-->>DB2: RecoveryCandidate { context, skippedFields[] }
    DB2->>DB2: Show Resume panel with accessible/skipped summary
    DB2->>SRV: POST /api/recovery/checkpoints/:id/restore
    SRV->>DB: recordRestoreEvent()
    SRV-->>DB2: OK
    DB2->>DB2: Navigate to route · restore scroll · editor state
```

---

### 3. Recovery context capture lifecycle

```mermaid
flowchart TD
    A([User navigates or\nchanges workspace state]) --> B[/debounce 2 s/]
    B --> C[captureCheckpoint\nlib/recovery/capture.ts]
    C --> D[saveLocalCheckpoint\nIndexedDB]
    C --> E[/scheduleSync 3 s delay/]
    E --> F{Online?}
    F -- No --> G[Stay local\nstatus = local]
    F -- Yes --> H[POST /api/recovery/checkpoints]
    H --> I{Auth OK?}
    I -- No --> J[401 — abort]
    I -- Yes --> K{Zod + size\n≤ 64 KB?}
    K -- No --> L[400 — abort]
    K -- Yes --> M{base_revision\nmatches head?}
    M -- Yes --> N[Upsert DB\nadvance head]
    M -- No --> O[Store as conflict]
    N --> P[Prune oldest\nif > 20]
    P --> Q[Return checkpointId\nrevision · synchronizedAt]
    Q --> R[setStatus synced\nSyncIndicator updates]
    O --> S[Retain conflict branch\nfor user to resolve]
```

---

### 4. Authentication and permission boundary

```mermaid
flowchart LR
    subgraph Client
        REQ["API Request\n(cookie)"]
    end

    subgraph SecurityLayer["Security Layer"]
        SESS["currentUser()\nsession validation"]
        ORIGIN["Origin check\nAPP_URL match"]
        CSRF["CSRF guard"]
    end

    subgraph RecoveryAPI["Recovery API"]
        WRITE["POST checkpoints\nwrite path"]
        READ["GET checkpoints/latest\nread path"]
        RESTORE["POST checkpoints/:id/restore\nrestore path"]
    end

    subgraph PermCheck["Permission revalidation (restore only)"]
        WS["checkWorkspaceAccess\n(userId, workspaceId)"]
        PAGE["checkPageAccess\n(userId, pageId, workspaceId)"]
        SKIP["skippedFields[]\nreported to client"]
    end

    subgraph DB2["Database"]
        CP["recovery_checkpoints\nalways scoped to user_id\nIDOR protected"]
    end

    REQ --> ORIGIN
    ORIGIN --> CSRF
    CSRF --> SESS
    SESS -- "authenticated" --> WRITE
    SESS -- "authenticated" --> READ
    SESS -- "authenticated" --> RESTORE
    WRITE --> CP
    READ --> CP
    RESTORE --> WS
    WS --> PAGE
    PAGE --> SKIP
    SKIP --> CP
```

---

### 5. Database schema — Recovery Engine

```mermaid
erDiagram
    USERS {
        text id PK
        text email
        text display_name
    }

    RECOVERY_CHECKPOINTS {
        text id PK
        text user_id FK
        text workspace_id
        text device_session_id
        int schema_version
        int revision
        int base_revision
        text context_json
        int captured_at
        int synchronized_at
        text status
        text source
        text device_label
        text device_class
        text app_version
        int created_at
    }

    CHECKPOINT_HEADS {
        text user_id FK
        text workspace_id
        int head_revision
        text head_checkpoint_id FK
        int updated_at
    }

    USERS ||--o{ RECOVERY_CHECKPOINTS : "owns"
    USERS ||--o{ CHECKPOINT_HEADS : "has"
    CHECKPOINT_HEADS }o--|| RECOVERY_CHECKPOINTS : "points to"
```

---

### 6. Workspace capabilities and data model

```mermaid
graph LR
    subgraph WorkspaceData["Workspace data layer"]
        WS["Workspace"]
        PAGE["Pages\n(rich text · Tiptap · Yjs)"]
        DB_T["Databases\n(records · fields · views)"]
        WB["Whiteboard\n(canvas · shapes)"]
        CAL["Calendar\n(events · sprints)"]
        FLASH["Flashcards\n(study · review)"]
    end

    subgraph CollabLayer["Collaboration"]
        YJS["Yjs CRDT\nreal-time sync"]
        COMMENT["Comments\nmentions · threads"]
        NOTIF["Notifications\nactivity feed"]
    end

    subgraph RecoveryLayer["Recovery Engine"]
        CP2["Checkpoints\n(context snapshots)"]
        RESUME2["Resume panel\nDevice B restore"]
    end

    subgraph ExtLayer["Optional extensions"]
        AI["AI provider\n(configured)"]
        GIT["Git connector"]
        WEBHOOK["Webhooks / n8n"]
        EMAIL["Email / calendar"]
    end

    WS --> PAGE
    WS --> DB_T
    WS --> WB
    WS --> CAL
    WS --> FLASH
    PAGE --> YJS
    DB_T --> YJS
    WS --> RecoveryLayer
    PAGE --> CP2
    CP2 --> RESUME2
    PAGE --> COMMENT
    COMMENT --> NOTIF
    WS --> ExtLayer
```

---

### 7. Offline / online sync state machine

```mermaid
stateDiagram-v2
    [*] --> Local : User makes change\ncaptureCheckpoint()

    Local --> Syncing : Device comes online\nscheduleSync()
    Syncing --> Synced : Server ACK\n{ synchronizedAt }
    Syncing --> Conflict : Stale base_revision\nserver stores conflict branch
    Syncing --> Local : Network error\nretry on next online event

    Synced --> Local : New change captured\non same device
    Conflict --> Synced : User resolves conflict\nPOST /restore chosen branch

    Synced --> [*] : Pruned\n(> 20 checkpoints per user)
```

---

### 8. High-level system architecture (ASCII — renders everywhere)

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
│  │  - Compare workspace revision, retain conflict branches    │ │
│  │  - Prune old checkpoints (max 20 per user)                 │ │
│  └───────────────────────┬────────────────────────────────────┘ │
│                          │                                       │
│  ┌───────────────────────▼────────────────────────────────────┐ │
│  │  Database: recovery_checkpoints + checkpoint_heads         │ │
│  │  SQLite (default) · PostgreSQL (optional)                  │ │
│  │  Private per user_id · revision head per user/workspace    │ │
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

### 9. UNPAUSE — Complete system at a glance

```mermaid
flowchart TD
    subgraph DA["💻  Device A — Laptop"]
        UI["Workspace UI\nReact 19 · Tiptap · Yjs"]
        CAP["Recovery Capture\ndebounced 2 s"]
        IDB["IndexedDB\nLocal checkpoint\nstatus = local"]
        UI -->|"page · scroll · editor\nstate · draft"| CAP
        CAP --> IDB
    end

    subgraph SRV["☁️  UNPAUSE Server — Next.js 16 · Node.js 24"]
        direction TB
        AUTH["① Session auth\ncookie check"]
        VAL["② Zod validation\n+ 64 KB size guard"]
        REV["③ Revision check\nbase_revision vs head"]
        WRITE["④ Write checkpoint\nadvance head revision"]
        CONFLICT["④ Store as conflict\nbranch — nothing lost"]
        PRUNE["⑤ Prune oldest\nmax 20 per user"]
        DB["SQLite · PostgreSQL\nrecovery_checkpoints\nscoped to user_id"]

        AUTH --> VAL --> REV
        REV -->|"revision matches"| WRITE
        REV -->|"stale revision"| CONFLICT
        WRITE --> PRUNE --> DB
        CONFLICT --> DB
    end

    subgraph DB2["📱  Device B — Phone"]
        FETCH["Fetch latest\nsynced checkpoint"]
        PERM["Re-check permissions\nworkspace · page access"]
        SKIP["Report skipped fields\n(deleted · revoked)"]
        RESUME["Resume Panel"]
        RESTORE["✅ Restored Workspace\nsame page · scroll · editor"]

        FETCH --> PERM --> SKIP --> RESUME --> RESTORE
    end

    subgraph OFFLINE["📵  Offline truth"]
        OFL["New edits stay local\nDevice B sees nothing\nuntil server ACK"]
    end

    IDB -->|"POST /api/recovery/checkpoints\nauthenticated · online only"| AUTH
    DB -->|"GET /api/recovery/checkpoints/latest"| FETCH
    CAP -.->|"no connection"| OFL

    style DA fill:#0f172a,stroke:#6366f1,color:#e2e8f0
    style SRV fill:#0f172a,stroke:#34d399,color:#e2e8f0
    style DB2 fill:#0f172a,stroke:#6366f1,color:#e2e8f0
    style OFFLINE fill:#0f172a,stroke:#ef4444,color:#e2e8f0
```

> **Speak this in the demo:** *"Device A captures your context — page, scroll, editor state — saves locally, syncs to the server. The server authenticates, validates, tracks the revision, stores it. If the revision is stale it keeps both branches — nothing is overwritten. Device B fetches that checkpoint, re-checks your permissions, and restores your exact workspace. Offline? Your changes stay local until you reconnect — Device B only sees what actually reached the server. Capture. Sync. Resume."*

---

## Recovery behavior and limits

### Currently captured by the recovery UI

- Workspace, page, route, and navigation location
- Scroll position and editor selection where available
- A TipTap document JSON snapshot up to 48 KB
- Checkpoint identity, revision metadata, device and sync state

Larger editor snapshots are omitted instead of being truncated. The schema can represent richer state such as database views, filters, selected records, and panels, but these are not all wired into automatic capture. A restored checkpoint is validated, and resource permissions are checked again before protected content is shown.

### Offline behavior

Local capture does not mean server synchronization. During an outage, new edits remain on that browser/device until connectivity returns and upload is acknowledged. A second device can restore the last successfully synchronized checkpoint, not unsent local changes from the offline device.

### Conflict behavior

Checkpoints carry revision information. If a submitted update is based on a stale revision, the server preserves a conflict branch so the user can choose what to resume. This protects user work; it does not automatically merge arbitrary document edits.

## Showcase workspaces

The idempotent seed command creates demonstration content in the normal authenticated application:

- **UNPAUSE Product Studio:** roadmap, project plans, sprint and task boards, meeting material, decisions, operational lists, recovery runbooks, architecture pages, and a guided StateSync presentation.
- **UNPAUSE Learning & Operations:** flashcards, vocabulary, reading, habits, contacts, applications, inventory, and related workflows.
- **UNPAUSE Engineering:** the existing local sample space, with engineering project/sprint databases, decisions, wiki material, architecture and recovery documents, and a runbook.

The two showcase graphs are intentionally seeded as complete graphs: every pair of pages has a real navigation link, so every page node connects to every other page node. This is an illustrative demo relationship map, not a claim that every page is semantically related in normal workspaces. The system-design pages are real documents and their Mermaid diagrams render inside the application.

The seed command targets an existing local account. It does not create a public demo account, bypass authentication, or grant access to other users.

## Run locally

Requirements: **Node.js 24 or newer** and npm.

```bash
npm ci
npm run dev
```

Open [http://127.0.0.1:3000](http://127.0.0.1:3000). SQLite initializes locally by default. On first startup, use the secure first-run setup flow to create the initial administrator. Keep `APP_URL` aligned with the exact local origin used in the browser; origin mismatches are rejected by the security checks.

### Seed the showcase

After creating or signing in to the local account, run:

```bash
npm run seed:demo -- you@example.com
```

The seeder is idempotent: rerunning it does not duplicate existing sample pages and rows. It may report skipped workspaces if the instance configuration disallows creating additional workspaces. Never put a real password, API key, or other secret in the command line or README.

### Test from a phone on the same private Wi-Fi

The laptop hosts the server and database; the phone uses its browser. Find the laptop's private IP, then run in PowerShell (replace the example IP):

```powershell
$env:UNPAUSE_LAN_HOST = "192.168.1.42"
$env:APP_URL = "http://192.168.1.42:3000"
npm run dev:lan
```

Open that same address on both devices and authenticate as the same account. Allow Node.js through Windows Firewall only on a trusted Private network if prompted. This is for a local demo network, not public exposure. Browser APIs such as passkeys may require HTTPS and may not work on a plain HTTP private-IP origin.

## Cross-device demo

1. On Device A, sign in and open a seeded project, sprint, or recovery document.
2. Make a visible draft change. Move to a useful scroll position and wait for the recovery UI to confirm synchronization.
3. On Device B, sign in to the same account. Open Resume/Recovery and inspect the actual checkpoint from Device A.
4. Restore it and show the permitted page and supported draft context returning.
5. For offline truth, disconnect Device A, make another local edit, and show that it remains pending there. Reconnect and wait for acknowledged sync before expecting it on Device B.
6. To demonstrate conflict safety, submit a checkpoint against a stale base revision and show that both branches remain available for an explicit decision.

Use two browser profiles on one laptop if a physical second device is unavailable. A responsive viewport can illustrate phone layout, but it is not a separate native mobile app.

## Security and privacy

- Authenticated APIs enforce origin, session, membership, and resource-permission checks.
- Cross-device checkpoint reads revalidate access to the referenced workspace and page.
- Recovery data is size-bounded and schema-validated; sensitive form fields, passwords, tokens, API keys, and authentication cookies are not checkpoint content.
- Browser-local state is distinct from server-synchronized state. Do not describe local-only data as backed up or available on another device.
- Configure secrets through local environment files or a secret manager. Keep `.env` files, database files, and generated runtime data out of source control.
- AI and other external integrations are optional and require provider configuration. No live AI provider is implied by the sample content.

## Technology

- Next.js 16 App Router, React 19, TypeScript
- Tiptap editor and Yjs collaboration
- SQLite by default; PostgreSQL as a configured alternative
- IndexedDB, service worker, offline queue, and server checkpoint APIs
- Three.js for the cinematic product experience
- Zod validation, Node.js test runner, and Playwright browser tests

Check `package.json` for the current exact scripts and installed versions.

## Development and verification

```bash
npm run dev
npm run typecheck
node --import tsx --import ./tests/helpers/cleanup.mjs --test tests/page-graph.test.ts
npm run build
```

The repository has a large test suite; prefer focused tests for the area changed before running the entire suite. Browser recovery coverage is in `tests/browser/recovery-cross-device.spec.ts`; graph logic coverage is in `tests/page-graph.test.ts`.

## Available scripts

| Command | What it does |
|---|---|
| `npm run dev` | Start the development server on 127.0.0.1:3000 |
| `npm run dev:lan` | Start the development server reachable on the local network |
| `npm run build` | Production build of the Next.js application |
| `npm run start` | Serve the production build |
| `npm run typecheck` | TypeScript strict check, no emit |
| `npm test` | Full unit and integration test suite |
| `npm run test:browser` | Playwright end-to-end browser suite |
| `npm run test:visual` | Playwright visual regression suite |
| `npm run seed:demo` | Seed (idempotently) the showcase workspaces |
| `npm run quality` | Repository quality gate |
| `npm run facts` | Regenerate the facts document |
| `npm run i18n` | Translation tooling |
| `npm run gallery` | Screenshot gallery generation |

## Environment variables

Configuration is environment-driven; secrets never live in source control. Copy `.env.example` to `.env.local` and adjust:

| Variable | Purpose |
|---|---|
| `APP_URL` | Exact origin the app is served from (origin mismatches are rejected) |
| `DATABASE_URL` | SQLite by default; set a PostgreSQL URL to use Postgres |
| `UNPAUSE_LAN_HOST` | Private IP for LAN demo hosting |
| `UNPAUSE_PUBLIC_API_DOCS` | Publish the OpenAPI document at `/api/openapi.json` |
| AI provider keys | Optional; required only when connecting external AI providers |

## Deployment

**Docker (single container):**

```bash
docker build -t unpause .
docker run -p 3000:3000 --env-file .env.local unpause
```

**Docker Compose (app + database):**

```bash
docker compose up -d
```

**Helm (Kubernetes):** a chart with liveness/readiness probes, HPA, PDB, ingress and migration job is in `deploy/helm/unpause`. Review `values.yaml` for the required secrets and storage settings before installing.

Health endpoints: `/api/health` (full check), `/api/health/live` and `/api/health/ready` for orchestrators.

## Project map

| Area | Location |
|---|---|
| App pages and layouts | `app/` |
| Shared UI and workspace | `components/` |
| Database, auth, recovery, graph and domain services | `lib/` |
| API route handlers | `app/api/` |
| Focused and integration tests | `tests/` |
| Recovery browser scenario | `tests/browser/recovery-cross-device.spec.ts` |
| Local demo seeder | `scripts/seed-demo-workspaces.ts` |
| Architecture diagrams | `docs/architecture/diagrams/` |
| Kubernetes chart | `deploy/helm/unpause/` |
| n8n integration nodes | `integrations/n8n/` |
| Browser extension | `extensions/browser/` |
| Deployment stacks | `docker/`, `deploy/compose/` |
| Translation catalogs | `locales/` |

```
unpause/
├── app/            # Next.js App Router: pages, layouts, and API routes
├── components/     # React components by feature family
├── lib/            # Domain services: recovery, sync, auth, whiteboard, ...
├── tests/          # Unit, integration, browser, and visual suites
├── scripts/        # Build, seed, gallery, and maintenance tooling
├── docs/           # Architecture documentation and diagrams
├── deploy/         # Helm chart and compose stacks
├── integrations/   # n8n nodes and credentials
└── extensions/     # Browser extension
```

## Known boundaries

- Automatic checkpoint capture does not yet serialize every possible UI state (for example, all database filters and temporary calculations).
- An offline device cannot synchronize until it reconnects; another device sees only acknowledged server checkpoints.
- The demo graph is deliberately complete and therefore visually dense; use search, hover, keyboard focus, and zoom to inspect individual nodes.
- Optional provider integrations are not automatically connected by the sample seed. Configure and verify each provider independently.
- This repository provides a responsive web application, not standalone native phone binaries.

## Author

**Aryan Yewale** — aryanyewale07@email.com

Project repository: [github.com/Aryan012334/UNPAUSE](https://github.com/Aryan012334/UNPAUSE)

## License

Copyright (c) 2026 **Aryan Yewale**. All rights reserved.

This project is proprietary. The source is published for viewing and
evaluation only. **No permission is granted to use, copy, modify,
distribute, sublicense, or build upon this software.** Any use requires
the author's prior written consent. See the [LICENSE](LICENSE) file for
the complete terms.
