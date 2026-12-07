import { adminGroup } from "../lib/auth";
import { closeDatabase, database, startOpening } from "../lib/db-driver";
import { all, id, one, run, transaction } from "../lib/db";
import { createPage, createWorkspace } from "../lib/seed";
import { applyStarterTemplate } from "../lib/starter-templates";
import { catalogFor } from "../lib/template-catalogs";
import { callout, table, task, tasks } from "../lib/template-catalog";
import { withContentLocale } from "../lib/content-locale";
import { createSampleSpace } from "../lib/sample-space";
import { htmlState } from "../lib/document-server";
import { instanceSettings } from "../lib/instance-settings";
import { assertMayCreateWorkspace } from "../lib/user-limits";
import type { Identity, Page } from "../lib/types";
import { stopStorage } from "../lib/storage";
import { graphDoc, graphSummary } from "../lib/workflows/draft";
import { workflowGraphSchema } from "../lib/workflows/graph";
import { workflowLimits } from "../lib/workflows/limits";
import { pageGraph } from "../lib/page-graph";
import * as Y from "yjs";

const email = process.argv[2]?.trim().toLowerCase();
if (!email) throw new Error("Usage: npm run seed:demo -- account@example.com");

const aiStudioHtml = `<h2>Use AI with real workspace context</h2><p>UNPAUSE includes a working AI assistant module. Connect a supported provider in Settings → AI to enable live responses; no provider key is bundled with this sample.</p>${callout("<p>Prompts below are editable starting points. Review selected pages and permissions before asking AI to use workspace content.</p>")}<h2>Project brief</h2><pre><code>Turn the selected project notes into a one-page brief. Separate confirmed facts, open questions, risks, and proposed next steps. Do not invent owners, dates, or metrics.</code></pre><h2>Meeting follow-up</h2><pre><code>Summarize this meeting as decisions, action items, owners, due dates, and unresolved questions. Mark missing owners or dates as unassigned instead of guessing.</code></pre><h2>Roadmap review</h2><pre><code>Review the selected roadmap for dependencies, unclear outcomes, and sequencing risks. Cite the relevant items and propose a small number of concrete follow-up questions.</code></pre><h2>Safe workflow</h2><ol><li><p>Choose the relevant page or records.</p></li><li><p>Check the AI access controls for the selected workspace.</p></li><li><p>Ask for a draft or analysis; verify it before using it.</p></li></ol>`;

const categories: Record<string, string[]> = {
  "UNPAUSE Product Studio": [
    "project", "roadmap", "sprint", "brief", "okr", "quarter", "tasks", "content", "budget", "meeting", "meetingNote", "oneOnOne", "retro", "meetingLog", "decisions", "diagram", "wiki", "howto", "faq", "survey",
  ],
  "UNPAUSE Learning & Operations": [
    "flashcards", "vocabulary", "shortcuts", "reading", "habits", "travel", "crm", "hiring", "inventory", "event", "lecture",
  ],
};

const dateAt = (offset: number) => {
  const d = new Date();
  d.setUTCHours(12, 0, 0, 0);
  d.setUTCDate(d.getUTCDate() + offset);
  return d.toISOString().slice(0, 10);
};

