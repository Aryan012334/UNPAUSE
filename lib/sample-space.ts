// "Beispielbereich" (components/onboarding.tsx, step "Womit möchtest du
// starten?"): a private space with a few example pages to try things on,
// created with one click and removed with one click. sample_spaces keeps
// which space it is and which pages it made, so removing it takes exactly
// those: pages the person added to the space themself stay (with the
// space), pages they moved elsewhere stay where they are.
import { z } from "zod";
import { all, id, lockMembership, one, run } from "./db";
import { HttpError } from "./auth";
import { requireMember } from "./permissions";
import { createPage } from "./seed";
import { withContentLocale } from "./content-locale";
import { applyStarterTemplate } from "./starter-templates";
import { callout, table, task, tasks, toggle } from "./template-catalog";
import { purgePages, purgeSpace } from "./workspace-lifecycle";
import { htmlState } from "./document-server";
import type { Identity, Page, Space } from "./types";

type SampleRow = { space_id: string; page_ids: string; created_at: number };

const ids = (text: string): string[] => {
  try {
    const value = JSON.parse(text);
    return Array.isArray(value) ? value.filter((v): v is string => typeof v === "string") : [];
  } catch {
    return [];
  }
};

// The person's sample in this workspace (one at most), while its space exists.
export async function sampleSpaceOf(user: Pick<Identity, "id">, workspaceId: string) {
  const row = await one<SampleRow & { name: string; deleted_at: string | null }>(
    "SELECT x.space_id,x.page_ids,x.created_at,s.name,s.deleted_at FROM sample_spaces x JOIN spaces s ON s.id=x.space_id WHERE x.workspace_id=? AND x.user_id=?",
    workspaceId,
    user.id,
  );
  if (!row) return null;
  return { spaceId: row.space_id, name: row.name, pages: ids(row.page_ids).length, trashed: !!row.deleted_at, createdAt: row.created_at };
}

// The sample is always English, even for accounts with a legacy language
// preference. withContentLocale("en") below also selects English templates.
const welcomeHtml = () =>
  `<h2>Try anything here</h2><p>This private space is separate from your project content. Change, move and delete whatever you like – “Remove sample space” in the getting-started checklist removes the pages created here. Pages you add yourself are kept.</p>${callout("<p>Type <code>/</code> on an empty line to insert a block, and <code>@</code> to mention a page, a date or a person.</p>")}<h2>To practise</h2>${tasks(task("Move a card on the sprint board"), task("Open the recovery drill and follow its two-device steps"), task("Update a decision in the decision log"), task("Add a sticky note to the ideas whiteboard"))}${toggle("What is a toggle?", "<p>A block whose content only shows when you click the arrow – handy for details, FAQs and long notes.</p>")}<h2>What is in here</h2>${table([["Page", "What you can try"], ["Project planning", "Project database with example tasks, board and timeline views"], ["Sprint planning", "Backlog with sample stories grouped by workflow status"], ["Decision log", "A database of example engineering decisions"], ["System architecture", "A Mermaid diagram of local capture, sync, permission checks and restore"], ["Recovery drill", "Steps for cross-device, offline and conflict scenarios"], ["Team wiki", "A wiki with a meeting note and linked pages"], ["Ideas whiteboard", "Shapes, sticky notes, connectors and freehand"]])}`;

const architectureHtml = `<h2>Context flow</h2><p>This diagram shows the implemented checkpoint path. Workspace content remains in its normal application storage; a recovery checkpoint can also carry a bounded editor snapshot so another device can continue the current draft.</p><div class="mermaid-block" data-mermaid="flowchart LR\n  A[Device A] --> B[Local IndexedDB]\n  B -->|online, authenticated| C[Recovery API]\n  C --> D[(Checkpoint database)]\n  D -->|permission recheck| E[Device B]\n  E --> F[Resume workspace context]"></div><h2>Restore checks</h2><ul><li><p>The request must have an authenticated session.</p></li><li><p>The workspace membership is checked before saving and retrieving.</p></li><li><p>Workspace and page access are checked again before restoring.</p></li><li><p>A stale concurrent checkpoint is retained as a conflict branch for the user to choose.</p></li></ul>`;

