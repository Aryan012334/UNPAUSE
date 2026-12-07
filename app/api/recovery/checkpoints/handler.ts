// Recovery Engine — authenticated checkpoint API.
//
// GET  /api/recovery/checkpoints          — list recent synced checkpoints (summaries)
// POST /api/recovery/checkpoints          — create or update a checkpoint
// GET  /api/recovery/checkpoints/latest   — latest synced checkpoint (full)
// GET  /api/recovery/checkpoints/:id      — retrieve a full checkpoint
// DELETE /api/recovery/checkpoints/:id    — delete a checkpoint
// POST /api/recovery/checkpoints/:id/restore — record a restore event
//
// All endpoints require an authenticated session. The user ID is derived
// from the session — never from the request body.
import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import {
  upsertCheckpoint,
  listCheckpoints,
  getCheckpoint,
  getLatestCheckpoint,
  deleteCheckpoint,
  recordRestoreEvent,
  resolveCheckpoint,
} from "@/lib/recovery/checkpoint-service";
import { checkWorkspaceAccess, validateForRestore } from "@/lib/recovery/permissions";
import { validateCheckpointInput } from "@/lib/recovery/schema";

export const dynamic = "force-dynamic";

function unauthorized() {
  return NextResponse.json({ error: "Authentication required" }, { status: 401 });
}
function badRequest(msg: string) {
  return NextResponse.json({ error: msg }, { status: 400 });
}
function notFound() {
  return NextResponse.json({ error: "Not found" }, { status: 404 });
}
function forbidden() {
  return NextResponse.json({ error: "Forbidden" }, { status: 403 });
}

type Params = { params: Promise<Record<string, string | string[]>> };

export async function GET(req: Request, { params }: Params) {
  const user = await currentUser();
  if (!user) return unauthorized();

  const url = new URL(req.url);
  const pathParts = url.pathname.split("/").filter(Boolean);
  // /api/recovery/checkpoints/latest → special case
  const last = pathParts[pathParts.length - 1];

  if (last === "latest") {
    const checkpoint = await getLatestCheckpoint(user.id);
    if (!checkpoint) return notFound();
    const candidate = await validateForRestore(user, checkpoint);
    return NextResponse.json(candidate);
  }

  // /api/recovery/checkpoints/:id
  const resolvedParams = await params;
  const id = typeof resolvedParams.id === "string" ? resolvedParams.id : undefined;
  if (id) {
    const checkpoint = await getCheckpoint(user.id, id);
    if (!checkpoint) return notFound();
    const candidate = await validateForRestore(user, checkpoint);
    return NextResponse.json(candidate);
  }

  // /api/recovery/checkpoints — list
  const limit = Math.min(parseInt(url.searchParams.get("limit") ?? "10", 10), 50);
  const list = await listCheckpoints(user.id, limit);
  return NextResponse.json({ checkpoints: list });
}

export async function POST(req: Request, { params }: Params) {
  const user = await currentUser();
  if (!user) return unauthorized();

  const resolvedParams = await params;
  const id = typeof resolvedParams.id === "string" ? resolvedParams.id : undefined;

  // POST /api/recovery/checkpoints/:id/resolve
  if (id && new URL(req.url).pathname.endsWith("/resolve")) {
    const checkpoint = await getCheckpoint(user.id, id);
    if (!checkpoint) return notFound();
    const candidate = await validateForRestore(user, checkpoint);
    if (!candidate.workspaceAccessible || (checkpoint.context.pageId && !candidate.pageAccessible)) return forbidden();
    const resolution = await resolveCheckpoint(user.id, id);
    if (!resolution) return notFound();
    const resolved = await getCheckpoint(user.id, id);
    if (!resolved) return notFound();
    return NextResponse.json({ ok: true, candidate: await validateForRestore(user, resolved), revision: resolution.revision });
  }

  // POST /api/recovery/checkpoints/:id/restore
  if (id) {
    const checkpoint = await getCheckpoint(user.id, id);
    if (!checkpoint) return notFound();
    const candidate = await validateForRestore(user, checkpoint);
    if (!candidate.workspaceAccessible || (checkpoint.context.pageId && !candidate.pageAccessible)) return forbidden();
    await recordRestoreEvent(user.id, id);
    return NextResponse.json({ ok: true, candidate });
  }

  // POST /api/recovery/checkpoints — create/update
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return badRequest("Invalid JSON body");
  }

  const validation = validateCheckpointInput(body);
  if (!validation.ok) return badRequest(validation.error);
  if (validation.data.context.workspaceId !== validation.data.workspaceId) return badRequest("Workspace references do not match");
  if (!(await checkWorkspaceAccess(user.id, validation.data.workspaceId))) return forbidden();

  // The workspaceId in the input must match the user's membership.
  // (Full validation happens at retrieve time; this is a quick sanity check.)
  try {
    const result = await upsertCheckpoint(user.id, validation.data, req.headers.get("user-agent"));
    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Internal error";
    if (msg === "Forbidden") return forbidden();
    console.error("[recovery] upsertCheckpoint error:", msg);
    return NextResponse.json({ error: "Could not save checkpoint" }, { status: 500 });
  }
}

export async function DELETE(req: Request, { params }: Params) {
  const user = await currentUser();
  if (!user) return unauthorized();

  const resolvedParams = await params;
  const id = typeof resolvedParams.id === "string" ? resolvedParams.id : undefined;
  if (!id) return badRequest("Checkpoint ID required");

  const deleted = await deleteCheckpoint(user.id, id);
  if (!deleted) return notFound();
  return NextResponse.json({ ok: true });
}