const expandedRows: Record<string, Record<string, unknown>[]> = {
  "Meeting log": [
    ...["WD-01 kickoff", "Device A capture review", "Device B restore rehearsal", "Offline queue check", "Permissions review", "Conflict handling review", "Accessibility walkthrough", "Demo dry run", "Sprint planning", "Weekly team sync", "Release readiness", "Retro actions"].map((title, i) => ({
      title, date: dateAt(i - 6), type: ["Planning", "Team", "Client", "1:1"][i % 4], done: i < 5,
    })),
  ],
  "Sprint board": [
    ...[
      ["Capture selected page, view and filters", "In progress", 5, "Feature"],
      ["Persist checkpoint to IndexedDB before network", "Done", 5, "Feature"],
      ["Sync checkpoint to authenticated API", "Review", 3, "Feature"],
      ["Recheck workspace membership on Device B", "Ready", 5, "Feature"],
      ["Restore route and board state", "Backlog", 3, "Feature"],
      ["Keep offline draft queued on Device A", "In progress", 5, "Bug"],
      ["Retain both concurrent branches", "Ready", 3, "Feature"],
      ["Add keyboard and screen-reader recovery status", "Backlog", 2, "Tech"],
      ["Show honest synced and offline states", "Review", 2, "Feature"],
      ["Rehearse laptop-to-phone login", "Done", 2, "Tech"],
      ["Add a visible checkpoint timeline", "Ready", 3, "Feature"],
      ["Retain local copy when sync fails", "Done", 5, "Feature"],
      ["Restore selected database record", "In progress", 5, "Feature"],
      ["Keep filters and sorting in context", "Review", 3, "Feature"],
      ["Guard restore against journal locks", "Done", 3, "Tech"],
      ["Show the originating device label", "Ready", 2, "Feature"],
      ["Handle a delayed server acknowledgement", "Done", 5, "Bug"],
      ["Expose conflict preview before choice", "In progress", 5, "Feature"],
      ["Add a keyboard path through recovery", "Ready", 3, "Feature"],
      ["Verify narrow-screen Resume panel", "Review", 2, "Feature"],
      ["Keep checkpoint payloads bounded", "Done", 3, "Tech"],
      ["Skip inaccessible fields safely", "Ready", 3, "Feature"],
      ["Document local-only versus synced", "Done", 1, "Tech"],
      ["Capture an editor caret position", "In progress", 3, "Feature"],
      ["Test separate browser profiles", "Review", 2, "Tech"],
    ].map(([title, status, points, type]) => ({ title, status, points, type })),
  ],
  "Project plan": [
    ...[
      ["Define the interruption recovery scenario", "Done", "High", -8, -6, 3],
      ["Map browser state that is safe to capture", "Done", "High", -7, -5, 5],
      ["Define a versioned checkpoint schema", "Done", "High", -6, -4, 5],
      ["Persist local checkpoints before network calls", "Done", "High", -5, -3, 5],
      ["Build authenticated checkpoint endpoints", "Done", "High", -4, -2, 8],
      ["Revalidate workspace and page access", "Done", "High", -3, -1, 5],
      ["Add base revisions and conflict branches", "In progress", "High", -2, 2, 8],
      ["Restore navigation and selected database row", "In progress", "High", 0, 4, 6],
      ["Preserve unsynchronized device work", "In progress", "High", 1, 5, 6],
      ["Add clear local, syncing and synced signals", "In progress", "Medium", 2, 6, 4],
      ["Run laptop-to-phone browser rehearsal", "Not started", "High", 4, 7, 3],
      ["Review permission loss during recovery", "Not started", "High", 5, 8, 4],
    ].map(([title, status, priority, start, end, effort]) => ({ title, status, priority, start: dateAt(Number(start)), date: dateAt(Number(end)), effort })),
  ],
  "Product roadmap": [
    ...[
      ["Local checkpoint capture", "Shipped", "Q4", ["Engineering"], -12, -8, 5],
      ["Authenticated cross-device retrieval", "In progress", "Q4", ["Engineering", "Product"], -5, 5, 5],
      ["Permission revalidation before restore", "Planned", "Q4", ["Security", "Engineering"], 3, 15, 5],
      ["Offline queue and reconnection", "In progress", "Q4", ["Engineering"], 5, 20, 5],
      ["Concurrent checkpoint branches", "Planned", "Q1", ["Engineering", "Product"], 18, 35, 4],
      ["Restore selected page and view", "Planned", "Q1", ["Product", "Design"], 25, 45, 4],
    ].map(([title, status, quarter, area, start, end, impact]) => ({ title, status, quarter, area, start: dateAt(Number(start)), end: dateAt(Number(end)), impact })),
  ],
  "Decision log": [
    ...[
      ["Checkpoint schema is versioned", "Decided", "Engineering"],
      ["Save locally before attempting sync", "Decided", "Engineering"],
      ["Never label local-only state as synced", "Decided", "Product"],
      ["Use authenticated sessions for checkpoint APIs", "Decided", "Engineering"],
      ["Recheck permissions at restore time", "Decided", "Organisation"],
      ["Preserve stale-base work as a branch", "Decided", "Engineering"],
      ["Let users choose the branch explicitly", "Proposed", "Product"],
      ["Keep editor snapshots below a fixed size", "Decided", "Engineering"],
      ["Use separate browser profiles for the demo", "Decided", "Product"],
      ["Do not include secrets in captured context", "Decided", "Organisation"],
      ["Show one recovery journey before feature breadth", "Proposed", "Product"],
      ["Keep sample people and addresses fictional", "Decided", "Organisation"],
    ].map(([title, status, area], i) => ({ title, status, area, date: dateAt(i - 8) })),
  ],
  "OKRs": [
    ...[
      ["Make interrupted work recoverable", "Delight customers", 0.9],
      ["Restore context across authenticated devices", "Delight customers", 0.75],
      ["Keep offline edits safe until reconnect", "Delight customers", 0.7],
      ["Detect stale concurrent checkpoints", "Ship faster", 0.8],
      ["Make conflict choices understandable", "Delight customers", 0.55],
      ["Revalidate access before showing protected pages", "Grow the team", 0.9],
      ["Keep the recovery interface accessible", "Delight customers", 0.45],
      ["Make local and server status easy to distinguish", "Ship faster", 0.65],
      ["Rehearse a reproducible WD-01 demo", "Ship faster", 0.6],
    ].map(([title, objective, progress], i) => ({ title, objective, progress, quarter: i < 5 ? "Q4" : "Q1" })),
  ],
  "Content calendar": [
    ...["What a recovery checkpoint saves", "Resume a board on another device", "What stays local while offline", "Permission checks during restore", "How concurrent edits are kept", "A five-minute StateSync walkthrough", "Recovery status: local to synced", "Designing clear conflict choices", "Accessibility in recovery flows", "The UNPAUSE engineering sample"].map((title, i) => ({ title, date: dateAt(i - 3), channel: [["Blog"], ["LinkedIn"], ["Newsletter"], ["Blog", "LinkedIn"]][i % 4], status: ["Published", "Approval", "Draft", "Idea"][i % 4] })),
  ],
  "Task list": [
    ...[
      "Open UNPAUSE Demo Command Center", "Choose the Product Studio workspace", "Open the StateSync component diagram", "Inspect the seeded relationship graph", "Open the Product roadmap and choose a view", "Open the sprint board and select a recovery task", "Add a recognizable draft note on Device A", "Wait until the checkpoint shows synced", "Open a separate browser profile for Device B", "Use a phone-sized responsive viewport", "Sign in to the same account on Device B", "Open Resume and preview the checkpoint", "Restore the real page and selected view", "Confirm the record selection came back", "Check the editor draft and caret position", "Capture the current Device A state", "Set Device A to offline mode", "Make a second identifiable offline edit", "Confirm Device A shows local-only status", "Verify Device B cannot see the unsynced edit", "Restore Device A network connectivity", "Wait for the queued checkpoint to sync", "Edit the same recovery context on Device B", "Submit Device A from its stale base revision", "Inspect the retained conflict branch", "Compare both branches before choosing", "Resolve by explicitly selecting a branch", "Confirm neither branch disappeared silently", "Test a page that is private to another member", "Confirm inaccessible context is not restored", "Repeat sign-in using the exact APP_URL origin", "Check desktop layout at full width", "Check the phone layout at narrow width", "Run the focused page graph tests", "Run the focused recovery tests", "Record the final demo without hiding failures", "Export a backup before the presentation", "Review every sample record for fake personal data", "Return to the main workspace after the demo", "Write down any environment setup needed"].map((title, i) => ({ title, status: ["Done", "In progress", "Not started"][Math.min(2, Math.floor(i / 5))], priority: i < 12 ? "High" : i < 27 ? "Medium" : "Low", date: dateAt(i - 2) })),
  ],
  "Budget plan": [
    { title: "Local-first recovery engineering", category: "People", plan: 12, actual: 10 },
    { title: "Two-device test equipment", category: "Software", plan: 2, actual: 1 },
    { title: "Accessibility review", category: "People", plan: 4, actual: 3 },
    { title: "Demo hosting and domain", category: "Software", plan: 1, actual: 1 },
    { title: "Contingency reserve", category: "Marketing", plan: 2, actual: 0 },
  ],
  "Unpause keyboard shortcuts": [
    ["Quick search", "⌘ K", "Ctrl K", "App"], ["New page", "⌘ N", "Ctrl N", "App"],
    ["Bold", "⌘ B", "Ctrl B", "Editor"], ["Italic", "⌘ I", "Ctrl I", "Editor"],
    ["Undo", "⌘ Z", "Ctrl Z", "Editor"], ["Redo", "⇧ ⌘ Z", "Ctrl Shift Z", "Editor"],
    ["Next flashcard", "Space", "Space", "Flashcards"], ["Show answer", "Enter", "Enter", "Flashcards"],
    ["Start presentation", "P", "P", "Presentation"], ["Next slide", "→", "→", "Presentation"],
    ["Previous slide", "←", "←", "Presentation"], ["Open command palette", "⌘ K", "Ctrl K", "App"],
  ].map(([title, mac, pc, area]) => ({ title, mac, pc, area })),
  "Reading list": [
    ["Designing Data-Intensive Applications", "Martin Kleppmann", "Reading", 5, "Book"],
    ["A Philosophy of Software Design", "John Ousterhout", "Want to read", 0, "Book"],
    ["The Pragmatic Programmer", "David Thomas and Andrew Hunt", "Read", 5, "Book"],
    ["Web Content Accessibility Guidelines", "W3C", "Reading", 0, "Article"],
    ["HTTP Semantics", "IETF RFC 9110", "Want to read", 0, "Article"],
    ["The Twelve-Factor App", "Adam Wiggins", "Read", 4, "Article"],
    ["Reliable browser storage patterns", "UNPAUSE sample note", "Want to read", 0, "Article"],
    ["Conflict-free Replicated Data Types", "Martin Kleppmann", "Want to read", 0, "Article"],
    ["Threat modeling for web applications", "OWASP learning note", "Reading", 0, "Article"],
    ["Accessible interface design", "Product design sample", "Want to read", 0, "Book"],
  ].map(([title, author, status, rating, type]) => ({ title, author, status, rating, type })),
  "Contacts & clients": [
    ["Northstar Demo Account", "Northstar Example Co.", "Conversation", 12000],
    ["Cedar Grove Sample", "Cedar Grove Labs", "Contact", 8000],
    ["Blue Harbor Trial", "Blue Harbor Studio", "Offer", 18000],
    ["Maple Works Pilot", "Maple Works Example", "Won", 24000],
    ["Orbit Systems Follow-up", "Orbit Systems Demo", "Conversation", 15000],
    ["Sunrise Product Team", "Sunrise Example Org", "Contact", 6000],
    ["Riverbend Workspace", "Riverbend Sample Ltd", "Lost", 9000],
    ["Atlas Workflow Review", "Atlas Demo Group", "Offer", 21000],
    ["Juniper Research", "Juniper Example Lab", "Conversation", 11000],
    ["Pinecone Launch Group", "Pinecone Sample Co.", "Contact", 5000],
  ].map(([title, company, stage, value], i) => ({ title, company, stage, value, email: `demo-contact-${i + 1}@example.test`, next: dateAt(i + 1) })),
  "Applications": [
    ["Jordan Sample", "Engineering", "First interview"], ["Taylor Example", "Design", "Assignment"],
    ["Riley Demo", "Sales", "Received"], ["Morgan Fiction", "Engineering", "Second interview"],
    ["Casey Placeholder", "Design", "Offer"], ["Avery Sample", "Sales", "Rejected"],
    ["Quinn Example", "Engineering", "Received"], ["Skyler Demo", "Design", "First interview"],
  ].map(([title, role, stage], i) => ({ title, role, stage, email: `candidate-${i + 1}@example.test`, date: dateAt(i - 4) })),
  "Inventory": [
    ["Demo laptop", "Office", "Good", 2, 850], ["USB-C hub", "Office", "New", 4, 35],
    ["Portable display", "Home office", "Good", 1, 220], ["Backup drive", "Storage", "New", 3, 95],
    ["Wireless keyboard", "Office", "Good", 5, 60], ["Meeting-room camera", "Office", "Repair", 1, 180],
    ["Network adapter", "Storage", "New", 6, 18], ["Headset", "Home office", "Good", 3, 75],
    ["Spare charger", "Storage", "Good", 4, 42], ["Tablet stand", "Office", "New", 2, 28],
    ["Presentation clicker", "Office", "Good", 2, 32], ["Cable kit", "Storage", "New", 8, 12],
  ].map(([title, location, condition, count, price]) => ({ title, location, condition, count, price })),
  "Flashcard database": [
    ...[
      ["What does Device A do first?", "Writes a bounded checkpoint to its local store before trying to sync."],
      ["When can Device B retrieve a checkpoint?", "After authentication and successful server synchronization."],
      ["What is rechecked before restore?", "Workspace membership and access to the referenced page."],
      ["What happens to an unsynced offline edit?", "It stays queued on the originating device until reconnection."],
      ["What is a stale-base conflict?", "A checkpoint submitted against an older workspace revision."],
      ["How does UNPAUSE handle concurrent branches?", "Keeps both branches available for an explicit user choice."],
      ["Is a remembered URL full recovery?", "No; recovery needs the page context and supported UI state too."],
      ["Does the server trust a page id alone?", "No; it revalidates the authenticated user's permissions."],
      ["What should the recovery UI report offline?", "That the checkpoint is local and has not reached the server."],
      ["What must never enter a checkpoint?", "Credentials, tokens, or secret-shaped values."],
      ["What is restored in the WD-01 walkthrough?", "The real page, selected view, filters, open panel, and supported draft context."],
      ["What if a user loses access after capture?", "The server denies retrieval or restore after checking current membership."],
      ["Why save locally before networking?", "So a dropped connection cannot erase the current device's work."],
      ["What proves a checkpoint is cross-device?", "A second authenticated browser retrieves the server-synced checkpoint."],
      ["What does an explicit conflict choice protect?", "It avoids silently overwriting one device's newer work."],
    ].map(([title, back], i) => ({ title, back, tags: [i < 10 ? "Basics" : "Study tips"], type: "Front/back" })),
  ],
  "Vocabulary": [
    ...[
      ["checkpoint", "A saved point containing enough context to resume work."],
      ["synchronization", "Sending and reconciling changes between devices."],
      ["offline queue", "Local changes waiting for a working connection."],
      ["revision", "A numbered state used to detect stale checkpoint updates."],
      ["permission revalidation", "Checking access again before protected data is shown."],
      ["conflict branch", "A preserved alternative created from concurrent work."],
      ["idempotent", "Safe to retry without creating duplicate effects."],
      ["local-first", "Persisting a change locally before depending on a server."],
      ["workspace context", "The page, view, filters, selection, and other safe UI state."],
      ["reconnection", "Restoring connectivity so queued local changes can sync."],
    ].map(([title, translation], i) => ({ title, translation, example: `${title}: ${translation}`, pos: "Noun", lesson: i < 5 ? "Lesson 1" : "Lesson 2" })),
  ],
  "Habit tracker": [
    ...Array.from({ length: 12 }, (_, i) => ({ title: `Sample day ${i + 1}`, date: dateAt(i - 11), sport: i % 2 === 0, read: i % 3 !== 0, water: i % 4 !== 0, mood: 3 + (i % 3) })),
  ],
};