const recoveryDrillHtml = `<h2>Exercise: resume on another device</h2><ol><li><p>On Device A, open a project page and set its board view, filter and scroll position.</p></li><li><p>Wait until the recovery status says the checkpoint is synchronized.</p></li><li><p>On Device B, sign in to the same account and open Resume.</p></li><li><p>Choose Device A’s checkpoint and confirm Resume. The app rechecks access before navigating.</p></li></ol><h2>Exercise: go offline</h2><p>With Device A offline, make a navigation change. Its checkpoint remains in that browser until the connection returns; Device B cannot retrieve that unsynchronized checkpoint.</p><h2>Exercise: concurrent contexts</h2><p>Capture a checkpoint on two devices from the same base revision. When one arrives after the workspace head advances, both contexts are kept as selectable history. Choosing a branch makes it current; a field-by-field merge is not available.</p>`;

const apiAuthHtml = `<h2>Authentication boundary</h2><p>Recovery endpoints use the signed-in session. The user identifier is derived from that session, and workspace membership is checked at the server.</p><h2>Checkpoint payload</h2><p>Payloads include a workspace reference, route, optional page and view references, editor position, scroll position and small UI state. Secret-shaped context keys and payloads over the size limit are rejected.</p><h2>Conflict handling</h2><p>Each workspace has a revision head. A stale client keeps its branch instead of silently replacing the current checkpoint.</p>`;
const productRequirementsHtml = `<h2>Product promise</h2><p>UNPAUSE preserves the context around unfinished work so an authenticated person can continue after an interruption or on another device.</p><h2>Primary journey</h2><ol><li><p>Work in a real document or workspace.</p></li><li><p>Keep a bounded local recovery point as navigation or editor content changes.</p></li><li><p>Synchronize it to the shared server when online.</p></li><li><p>Recheck membership and page permissions before another session restores it.</p></li></ol><h2>Trust requirements</h2><ul><li><p>Keep newer work recoverable before restoring an older draft.</p></li><li><p>Show honest local, syncing, synced, offline, conflict, and failure states.</p></li><li><p>Never capture credentials or claim restoration of unsupported state.</p></li></ul>`;
const recoveryEngineHtml = `<h2>Capture boundary</h2><p>The editor adapter serializes TipTap JSON and cursor positions. The checkpoint schema limits editor JSON to 48 KB and the entire context to 64 KB. Oversized editor snapshots are omitted in full rather than truncated.</p><h2>Persistence and sync</h2><ol><li><p>Debounced capture writes to account-scoped IndexedDB first.</p></li><li><p>A retryable authenticated request sends the checkpoint to the server.</p></li><li><p>The server validates payload shape, secret-like keys, ownership, and workspace membership.</p></li><li><p>Acknowledgements are matched to the exact capture timestamp so an older response cannot mark newer local work as synced.</p></li></ol><h2>Restore safety</h2><p>Access is checked again before restore. The current editor state is saved as a separate local checkpoint before the older editor draft is applied. Invalid drafts leave the current document unchanged.</p>`;
const syncSpecHtml = `<h2>Shared source of truth</h2><p>The laptop-hosted server owns the SQLite database shared by laptop and phone browsers. IndexedDB is per-browser local storage; it is not a second shared database. PostgreSQL remains the optional server database where configured.</p><h2>Availability events</h2><p>Authenticated sessions subscribe to a server-sent event stream. The event contains only a ready, changed, or revoked signal; clients fetch checkpoint summaries separately under their own session and permissions. A bounded polling fallback refreshes availability when the stream is unavailable.</p><h2>Offline and conflict behavior</h2><p>Offline edits remain on their originating device until reconnection. The server uses workspace revisions; if a client submits against a stale base, both branches remain available for an explicit choice. The current interface does not provide block-level merge.</p>`;
const demoRunbookHtml = `<h2>Prepare the sample</h2><ol><li><p>Sign in to the same account on both browsers.</p></li><li><p>Create the private UNPAUSE Engineering sample workspace if it is not already present.</p></li><li><p>Open this runbook or the Product requirements document in Device A.</p></li></ol><h2>Capture and resume</h2><ol><li><p>Change a paragraph in the document and wait for the recovery status to confirm server sync.</p></li><li><p>Open Recovery Lab or Resume in Device B. Availability arrives through the authenticated event stream, with a polling fallback.</p></li><li><p>Preview the Device A checkpoint and resume it. Verify the edited text and saved cursor/scroll location.</p></li></ol><h2>Offline check</h2><p>Disconnect Device A and make another edit. That unsynchronized draft remains local; Device B can only see it after reconnection and successful sync.</p>`;

