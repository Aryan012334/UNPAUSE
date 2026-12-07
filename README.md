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