const judgeDemoHtml = `<h2>StateSync Web: a real cross-device recovery demonstration</h2><p><strong>Scenario:</strong> a person is halfway through planning work when the laptop closes. UNPAUSE should continue the same operational context on another authenticated device.</p><h3>Device A — capture and sync</h3><ol><li><p>Sign in and open the Product roadmap or Sprint board.</p></li><li><p>Select a view, set a filter, open a record and scroll to a meaningful position.</p></li><li><p>Change a draft note, then wait for the recovery indicator to confirm server sync.</p></li></ol><h3>Device B — retrieve and restore</h3><ol><li><p>Sign in to the same account on a second browser or phone.</p></li><li><p>Open Resume, preview the latest checkpoint, then restore it.</p></li><li><p>Confirm the real page and supported view context return; membership is checked before protected content is shown.</p></li></ol><h3>Offline and conflict proof</h3><ol><li><p>Disconnect Device A and make another edit. Its checkpoint remains local and is not shown as synced.</p></li><li><p>Reconnect and wait for the pending checkpoint to upload.</p></li><li><p>Submit a second branch based on a stale revision. Confirm both branches remain available and require an explicit choice.</p></li></ol><h3>Acceptance points</h3><ul><li><p>Local persistence is distinct from server sync.</p></li><li><p>Cross-device retrieval requires authentication and permission revalidation.</p></li><li><p>Offline changes stay on Device A until connectivity returns.</p></li><li><p>Concurrent updates do not silently overwrite user work.</p></li></ul>`;

const stateSyncDocs: Record<string, string> = {
  "UNPAUSE System Design": `<h2>System architecture</h2><p>This is the in-app system design map for the running UNPAUSE application. Browser state, authenticated server requests, shared workspace storage, and external services are separate boundaries.</p><div class="mermaid-block" data-mermaid="flowchart LR
  subgraph DEVICE[Browser device]
    UI[Responsive workspace UI]
    CAP[Recovery context capture]
    OFFLINE[Offline queue]
    IDB[(IndexedDB and local browser state)]
    UI --> CAP --> IDB
    UI --> OFFLINE --> IDB
  end
  subgraph APP[Next.js 16 application]
    PROXY[Proxy and request boundary]
    ROUTER[App Router pages and layouts]
    API[Authenticated route handlers]
    AUTH[Session and origin checks]
    PERM[Workspace, page and record permissions]
    DOMAIN[Workspace, editor, database, files, boards, workflows]
    RECOVERY[Checkpoint validation, revision and restore]
    EVENTS[Recovery availability event stream]
    PROXY --> ROUTER
    PROXY --> API
    API --> AUTH --> PERM
    PERM --> DOMAIN
    PERM --> RECOVERY
    RECOVERY --> EVENTS
  end
  subgraph DATA[Persistence]
    ADAPTER[Shared database adapter]
    SQLITE[(SQLite default)]
    POSTGRES[(PostgreSQL optional)]
    FILES[Workspace files and attachments]
    ADAPTER --> SQLITE
    ADAPTER --> POSTGRES
    DOMAIN --> ADAPTER
    RECOVERY --> ADAPTER
    DOMAIN --> FILES
  end
  subgraph CONNECTORS[Optional configured providers]
    AI[AI model provider]
    MAIL[Email and calendar]
    HOOKS[Webhooks, Git and issue sync]
  end
  UI -->|same-origin requests| PROXY
  IDB -->|authenticated checkpoint sync when online| API
  EVENTS -->|minimal changed signal| UI
  DOMAIN -. configured integration .-> AI
  DOMAIN -. configured integration .-> MAIL
  DOMAIN -. configured integration .-> HOOKS"></div><h2>StateSync trust boundary</h2><div class="mermaid-block" data-mermaid="sequenceDiagram
  participant A as Device A browser
  participant L as Local IndexedDB
  participant S as Authenticated UNPAUSE server
  participant D as SQLite or PostgreSQL
  participant B as Device B browser
  A->>L: Capture allowlisted context first
  A->>S: Send checkpoint when online
  S->>S: Authenticate, validate size/schema and compare base revision
  S->>D: Store synced checkpoint or retain conflict branch
  D-->>B: Event stream signals availability
  B->>S: Fetch checkpoint using own session
  S->>S: Revalidate current workspace and resource permissions
  S-->>B: Return permitted checkpoint context
  B->>B: Preview, confirm and restore supported state
  Note over A,L: Offline-only edits remain on Device A until acknowledged"></div><h2>Workspace data model</h2><div class="mermaid-block" data-mermaid="flowchart TD
  USER[User and session] --> MEMBER[Workspace membership]
  MEMBER --> WORKSPACE[Workspace]
  WORKSPACE --> SPACE[Spaces]
  SPACE --> PAGE[Pages]
  PAGE --> DOC[Document state and version history]
  PAGE --> DBVIEW[Database schema and saved views]
  DBVIEW --> ROW[Records and record documents]
  PAGE --> FILE[Attachments and media]
  USER --> DEVICE[Recovery device sessions]
  DEVICE --> CP[Versioned recovery checkpoints]
  CP --> HEAD[Workspace checkpoint revision head]
  USER --> ACTIVITY[Comments, notifications and audit events]
  WORKSPACE --> AUTOMATION[Workflow and integration records]"></div><p>The current demo uses real workspace pages and records. AI, mail, calendar and other external providers require their own configuration; no sample credential or provider response is fabricated.</p>`,
  "StateSync component diagram": `<h2>WD-01 component boundaries</h2><div class="mermaid-block" data-mermaid="flowchart LR\n  subgraph A[Device A — authenticated browser]\n    UI[Real workspace UI] --> CAP[Context capture adapter]\n    CAP --> IDB[(Account-scoped IndexedDB)]\n    IDB --> Q[Retryable sync queue]\n  end\n  Q -->|online request| API[Authenticated Recovery API]\n  API --> AUTH[Session and membership checks]\n  AUTH --> VAL[Schema, size, secret and revision validation]\n  VAL --> DB[(Server checkpoint store)]\n  DB --> EVT[Changed signal]\n  EVT --> B[Device B session]\n  B --> PREVIEW[Checkpoint preview]\n  PREVIEW --> PERM[Recheck page and workspace access]\n  PERM --> RESTORE[Restore real page and supported UI state]\n  Q -. offline .-> IDB"></div><h3>Trust boundaries</h3><p>IndexedDB belongs to a browser. Server storage is the shared source for other devices. The event stream signals change only; each device fetches details with its own session and permissions.</p>`,
  "Offline and reconnection sequence": `<h2>Queued locally, synchronized honestly</h2><div class="mermaid-block" data-mermaid="sequenceDiagram\n  participant A as Device A\n  participant L as Local IndexedDB\n  participant N as Network\n  participant S as Recovery API\n  A->>L: Capture bounded context\n  L-->>A: Local checkpoint saved\n  A->>N: Attempt sync\n  N--xA: Connection unavailable\n  A-->>A: Show offline / local-only state\n  A->>L: Keep newer edits queued\n  N-->>A: Connection returns\n  A->>S: Retry authenticated checkpoint\n  S->>S: Validate session, membership and revision\n  S-->>A: Acknowledge exact checkpoint\n  A-->>A: Show synchronized state"></div><p>Demo check: Device B must not see the local-only draft before the retry succeeds.</p>`,
  "Concurrent checkpoint branch diagram": `<h2>Stale-base conflict resolution</h2><div class="mermaid-block" data-mermaid="flowchart TD\n  BASE[Shared revision 12] --> A[Device A captures branch A]\n  BASE --> B[Device B captures branch B]\n  A --> SA[Server accepts A as revision 13]\n  B --> STALE[Branch B arrives with base 12]\n  SA --> STALE\n  STALE --> KEEP[Keep A and B as separate selectable checkpoints]\n  KEEP --> CHOOSE[User previews and explicitly chooses a branch]\n  CHOOSE --> HEAD[Chosen branch becomes current]\n  CHOOSE -. other branch remains in history .-> ARCHIVE[Recoverable branch history]"></div><p>The current sample demonstrates explicit branch selection. It does not claim automatic field-by-field merging.</p>`,
  "Permission gate and privacy diagram": `<h2>Permission check before protected restore</h2><div class="mermaid-block" data-mermaid="flowchart LR\n  REQ[Device B requests checkpoint] --> SESSION{Authenticated session?}\n  SESSION -->|no| DENY[Reject request]\n  SESSION -->|yes| MEMBER{Current workspace membership?}\n  MEMBER -->|no| DENY\n  MEMBER -->|yes| PAGE{Current page permission?}\n  PAGE -->|no| DENY\n  PAGE -->|yes| SAFE[Validate bounded safe context]\n  SAFE --> SHOW[Preview checkpoint]\n  SHOW --> CONFIRM[User confirms restore]\n  CONFIRM --> SAVE[Preserve current local state]\n  SAVE --> APPLY[Apply supported context]"></div><h3>Payload boundary</h3><p>Do not capture passwords, session cookies, API keys, or secret-shaped fields. Revalidate permissions at retrieval and immediately before restore.</p>`,
  "Recovery lifecycle diagram": `<h2>Checkpoint lifecycle and truthful states</h2><div class="mermaid-block" data-mermaid="stateDiagram-v2\n  [*] --> Captured\n  Captured --> Local: IndexedDB write succeeds\n  Local --> Syncing: online + authenticated\n  Syncing --> Synced: server acknowledges same capture\n  Syncing --> Local: network failure; retain queue\n  Local --> Syncing: reconnect and retry\n  Syncing --> Conflict: stale base revision\n  Conflict --> Synced: user chooses branch and server accepts\n  Conflict --> Local: retain unsent branch\n  Synced --> Restored: access rechecked and user confirms\n  Restored --> Captured: later work creates next checkpoint"></div><p>Every state shown to the person should match the local queue and server acknowledgement.</p>`,
  "Device A to Device B architecture": `<h2>Two-device handoff</h2><div class="mermaid-block" data-mermaid="sequenceDiagram\n  participant A as Laptop — Device A\n  participant API as UNPAUSE Recovery API\n  participant DB as Shared checkpoint database\n  participant B as Phone — Device B\n  A->>A: Save route, page, view, filter and bounded draft locally\n  A->>API: Upload checkpoint with base revision\n  API->>API: Verify authenticated account and membership\n  API->>DB: Store validated checkpoint\n  DB-->>B: Send checkpoint-changed signal\n  B->>API: Fetch summaries using own session\n  API->>API: Recheck page access\n  API-->>B: Return only accessible checkpoint\n  B->>B: Preview, confirm and restore workspace context"></div>`,
};