// Creates the sample (or answers with the one there is). Inside the
// command's transaction.
async function createSampleSpaceEnglish(user: Identity, workspaceId: string) {
  await lockMembership(workspaceId);
  await requireMember(user, workspaceId, "editor");
  const existing = await sampleSpaceOf(user, workspaceId);
  if (existing && !existing.trashed) return existing;
  // A sample in the trash: removed for good before the new one.
  if (existing) await removeSampleSpace(user, workspaceId);
  const sid = id();
  await run(
    "INSERT INTO spaces(id,workspace_id,name,visibility,owner_id,icon,icon_color) VALUES(?,?,?,?,?,?,?)",
    sid,
    workspaceId,
    "UNPAUSE Engineering",
    "private",
    user.id,
    "🧪",
    "none",
  );
  const made: string[] = [];
  const page = async (title: string, kind = "document", parent: string | null = null) => {
    const pid = await createPage(workspaceId, sid, user.id, title, kind, parent);
    made.push(pid);
    return pid;
  };
  const welcome = await page("Welcome to UNPAUSE Engineering");
  const html = welcomeHtml();
  await run("UPDATE pages SET icon=? WHERE id=?", "👋", welcome);
  await run("UPDATE documents SET html=?,state=? WHERE page_id=?", html, htmlState(html), welcome);
  const project = await page("Project planning", "database");
  await applyStarterTemplate(project, user.id, "project");
  const sprint = await page("Sprint planning", "database");
  await applyStarterTemplate(sprint, user.id, "sprint");
  const decisions = await page("Engineering decision log", "database");
  await applyStarterTemplate(decisions, user.id, "decisions");
  const wiki = await page("Team wiki");
  await applyStarterTemplate(wiki, user.id, "wiki");
  const meeting = await page("Meeting note", "document", wiki);
  await applyStarterTemplate(meeting, user.id, "meetingNote");
  const architecture = await page("System architecture");
  await run("UPDATE pages SET icon=? WHERE id=?", "🧭", architecture);
  await run("UPDATE documents SET html=?,state=? WHERE page_id=?", architectureHtml, htmlState(architectureHtml), architecture);
  const recoveryDrill = await page("Cross-device recovery drill");
  await run("UPDATE pages SET icon=? WHERE id=?", "🔁", recoveryDrill);
  await run("UPDATE documents SET html=?,state=? WHERE page_id=?", recoveryDrillHtml, htmlState(recoveryDrillHtml), recoveryDrill);
  const apiAuth = await page("API authentication");
  await run("UPDATE pages SET icon=? WHERE id=?", "🔐", apiAuth);
  await run("UPDATE documents SET html=?,state=? WHERE page_id=?", apiAuthHtml, htmlState(apiAuthHtml), apiAuth);
  const requirements = await page("UNPAUSE product requirements");
  await run("UPDATE pages SET icon=? WHERE id=?", "🎯", requirements);
  await run("UPDATE documents SET html=?,state=? WHERE page_id=?", productRequirementsHtml, htmlState(productRequirementsHtml), requirements);
  const recoveryEngine = await page("Recovery Engine design");
  await run("UPDATE pages SET icon=? WHERE id=?", "🛟", recoveryEngine);
  await run("UPDATE documents SET html=?,state=? WHERE page_id=?", recoveryEngineHtml, htmlState(recoveryEngineHtml), recoveryEngine);
  const syncSpec = await page("Cross-device synchronization");
  await run("UPDATE pages SET icon=? WHERE id=?", "🔄", syncSpec);
  await run("UPDATE documents SET html=?,state=? WHERE page_id=?", syncSpecHtml, htmlState(syncSpecHtml), syncSpec);
  const runbook = await page("Demo and release runbook");
  await run("UPDATE pages SET icon=? WHERE id=?", "🧭", runbook);
  await run("UPDATE documents SET html=?,state=? WHERE page_id=?", demoRunbookHtml, htmlState(demoRunbookHtml), runbook);
  const board = await page("Ideas whiteboard", "whiteboard");
  void board;
  await run(
    "INSERT INTO sample_spaces(space_id,workspace_id,user_id,page_ids,created_at) VALUES(?,?,?,?,?)",
    sid,
    workspaceId,
    user.id,
    JSON.stringify(made),
    Date.now(),
  );
  return (await sampleSpaceOf(user, workspaceId))!;
}