const additionalDiagrams: [string, string, string, string][] = [
  ["WD-01 acceptance journey", "Acceptance journey from real work to restored work", `flowchart LR
    WORK[Work in real workspace] --> CAP[Capture meaningful context]
    CAP --> LOCAL[Persist locally first]
    LOCAL --> SYNC[Sync securely when online]
    SYNC --> SIGNIN[Authenticate Device B]
    SIGNIN --> CHECK[Revalidate page permission]
    CHECK --> RESTORE[Restore real workflow]
    LOCAL -. offline edits stay on Device A .-> QUEUE[Pending local queue]
    QUEUE -->|reconnect| SYNC
    SYNC --> CONFLICT{Stale concurrent revision?}
    CONFLICT -->|yes| BRANCH[Keep both branches]
    BRANCH --> CHOICE[User chooses explicitly]`, "WD-01 acceptance: local capture, secure sync, authenticated cross-device retrieval, permission check, restore, offline retention and conflict handling."],
  ["Checkpoint context payload map", "Safe fields in a bounded checkpoint", `flowchart TD
    CTX[Checkpoint context] --> ROUTE[Workspace and route]
    CTX --> PAGE[Page and record reference]
    CTX --> VIEW[Selected view and filters]
    CTX --> POS[Scroll, selection and open panel]
    CTX --> DRAFT[Bounded supported editor draft]
    CTX --> VALID[Schema and payload size validation]
    VALID --> SECRET{Secret-shaped value?}
    SECRET -->|yes| REJECT[Reject or omit unsafe payload]
    SECRET -->|no| STORE[Store safe checkpoint]
    SECRET -. never capture .-> CRED[Credentials and tokens]`, "The sample separates resumable UI context from credentials and other secret material."],
  ["Local context capture pipeline", "How a UI change becomes a local recovery point", `flowchart LR
    NAV[Navigation or editor change] --> ADAPT[Capture adapter]
    ADAPT --> DEBOUNCE[Debounce and normalize]
    DEBOUNCE --> BOUND[Apply allowlist and size bounds]
    BOUND --> LOCAL[(IndexedDB checkpoint)]
    LOCAL --> STATUS[Show local state]
    LOCAL --> QUEUE[Retryable outbox]
    QUEUE --> NET{Online and signed in?}
    NET -->|no| WAIT[Retain locally]
    NET -->|yes| POST[Authenticated sync request]`, "Capture begins at a real workspace interaction and saves locally before any network request."],
  ["Authentication and session lifecycle", "Identity boundary for the two devices", `sequenceDiagram
    participant A as Device A
    participant S as Session service
    participant R as Recovery API
    participant B as Device B
    A->>S: Sign in
    S-->>A: Account session
    A->>R: Submit checkpoint under session
    R->>R: Resolve user from session, never request body
    B->>S: Sign in to same account
    S-->>B: Device B session
    B->>R: Request checkpoint summary
    R->>R: Resolve Device B identity independently
    R-->>B: Return permitted summary only`, "The account identity comes from each authenticated session; the client cannot name another user as the checkpoint owner."],
  ["Permission revocation flow", "Access loss after a checkpoint is created", `flowchart TD
    SAVE[Checkpoint saved while member] --> CHANGE[Membership or page access changes]
    CHANGE --> REQUEST[Device B requests restore]
    REQUEST --> SESSION{Session valid?}
    SESSION -->|no| DENY[Reject]
    SESSION -->|yes| MEMBER{Still a workspace member?}
    MEMBER -->|no| DENY
    MEMBER -->|yes| PAGE{Still allowed to read page?}
    PAGE -->|no| DENY
    PAGE -->|yes| PREVIEW[Preview permitted context]
    PREVIEW --> CONFIRM[User confirms restore]`, "A previously synchronized checkpoint does not grant a lasting right to protected workspace content."],
  ["Restore transaction sequence", "Preserve current work while restoring older context", `sequenceDiagram
    participant U as User
    participant B as Device B
    participant API as Recovery API
    participant DB as Workspace database
    U->>B: Choose checkpoint preview
    B->>API: Fetch checkpoint by id
    API->>DB: Recheck membership and page access
    DB-->>API: Current permissions
    API-->>B: Permitted bounded context
    U->>B: Confirm restore
    B->>B: Save current state as local checkpoint
    B->>B: Validate referenced route and view
    B->>B: Restore supported context`, "Restore keeps a local recovery point of the current device before applying an older checkpoint."],
  ["Sync retry and acknowledgement", "Retry without mislabeling newer work", `sequenceDiagram
    participant C as Capture adapter
    participant Q as Local queue
    participant API as Recovery API
    C->>Q: Store capture timestamp T1
    Q->>API: Send T1
    C->>Q: Newer capture timestamp T2
    API--xQ: T1 response delayed or network fails
    Q->>Q: Keep T2 pending
    API-->>Q: Acknowledge T1 only
    Q->>Q: Do not mark T2 synchronized
    Q->>API: Retry T2 with current base revision
    API-->>Q: Acknowledge exact T2
    Q-->>C: Show synchronized through T2`, "Only the exact capture the server acknowledges can be shown as synchronized."],
  ["Device registry lifecycle", "Recognize and manage trusted device checkpoints", `stateDiagram-v2
    [*] --> FirstAuthenticatedVisit
    FirstAuthenticatedVisit --> Registered: create stable device identity
    Registered --> Capturing: workspace context changes
    Capturing --> LocalOnly: offline or server unavailable
    LocalOnly --> Syncing: authenticated reconnect
    Syncing --> Current: server accepts revision
    Current --> Stale: newer device revision arrives
    Stale --> ConflictReview: branches share old base
    ConflictReview --> Current: user chooses retained branch
    Registered --> Revoked: user removes device
    Revoked --> [*]`, "Device labels identify the origin of work; they do not replace authentication or workspace permissions."],
  ["Recovery error and fallback paths", "Keep user work recoverable when a step fails", `flowchart TD
    CAPTURE[Capture context] --> SIZE{Within safe size limit?}
    SIZE -->|no| OMIT[Omit oversized editor snapshot]
    SIZE -->|yes| LOCAL[Persist locally]
    OMIT --> LOCAL
    LOCAL --> CONNECT{Network available?}
    CONNECT -->|no| QUEUE[Keep pending locally]
    CONNECT -->|yes| AUTH{Session still valid?}
    AUTH -->|no| SIGNIN[Ask user to sign in]
    AUTH -->|yes| BASE{Base revision current?}
    BASE -->|no| BRANCH[Retain conflict branch]
    BASE -->|yes| ACK[Server accepts checkpoint]
    QUEUE --> CONNECT
    SIGNIN --> CONNECT`, "Failure paths preserve local work and report the state that actually occurred."],
  ["Recovery notifications signal flow", "Signal changes without leaking checkpoint payloads", `sequenceDiagram
    participant DB as Checkpoint store
    participant EVT as Event stream
    participant B as Device B
    participant API as Session-scoped API
    DB->>EVT: Checkpoint changed or revoked
    EVT-->>B: Send minimal ready/changed signal
    B->>API: Fetch summary with own session
    API->>API: Recheck membership and permissions
    API-->>B: Return permitted summary
    B->>API: Request selected checkpoint
    API->>API: Revalidate before restore
    API-->>B: Return bounded authorized context`, "The event stream is a signal only; it does not broadcast checkpoint contents."],
  ["Project and sprint delivery cycle", "Connect roadmap intent to shipped work", `flowchart LR
    IDEA[Outcome and customer need] --> ROADMAP[Quarterly roadmap]
    ROADMAP --> PLAN[Project plan and dependencies]
    PLAN --> BACKLOG[Prioritized sprint backlog]
    BACKLOG --> BOARD[Ready, doing, review, done]
    BOARD --> RELEASE[Release and evidence]
    RELEASE --> RETRO[Retrospective actions]
    RETRO --> ROADMAP`, "Sample delivery cycle connecting the roadmap, project plan, sprint board and retrospective."],
  ["Meeting lifecycle and action tracking", "Turn a meeting into follow-through", `flowchart TD
    PREP[Agenda and pre-read] --> SESSION[Meeting with notes]
    SESSION --> DECISION[Decisions and rationale]
    SESSION --> ACTIONS[Owners and due dates]
    ACTIONS --> TASKS[Task list and calendar]
    TASKS --> CHECK[Next meeting checks actions]
    CHECK --> SESSION
    SESSION --> LOG[Meeting log with minutes status]`, "Use the meeting notes, 1:1 template, retrospective and calendar-backed meeting log together."],
  ["Calendar planning and publishing cycle", "Coordinate dates, channels and owners", `flowchart LR
    IDEA[Content idea] --> PLAN[Calendar date and channel]
    PLAN --> DRAFT[Draft and owner]
    DRAFT --> REVIEW[Approval]
    REVIEW -->|changes requested| DRAFT
    REVIEW -->|approved| SCHEDULE[Scheduled publication]
    SCHEDULE --> PUBLISH[Published item]
    PUBLISH --> REVIEWDATA[Review outcome and next idea]
    REVIEWDATA --> IDEA`, "The content calendar supports date, channel and status views; these are sample records, not live publications."],
  ["Application survey response flow", "Collect feedback as structured form data", `flowchart TD
    OWNER[Workspace owner builds survey] --> PREVIEW[Preview questions and conditions]
    PREVIEW --> SHARE[Share selected form]
    SHARE --> RESPONSE[Respondent submits answers]
    RESPONSE --> VALIDATE[Validate answers and limits]
    VALIDATE --> STORE[Store response in survey database]
    STORE --> SUMMARY[Review response table and charts]
    SUMMARY --> ACTION[Create follow-up tasks]
    ACTION --> OWNER`, "The seeded survey is a real form database template; sample content is kept within the local workspace."],
  ["Flashcard spaced repetition cycle", "How study records move through reviews", `stateDiagram-v2
    [*] --> NewCard
    NewCard --> Due: card enters study deck
    Due --> Again: answer not recalled
    Again --> DueSoon: short retry interval
    Due --> Hard: recalled with effort
    Due --> Good: recalled correctly
    Due --> Easy: answer was immediate
    Hard --> Scheduled: shorter interval
    Good --> Scheduled: interval grows
    Easy --> Scheduled: longer interval
    Scheduled --> Due: next review time arrives`, "The flashcard database contains StateSync concepts and supports an actual study view."],
  ["AI context and privacy boundary", "Review what AI may read before requesting assistance", `flowchart LR
    PERSON[Signed-in user] --> SELECT[Select page or records]
    SELECT --> POLICY[Check AI feature and provider settings]
    POLICY --> ACCESS[Check AI access controls]
    ACCESS -->|blocked| STOP[Do not send selected context]
    ACCESS -->|allowed| PROMPT[Compose request with bounded context]
    PROMPT --> PROVIDER[Configured AI provider]
    PROVIDER --> DRAFT[Return draft or analysis]
    DRAFT --> REVIEW[User checks and edits result]
    REVIEW --> SAVE[User decides whether to save]
    KEY[Provider credential] -. server-side configuration only .-> POLICY`, "AI is an app capability; live provider calls require configuration and explicit context access."],
  ["Local data, sync and export boundaries", "Where workspace and recovery data live", `flowchart LR
    EDIT[Workspace edit] --> APPDB[(Local server SQLite workspace data)]
    EDIT --> LOCALCTX[(Browser IndexedDB recovery context)]
    LOCALCTX -->|authenticated sync| CHECKPOINT[(Server checkpoint records)]
    APPDB --> EXPORT[Workspace archive or JSON export]
    CHECKPOINT --> RESTORE[Permission-checked device resume]
    EXPORT --> BACKUP[Local backup destination chosen by owner]
    LOCALCTX -. browser storage is device-specific .-> DEVICE[Originating browser]`, "Workspace persistence, browser-local recovery state, synchronized checkpoints and exports have distinct storage roles."],
  ["WD-01 verification matrix", "Demonstrate each acceptance point with observable evidence", `flowchart TD
    A[Device A real page and view] --> B[Checkpoint saved locally]
    B --> C[Online sync acknowledged]
    C --> D[Device B authenticated]
    D --> E[Current membership checked]
    E --> F[Real page and supported view restored]
    G[Device A offline edit] --> H[Visible as local-only]
    H --> I[Reconnect and sync]
    J[Two changes from same base] --> K[Conflict branch retained]
    K --> L[User selects branch explicitly]
    L --> C`, "Each acceptance point should be shown in the running app, not inferred from a static diagram."],
  ["StateSync threat boundary", "Threats and controls in the recovery path", `flowchart TD
    CLIENT[Untrusted browser input] --> SCHEMA[Strict schema and payload bounds]
    SCHEMA --> SECRET[Reject secret-shaped context]
    SECRET --> SESSION[Derive owner from authenticated session]
    SESSION --> MEMBER[Check current workspace membership]
    MEMBER --> PAGE[Check current page access]
    PAGE --> REVISION[Compare base revision]
    REVISION --> STORE[Persist authorized checkpoint]
    STORE --> AUDIT[Record security-relevant event]
    SIGNAL[Minimal change signal] --> FETCH[Recipient fetches under own session]
    FETCH --> MEMBER`, "This diagram highlights server-side validation, identity derivation, permission checks and stale-base conflict handling."],
  ["Workspace relationship map", "Core demo objects and how they relate", `erDiagram
    ACCOUNT ||--o{ SESSION : authenticates
    ACCOUNT ||--o{ MEMBERSHIP : joins
    WORKSPACE ||--o{ MEMBERSHIP : contains
    WORKSPACE ||--o{ SPACE : groups
    SPACE ||--o{ PAGE : organizes
    PAGE ||--o{ RECORD : contains
    ACCOUNT ||--o{ CHECKPOINT : captures
    WORKSPACE ||--o{ CHECKPOINT : scopes
    PAGE ||--o{ CHECKPOINT : references
    ACCOUNT ||--o{ DEVICE : registers
    ACCOUNT { string id }
    SESSION { string token }
    MEMBERSHIP { string role }
    WORKSPACE { string id }
    SPACE { string name }
    PAGE { string title }
    RECORD { string id }
    CHECKPOINT { int revision }
    DEVICE { string label }`, "Conceptual relationship map for the real workspace and checkpoint concepts used in the demo."],
  ["Hackathon demonstration timeline", "A short sequence for the live presentation", `gantt
    title WD-01 StateSync live demo
    dateFormat YYYY-MM-DD
    axisFormat %d %b
    section Device A
    Open filtered sprint board       :a1, ${dateAt(0)}, 1d
    Capture and confirm server sync  :a2, after a1, 1d
    section Device B
    Authenticate and preview         :b1, after a2, 1d
    Revalidate and restore           :b2, after b1, 1d
    section Reliability proof
    Offline edit then reconnect      :c1, after b2, 1d
    Choose concurrent branch         :c2, after c1, 1d`, "An editable talk track timeline; the demo itself should be performed in the two real app sessions."],
  ["User journey from interruption to resume", "What the person sees at each handoff", `journey
    title Resume unfinished workspace work
    section Device A
      Work in project board: 5: User
      Capture current context: 4: UNPAUSE
      Go offline: 2: Network
    section Device B
      Sign in to same account: 4: User
      Preview available checkpoint: 4: UNPAUSE
      Confirm restore: 5: User
      Continue the same task: 5: User`, "Keep the UI quiet while the platform explains whether work is local, syncing, synced or conflicted."],
  ["Local sample workspace map", "Find the strongest pages for a product walkthrough", `mindmap
  root((UNPAUSE demo))
    StateSync and recovery
      WD-01 judge demo script
      Device A to Device B architecture
      Offline and reconnection sequence
      Concurrent checkpoint branch diagram
      Permission gate and privacy diagram
    Product Studio
      Product roadmap
      Sprint board
      Meeting log calendar
      Workflow drafts
    Learning and operations
      Flashcards
      Vocabulary
      Habit tracker
      Event planner`, "Use this map to navigate the preloaded workspaces during a live product demonstration."],
];

for (const [title, heading, chart, explanation] of additionalDiagrams) {
  stateSyncDocs[title] = `<h2>${heading}</h2><div class="mermaid-block" data-mermaid="${chart}"></div><p>${explanation}</p>`;
}

const meetingDocs: Record<string, string> = {
  "Kickoff — WD-01 StateSync": `<p><strong>Sample meeting record · Product and engineering</strong></p><p><strong>Goal:</strong> align on the demonstrable recovery journey.</p><h2>Agenda</h2><ol><li><p>What context is captured?</p></li><li><p>How is server synchronization shown truthfully?</p></li><li><p>What must Device B revalidate?</p></li><li><p>How do we demonstrate offline and concurrent edits?</p></li></ol><h2>Decisions</h2><ul><li><p>Use the existing roadmap and sprint board as the real working pages.</p></li><li><p>Show local-only, syncing, synced, offline and conflict states distinctly.</p></li><li><p>Require an explicit branch choice for stale revisions.</p></li></ul><h2>Actions</h2>${tasks(task("Capture a reproducible Device A scenario"), task("Rehearse Device B permission check"), task("Prepare an offline reconnection walkthrough"))}`,
  "1:1 — Demo readiness": `<p><strong>Sample recurring 1:1 note · No real personal details</strong></p><h2>Check-in</h2><p>How sustainable does the demo preparation feel this week? What support or focus time is needed?</p><h2>Progress</h2><ul><li><p>One clear cross-device recovery story.</p></li><li><p>Sample workspaces are populated and the scenario stays editable.</p></li></ul><h2>Feedback</h2><p>Keep the narration concrete: show what is saved locally, what has synchronized, and what Device B rechecks.</p><h2>Agreements</h2>${tasks(task("Keep the demo under five minutes"), task("Label all sample records clearly"), task("Verify both-device sign-in before presenting"))}`,
  "Sprint retrospective — continuity": `<p><strong>Sample retrospective · Sprint continuity</strong></p><div data-columns="true"><div data-column="true"><h3>Went well</h3><ul><li><p>Real workspace pages make restoration visible.</p></li><li><p>The local queue keeps offline edits recoverable.</p></li></ul></div><div data-column="true"><h3>Needs attention</h3><ul><li><p>Explain that a local checkpoint is not yet available to another device.</p></li><li><p>Rehearse the conflict branch choice without rushing.</p></li></ul></div></div><h2>Actions</h2>${tasks(task("Practice narrating the sync status"), task("Check board, filter and open record restore"), task("Keep current branch recoverable before restoring another"))}`,
};