export function createSampleSpace(user: Identity, workspaceId: string) {
  return withContentLocale("en", () => createSampleSpaceEnglish(user, workspaceId));
}

// Removes what the sample created: its pages still in the sample space,
// for good (not to the trash – it was only for trying). Pages the person
// added there keep the space (it stays, without the sample's pages); an
// empty space goes as well, unless it is the last active space.
export async function removeSampleSpace(user: Identity, workspaceId: string) {
  await requireMember(user, workspaceId, "editor");
  const row = await one<SampleRow>("SELECT space_id,page_ids,created_at FROM sample_spaces WHERE workspace_id=? AND user_id=?", workspaceId, user.id);
  if (!row) throw new HttpError(404, "No sample space exists.");
  const space = await one<Space>("SELECT * FROM spaces WHERE id=?", row.space_id);
  if (!space) {
    await run("DELETE FROM sample_spaces WHERE space_id=?", row.space_id);
    return { removedPages: 0, keptPages: 0, spaceRemoved: true };
  }
  const tracked = new Set(ids(row.page_ids));
  const inSpace = await all<Page>("SELECT * FROM pages WHERE space_id=?", space.id);
  const remove = inSpace.filter((p) => tracked.has(p.id));
  const kept = inSpace.filter((p) => !tracked.has(p.id));
  const others = Number((await one<{ n: number }>("SELECT count(*) n FROM spaces WHERE workspace_id=? AND deleted_at IS NULL AND id<>?", workspaceId, space.id))?.n || 0);
  let spaceRemoved = false;
  if (!kept.length && (others > 0 || space.deleted_at)) {
    await purgeSpace(space);
    spaceRemoved = true;
  } else {
    // purgePages lifts the person's own sub-pages to the top of the space.
    await purgePages(workspaceId, remove);
    await run("DELETE FROM sample_spaces WHERE space_id=?", space.id);
  }
  return { removedPages: remove.length, keptPages: kept.length, spaceRemoved };
}

export async function sampleSpaceCommand(user: Identity, action: string, input: Record<string, unknown>) {
  if (user.demo) throw new HttpError(403, "Sample workspaces are unavailable to demo accounts.");
  const workspaceId = z.uuid().parse(input.workspaceId);
  if (action === "sample.create") return await createSampleSpace(user, workspaceId);
  if (action === "sample.remove") return await removeSampleSpace(user, workspaceId);
  throw new HttpError(400, "Unbekannte Aktion.");
}