await startOpening();
if (database().backend !== "sqlite") throw new Error("This local demo seeder requires the configured SQLite database.");

const userRow = await one<Record<string, unknown> & { id: string; name: string; email: string; disabled: number; created_at: string }>(
  "SELECT * FROM users WHERE lower(email)=? AND disabled=0 ORDER BY created_at LIMIT 1",
  email,
);
if (!userRow) throw new Error(`No active local account found for ${email}.`);
const session = await one<{ groups_json: string }>(
  "SELECT groups_json FROM sessions WHERE user_id=? ORDER BY COALESCE(last_seen,0) DESC, expires DESC LIMIT 1",
  userRow.id,
);
let groups: string[] = [];
try { groups = JSON.parse(session?.groups_json || "[]"); } catch { groups = []; }
const user = { ...userRow, groups, isAdmin: groups.includes(adminGroup()) } as unknown as Identity;
const settings = await instanceSettings();
const aiDisabled = settings.modulesOff.includes("ai");
const formDisabled = settings.modulesOff.includes("forms");
const catalog = catalogFor("en");
const result: { existingWorkspace: string; workspaceNames: string[]; createdWorkspaces: string[]; recoverySamplePagesPresent: number; templatePagesAddedThisRun: number; extraRowsAdded: number; diagramsAdded: number; meetingNotesAdded: number; workflowDraftsAdded: number; graphNodes: number; graphEdges: number; graphPairs: number; graphExpectedPairs: number; demoPagesPresent: number; skipped: string[]; aiAvailable: boolean } = {
  existingWorkspace: "", workspaceNames: [], createdWorkspaces: [], recoverySamplePagesPresent: 0, templatePagesAddedThisRun: 0, extraRowsAdded: 0, diagramsAdded: 0, meetingNotesAdded: 0, workflowDraftsAdded: 0, graphNodes: 0, graphEdges: 0, graphPairs: 0, graphExpectedPairs: 0, demoPagesPresent: 0, skipped: [], aiAvailable: !aiDisabled,
};

async function addRows(workspaceId: string, pageTitle: string, records: Record<string, unknown>[]) {
  const page = await one<{ id: string }>("SELECT id FROM pages WHERE workspace_id=? AND title=? AND deleted_at IS NULL LIMIT 1", workspaceId, pageTitle);
  if (!page) return;
  const knownRows = await all<{ cells: string }>("SELECT cells FROM rows WHERE page_id=?", page.id);
  const known = new Set(knownRows.map((r) => { try { return JSON.parse(r.cells).title; } catch { return undefined; } }).filter((x) => typeof x === "string"));
  let position = knownRows.length;
  for (const cells of records) {
    if (typeof cells.title !== "string" || known.has(cells.title)) continue;
    await transaction(async () => {
      await run("INSERT INTO rows(id,page_id,cells,position,created_by,updated_by,content) VALUES(?,?,?,?,?,?,?)", id(), page.id, JSON.stringify(cells), position++, user.id, user.id, "");
    }, user);
    known.add(cells.title);
    result.extraRowsAdded++;
  }
}

async function addHtmlPages(workspaceId: string, spaceId: string, pages: Record<string, string>, countAsDiagram = false) {
  for (const [title, html] of Object.entries(pages)) {
    const existing = await one<Page>("SELECT * FROM pages WHERE workspace_id=? AND title=? AND deleted_at IS NULL LIMIT 1", workspaceId, title);
    if (existing) {
      // Repair the one in-app architecture page if an earlier seed wrote an
      // unclosed Mermaid attribute. Do not overwrite later user edits.
      if (title === "UNPAUSE System Design") {
        const current = await one<{ html: string }>("SELECT html FROM documents WHERE page_id=?", existing.id);
        if (current?.html.includes("AUTOMATION[Workflow and integration records]&lt;/div&gt;")) {
          await transaction(async () => run("UPDATE documents SET html=?,state=? WHERE page_id=?", html, htmlState(html), existing.id), user);
        }
      }
      continue;
    }
    await transaction(async () => {
      const pageId = await createPage(workspaceId, spaceId, user.id, title, "document");
      await run("UPDATE documents SET html=?,state=? WHERE page_id=?", html, htmlState(html), pageId);
    }, user);
    if (countAsDiagram) result.diagramsAdded++;
    else result.meetingNotesAdded++;
  }
}

async function addWorkflowDraft(workspaceId: string, spaceId: string, title: string, parentId: string, triggerType: "trigger.manual" | "trigger.schedule") {
  const exists = await one("SELECT 1 FROM pages WHERE workspace_id=? AND title=? AND deleted_at IS NULL", workspaceId, title);
  if (exists) return;
  const triggerId = "n_demo01";
  const actionId = "n_demo02";
  const graph = workflowGraphSchema.parse({
    settings: { timeZone: "Asia/Kolkata", triggerOnOwnChanges: false, limits: {} },
    nodes: [
      {
        id: triggerId, type: triggerType, typeVersion: 1, label: triggerType === "trigger.manual" ? "Run demo" : "Weekly review", note: "Sample draft; activate only after reviewing its scope.", position: { x: 80, y: 140 }, disabled: false,
        config: triggerType === "trigger.manual" ? { inputs: [], who: "editors" } : { freq: "weekly", interval: 1, weekday: 1, time: "09:00", timeZone: "Asia/Kolkata" },
      },
      {
        id: actionId, type: "action.page.create", typeVersion: 1, label: "Create review page", note: "Creates one page only when this draft is deliberately activated and run.", position: { x: 420, y: 140 }, disabled: false,
        config: { parent: parentId, title: "Workflow generated recovery review", template: "", tags: [], blocks: [{ type: "heading", level: 2, text: "Checkpoint review" }, { type: "paragraph", text: "Review local, synced, offline and conflict states before the next demo." }, { type: "task", text: "Confirm the Device B permission check", checked: false }] },
      },
    ],
    edges: [{ id: "e_demo01", from: { node: triggerId, port: "out" }, to: { node: actionId, port: "in" } }],
  });
  await transaction(async () => {
    const pageId = await createPage(workspaceId, spaceId, user.id, title, "workflow");
    const doc = graphDoc(graph);
    try {
      await run("UPDATE workflow_drafts SET state=?,generation=?,updated_by=?,updated_at=? WHERE page_id=?", Y.encodeStateAsUpdate(doc), id(), user.id, Date.now(), pageId);
      await run("UPDATE documents SET html=? WHERE page_id=?", graphSummary(graph), pageId);
    } finally { doc.destroy(); }
  }, user);
  result.workflowDraftsAdded++;
}

const escapeHtml = (value: string) => value.replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" })[character]!);
const pageLink = (page: Page, label = page.title) => `<a href="/#page=${page.id}">${escapeHtml(label)}</a>`;

async function ensureTourPage(workspaceId: string, spaceId: string, title: string, keys: string[], learning = false) {
  let page = await one<Page>("SELECT * FROM pages WHERE workspace_id=? AND title=? AND deleted_at IS NULL LIMIT 1", workspaceId, title);
  if (page) return page;
  const entries: string[][] = [["Capability", "What it demonstrates", "Open sample"]];
  for (const key of keys) {
    const template = catalog[key];
    if (!template) continue;
    const sample = await one<Page>("SELECT * FROM pages WHERE workspace_id=? AND title=? AND deleted_at IS NULL LIMIT 1", workspaceId, template.name);
    if (sample) entries.push([escapeHtml(template.name), escapeHtml(template.description), pageLink(sample, "Open")]);
  }
  const featureRows = learning
    ? [
      ["Study decks", "Review cards with a real study view and spaced repetition."],
      ["Vocabulary practice", "Practice definitions, examples, and reverse recall."],
      ["Reading list", "Track reading status, ratings, authors, and media type."],
      ["Habits", "Record daily habits and mood values in a calendar-friendly table."],
      ["Operations records", "Explore fictional CRM, hiring, inventory, and shortcut examples."],
      ["Workspace continuity", "Every page can be captured and resumed through the shared recovery system."],
    ]
    : [
      ["Documents and editor", "Create pages, write rich text, add tasks, files, comments, and linked references."],
      ["Databases and views", "Use editable tables, boards, calendars, timelines, filters, sorts, and charts."],
      ["Project planning", "Connect outcomes, roadmaps, OKRs, sprint work, decisions, and follow-up tasks."],
      ["Meetings and knowledge", "Record agendas, minutes, 1:1s, retrospectives, FAQs, wiki pages, and action items."],
      ["Visual workspace", "Create diagrams, whiteboards, workflow drafts, and graph-linked pages."],
      ["Offline and recovery", "Keep local changes queued, sync checkpoints when online, restore context, and review conflicts."],
      ["AI tools", aiDisabled ? "AI is disabled in this instance." : "Connect a provider in Settings → AI for live responses; this sample does not include a provider key."],
      ["Sharing and integrations", "Use configured sharing, calendar, mail, webhooks, import/export, and API tools where enabled."],
    ];
  const html = `<h1>${escapeHtml(title)}</h1><p><strong>Demo workspace guide.</strong> The records in this workspace are editable fictional sample data. They are here to show how the product’s real workspace tools fit together.</p><h2>Capability catalog</h2>${table(entries)}<h2>What you can do here</h2>${table([["Area", "What it does"], ...featureRows.map(([a, b]) => [escapeHtml(a), escapeHtml(b)])])}<h2>${learning ? "Suggested learning and operations tour" : "Suggested WD-01 demonstration"}</h2>${learning ? tasks(task("Open the Flashcard database and start a study session"), task("Open Vocabulary and practice a reverse card"), task("Filter the Reading list by status"), task("Update a habit entry and inspect the calendar view"), task("Open the Operations Graph to follow linked sample records")) : tasks(task("Open the Product roadmap and choose a useful view"), task("Select a record on the Sprint board and add an unfinished note"), task("Open the Recovery Lab and capture the current context"), task("Sign in through another browser profile and open Resume"), task("Try the offline and conflict steps shown in the WD-01 judge script"))}<h2>Sample data and service boundaries</h2><p>Sample names, companies, and email addresses use fictional example values. External AI, mail, calendar, and messaging providers require configuration; the sample never pretends that an unconfigured provider is live.</p>`;
  await transaction(async () => {
    const pageId = await createPage(workspaceId, spaceId, user.id, title, "document");
    await run("UPDATE documents SET html=?,state=? WHERE page_id=?", html, htmlState(html), pageId);
  }, user);
  result.templatePagesAddedThisRun++;
  page = await one<Page>("SELECT * FROM pages WHERE workspace_id=? AND title=? AND deleted_at IS NULL LIMIT 1", workspaceId, title);
  if (!page) throw new Error(`Could not create demo guide ${title}.`);
  return page;
}

// Add a real, navigable page reference without replacing the user's sample
// content. Existing references are treated as already seeded, so reruns are
// idempotent even if the editor has normalized the surrounding HTML.
async function connectDemoPages(source: Page, targets: Page[], relation = "Related demo material") {
  const doc = await one<{ html: string }>("SELECT html FROM documents WHERE page_id=?", source.id);
  if (!doc) return;
  let html = doc.html || "";
  let changed = false;
  for (const target of targets) {
    if (source.id === target.id || html.includes(`href="/#page=${target.id}"`)) continue;
    html += `<p><strong>${escapeHtml(relation)}:</strong> ${pageLink(target)}.</p>`;
    changed = true;
  }
  if (changed) await transaction(async () => {
    await run("UPDATE documents SET html=?,state=? WHERE page_id=?", html, htmlState(html), source.id);
  }, user);
}

// The two curated demo workspaces intentionally use a complete page graph:
// every page pair has at least one real, navigable link in a document. This is
// showcase seed content only; ordinary user pages are never modified here.
async function connectAllDemoPages(pages: Page[], graph: Awaited<ReturnType<typeof pageGraph>>) {
  const visibleIds = new Set(graph.nodes.map((node) => node.id).filter((id) => pages.some((page) => page.id === id)));
  const visiblePages = pages.filter((page) => visibleIds.has(page.id));
  const docs = new Map<string, string>();
  for (const page of visiblePages) {
    const doc = await one<{ html: string }>("SELECT html FROM documents WHERE page_id=?", page.id);
    docs.set(page.id, doc?.html || "");
  }
  // Inspect the actual stored page references. The graph API also folds
  // aliases, child pages, and record references, so its edge set is not the
  // right source for deciding whether each visible page pair has a link.
  const linkedPairs = new Set<string>();
  for (const source of visiblePages) {
    for (const match of (docs.get(source.id) || "").matchAll(/#page=([0-9a-f-]{36})/gi)) {
      if (visibleIds.has(match[1]) && source.id !== match[1]) linkedPairs.add([source.id, match[1]].sort().join("|"));
    }
  }
  const additions = new Map<string, string[]>();
  for (let i = 0; i < visiblePages.length; i++) {
    for (let j = i + 1; j < visiblePages.length; j++) {
      const a = visiblePages[i];
      const b = visiblePages[j];
      if (linkedPairs.has([a.id, b.id].sort().join("|"))) continue;
      (additions.get(a.id) || additions.set(a.id, []).get(a.id)!).push(pageLink(b));
    }
  }
  if (!additions.size) return;
  await transaction(async () => {
    for (const [pageId, links] of additions) {
      const html = docs.get(pageId) || "";
      const appendix = `<h3>Complete demo graph connections (${links.length})</h3>${links.map((link) => `<p>${link}</p>`).join("")}`;
      const updated = `${html}${appendix}`;
      // Database pages do not normally carry a document body. For this
      // curated graph only, add one so database nodes can participate in the
      // same navigable page-to-page relationships as document nodes.
      await run("INSERT INTO documents(page_id,html,state) VALUES(?,?,?) ON CONFLICT(page_id) DO UPDATE SET html=excluded.html,state=excluded.state", pageId, updated, htmlState(updated));
    }
  }, user);
}

async function seedConnectedGraph(workspaceId: string, spaceId: string, guideTitle: string, learning = false) {
  const guide = await one<Page>("SELECT * FROM pages WHERE workspace_id=? AND title=? AND deleted_at IS NULL LIMIT 1", workspaceId, guideTitle);
  if (!guide) return;
  const pages = await all<Page>("SELECT * FROM pages WHERE workspace_id=? AND deleted_at IS NULL ORDER BY title", workspaceId);
  // The guide links to every page in the showcase, producing a connected
  // overview graph. Cross-links below create meaningful clusters rather than
  // leaving the demo as a hub-only star.
  await connectDemoPages(guide, pages, "Explore this workspace feature");
  const byTitle = new Map(pages.map((page) => [page.title, page]));
  const relationships: [string, string[]][] = learning
    ? [
      ["Flashcard database", ["Vocabulary", "Reading list", "Habit tracker"]],
      ["Vocabulary", ["Flashcard database", "Unpause keyboard shortcuts"]],
      ["Reading list", ["Vocabulary", "Habit tracker"]],
      ["Contacts & clients", ["Applications", "Inventory"]],
      ["Applications", ["Contacts & clients", "UNPAUSE Demo Guide"]],
      ["Inventory", ["Contacts & clients", "Unpause keyboard shortcuts"]],
    ]
    : [
      ["Product roadmap", ["Project plan", "Sprint board", "OKRs", "Decision log"]],
      ["Project plan", ["Sprint board", "Task list", "Product roadmap"]],
      ["Sprint board", ["Task list", "Meeting log", "Product roadmap"]],
      ["Task list", ["Sprint board", "Product roadmap", "WD-01 judge demo script"]],
      ["Project and sprint delivery cycle", ["Product roadmap", "Project plan", "Sprint board", "Task list"]],
      ["Meeting lifecycle and action tracking", ["Kickoff — WD-01 StateSync", "Meeting log", "Sprint retrospective — continuity"]],
      ["Kickoff — WD-01 StateSync", ["Sprint board", "Decision log", "Meeting lifecycle and action tracking"]],
      ["StateSync component diagram", ["Device A to Device B architecture", "Offline and reconnection sequence", "Concurrent checkpoint branch diagram", "Permission gate and privacy diagram"]],
      ["Device A to Device B architecture", ["WD-01 judge demo script", "Recovery lifecycle diagram", "WD-01 acceptance journey"]],
      ["Recovery lifecycle diagram", ["Concurrent checkpoint branch diagram", "Sync retry and acknowledgement", "Recovery error and fallback paths"]],
      ["AI context and privacy boundary", ["AI Prompt Studio", "Project brief"]],
      ["Calendar planning and publishing cycle", ["Content calendar", "Task list", "Meeting log"]],
      ["WD-01 acceptance journey", ["WD-01 verification matrix", "Permission gate and privacy diagram"]],
    ];
  for (const [sourceTitle, targetTitles] of relationships) {
    const source = byTitle.get(sourceTitle);
    if (!source) continue;
    await connectDemoPages(source, targetTitles.map((title) => byTitle.get(title)).filter((page): page is Page => !!page), "Connected workflow");
  }
  let graph = await pageGraph(user, workspaceId, { days: "hide" });
  await connectAllDemoPages(pages, graph);
  graph = await pageGraph(user, workspaceId, { days: "hide" });
  result.graphNodes += graph.nodes.length;
  result.graphEdges += graph.edges.filter((edge) => edge.kind === "link").length;
  if (graph.nodes.length < (learning ? 10 : 20)) result.skipped.push(`${learning ? "Learning & Operations" : "Product Studio"} graph has only ${graph.nodes.length} nodes; check workspace creation limits and seeded pages`);
  if (graph.edges.filter((edge) => edge.kind === "link").length < (learning ? 10 : 40)) result.skipped.push(`${learning ? "Learning & Operations" : "Product Studio"} graph has fewer linked edges than expected`);
  const pairs = new Set(graph.edges.filter((edge) => edge.kind === "link").map((edge) => [edge.from, edge.to].sort().join("|")));
  const expectedPairs = graph.nodes.length * (graph.nodes.length - 1) / 2;
  result.graphPairs += pairs.size;
  result.graphExpectedPairs += expectedPairs;
  if (pairs.size < expectedPairs) result.skipped.push(`${learning ? "Learning & Operations" : "Product Studio"} graph has ${pairs.size}/${expectedPairs} complete page pairs`);
}

await withContentLocale("en", async () => {
  const memberships = await all<{ id: string; name: string }>(
    "SELECT w.id,w.name FROM workspaces w JOIN members m ON m.workspace_id=w.id WHERE m.user_id=? ORDER BY w.created_at,w.id",
    user.id,
  );
  if (!memberships.length) throw new Error("This account has no workspace to seed.");
  result.existingWorkspace = memberships[0].name;

  // The existing private sample is an idempotent showcase for recovery and synchronization.
  const recoverySample = await transaction(() => createSampleSpace(user, memberships[0].id), user);
  result.recoverySamplePagesPresent = recoverySample.pages;

  for (const [workspaceName, keys] of Object.entries(categories)) {
    let workspace = memberships.find((w) => w.name === workspaceName);
    if (!workspace) {
      if (!settings.allowWorkspaceCreation && !user.isAdmin) {
        result.skipped.push(`${workspaceName}: this instance does not permit another workspace`);
        continue;
      }
      await assertMayCreateWorkspace(user);
      const wid = await createWorkspace(user.id, workspaceName, false, true);
      workspace = { id: wid, name: workspaceName };
      memberships.push(workspace);
      result.createdWorkspaces.push(workspaceName);
    }
    const space = await one<{ id: string }>(
      "SELECT id FROM spaces WHERE workspace_id=? AND name='Teamspace' AND deleted_at IS NULL ORDER BY rowid LIMIT 1",
      workspace.id,
    );
    if (!space) throw new Error(`Could not find the starter space in ${workspaceName}.`);

    for (const key of keys) {
      const template = catalog[key];
      if (!template) continue;
      if (key === "survey" && formDisabled) {
        result.skipped.push("Application survey: Forms are disabled for this instance");
        continue;
      }
      const existing = await one<Page>("SELECT * FROM pages WHERE workspace_id=? AND space_id=? AND title=? AND deleted_at IS NULL", workspace.id, space.id, template.name);
      if (existing) continue;
      await transaction(async () => {
        const pageId = await createPage(workspace.id, space.id, user.id, template.name, template.kind === "database" ? "database" : "document");
        await applyStarterTemplate(pageId, user.id, key);
      }, user);
      result.templatePagesAddedThisRun++;
    }

    if (workspaceName === "UNPAUSE Product Studio") {
      const title = "AI Prompt Studio";
      const existing = await one<Page>("SELECT * FROM pages WHERE workspace_id=? AND space_id=? AND title=? AND deleted_at IS NULL", workspace.id, space.id, title);
      if (!existing) {
        await transaction(async () => {
          const pageId = await createPage(workspace.id, space.id, user.id, title, "document", null, "tasks", id(), { icon: "✨" });
          await run("UPDATE documents SET html=?,state=? WHERE page_id=?", aiStudioHtml, htmlState(aiStudioHtml), pageId);
        }, user);
        result.templatePagesAddedThisRun++;
      }

      const diagramPages = Object.fromEntries(Object.entries(stateSyncDocs).filter(([name]) => name !== "WD-01 judge demo script"));
      await addHtmlPages(workspace.id, space.id, diagramPages, true);
      await addHtmlPages(workspace.id, space.id, { "WD-01 judge demo script": judgeDemoHtml });
      await addHtmlPages(workspace.id, space.id, meetingDocs);

      const productRecordTargets = [
        "Project plan", "Product roadmap", "Sprint board", "Meeting log", "Decision log", "OKRs",
        "Content calendar", "Task list", "Budget plan",
      ];
      for (const title of productRecordTargets) {
        const records = expandedRows[title];
        if (records) await addRows(workspace.id, title, records);
      }

      if ((await workflowLimits()).enabled) {
        const welcomePage = await one<{ id: string }>("SELECT id FROM pages WHERE workspace_id=? AND title='Welcome to UNPAUSE' AND deleted_at IS NULL LIMIT 1", workspace.id);
        if (welcomePage) {
          await addWorkflowDraft(workspace.id, space.id, "Workflow — Manual recovery review", welcomePage.id, "trigger.manual");
          await addWorkflowDraft(workspace.id, space.id, "Workflow — Weekly continuity checklist", welcomePage.id, "trigger.schedule");
          await addWorkflowDraft(workspace.id, space.id, "Workflow — Demo follow-up", welcomePage.id, "trigger.manual");
        }
      } else {
        result.skipped.push("Sample workflow drafts: workflows are disabled for this instance");
      }
    } else {
      for (const title of ["Flashcard database", "Vocabulary", "Habit tracker", "Unpause keyboard shortcuts", "Reading list", "Contacts & clients", "Applications", "Inventory"]) {
        const records = expandedRows[title];
        if (records) await addRows(workspace.id, title, records);
      }
    }
  }

  // A clear front door for a live demonstration in the original workspace.
  const welcome = await one<Page>("SELECT * FROM pages WHERE workspace_id=? AND title='UNPAUSE Demo Guide' AND deleted_at IS NULL LIMIT 1", memberships[0].id);
  if (!welcome) {
    const rootSpace = await one<{ id: string }>("SELECT id FROM spaces WHERE workspace_id=? AND deleted_at IS NULL ORDER BY rowid LIMIT 1", memberships[0].id);
    if (rootSpace) {
      const guide = `<h1>UNPAUSE feature tour</h1><p>Start in the Product Studio or Learning &amp; Operations workspace to explore editable, persisted examples.</p>${table([["Area", "Open this example"], ["Planning", "Project plan, product roadmap, sprint board, quarterly plan and OKRs"], ["Team", "Brief, meeting note, 1:1, retrospective and meeting log"], ["Knowledge", "Wiki, FAQ, how-to, reading list, flashcards and vocabulary"], ["Work management", "Tasks, budget, content calendar, inventory, event planner and survey"], ["Visuals and continuity", "Diagram page, System architecture and Cross-device recovery drill"], ["AI", aiDisabled ? "AI is currently switched off in instance settings." : "AI is included; connect a provider in Settings → AI for live responses."]])}<h2>Try a real workflow</h2>${tasks(task("Move a sprint card through its status board"), task("Open a recovery checkpoint on another signed-in device"), task("Edit a sample page and see it persist after reload"))}`;
      await transaction(async () => {
        const pageId = await createPage(memberships[0].id, rootSpace.id, user.id, "UNPAUSE Demo Guide");
        await run("UPDATE documents SET html=?,state=? WHERE page_id=?", guide, htmlState(guide), pageId);
      }, user);
      result.templatePagesAddedThisRun++;
    }
  }

  // A guided tour lives inside each showcase workspace, and real hyperlinks
  // connect its pages so the built-in Graph view shows a useful, navigable
  // relationship map instead of a set of unrelated dots.
  const tourPages: Page[] = [];
  for (const [workspaceName, keys] of Object.entries(categories)) {
    const workspace = memberships.find((item) => item.name === workspaceName);
    if (!workspace) continue;
    const space = await one<{ id: string }>(
      "SELECT id FROM spaces WHERE workspace_id=? AND name='Teamspace' AND deleted_at IS NULL ORDER BY rowid LIMIT 1",
      workspace.id,
    );
    if (!space) continue;
    const learning = workspaceName === "UNPAUSE Learning & Operations";
    const title = learning ? "UNPAUSE Learning & Operations Tour" : "UNPAUSE Demo Command Center";
    tourPages.push(await ensureTourPage(workspace.id, space.id, title, keys, learning));
    await seedConnectedGraph(workspace.id, space.id, title, learning);
  }
  if (welcome && tourPages.length) await connectDemoPages(welcome, tourPages, "Open the guided demo tour");

  result.workspaceNames = memberships.map((w) => w.name);
  const demoWorkspaceIds = memberships.filter((w) => Object.hasOwn(categories, w.name)).map((w) => w.id);
  if (demoWorkspaceIds.length) {
    const placeholders = demoWorkspaceIds.map(() => "?").join(",");
    const count = await one<{ n: number }>(`SELECT COUNT(*) AS n FROM pages WHERE workspace_id IN (${placeholders}) AND deleted_at IS NULL`, ...demoWorkspaceIds);
    result.demoPagesPresent = Number(count?.n || 0);
  }
});

await stopStorage();
await closeDatabase();
console.log(JSON.stringify({ ...result, account: email, aiProviderConfigured: false, formSurveySeeded: !formDisabled }, null, 2));
