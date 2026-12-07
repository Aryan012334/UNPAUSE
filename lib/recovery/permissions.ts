// Recovery Engine — permission revalidation before restore.
// Checks workspace membership and page/record access for the authenticated
// user at restore time, not just at capture time.
import { one } from "@/lib/db";
import { pageRole } from "@/lib/permissions";
import { journalLocked } from "@/lib/journal-extras";
import { rowRole } from "@/lib/row-access";
import type { Identity, Page } from "@/lib/types";
import type { RecoveryCheckpointV1, RecoveryCandidate } from "./types";

// Check whether the user is a member of the workspace in the checkpoint.
export async function checkWorkspaceAccess(userId: string, workspaceId: string): Promise<boolean> {
  const row = await one<{ user_id: string }>(
    "SELECT user_id FROM members WHERE user_id=? AND workspace_id=?",
    userId,
    workspaceId,
  );
  return !!row;
}

// Reuse the normal page permission rules, including private spaces, page
// grants, record sub-pages, trashed pages, and journal locks.
export async function checkPageAccess(user: Identity, pageId: string, workspaceId: string): Promise<boolean> {
  const page = await one<Page>("SELECT * FROM pages WHERE id=? AND workspace_id=?", pageId, workspaceId);
  if (!page || page.deleted_at || page.locked || !(await pageRole(user, page))) return false;
  return !(await journalLocked(user, page));
}

// Validate a checkpoint for restoration. Revalidates all accessible
// identifiers and builds a RecoveryCandidate. Missing/inaccessible entities
// are skipped rather than failing the whole restore.
export async function validateForRestore(
  user: Identity,
  checkpoint: RecoveryCheckpointV1,
): Promise<RecoveryCandidate> {
  const skipped: string[] = [];
  const ctx = checkpoint.context;

  const workspaceAccessible = await checkWorkspaceAccess(user.id, ctx.workspaceId);
  if (!workspaceAccessible) {
    skipped.push("workspace");
  }

  let pageAccessible = false;
  if (ctx.pageId && workspaceAccessible) {
    pageAccessible = await checkPageAccess(user, ctx.pageId, ctx.workspaceId);
    if (!pageAccessible) skipped.push("page");
  }

  let selectedRecordAccessible = false;
  if (ctx.selectedRecordId && ctx.databaseId && pageAccessible && ctx.databaseId === ctx.pageId) {
    const databaseId = ctx.databaseId;
    const selectedRecordId = ctx.selectedRecordId;
    const database = await one<Page>("SELECT * FROM pages WHERE id=? AND workspace_id=?", databaseId, ctx.workspaceId);
    const row = database && await one<{ id: string; access?: string; created_by?: string | null }>(
      "SELECT id,access,created_by FROM rows WHERE id=? AND page_id=?",
      selectedRecordId,
      databaseId,
    );
    selectedRecordAccessible = !!database && !!row && !!(await rowRole(user, database, row));
  }
  if (ctx.selectedRecordId && !selectedRecordAccessible) skipped.push("selectedRecord");

  // Task references are identifiers only; page and row content is still
  // rechecked by the task destination before it is rendered.
  if (ctx.selectedTaskId && !workspaceAccessible) skipped.push("selectedTask");
  if (ctx.filters && !workspaceAccessible) skipped.push("filters");
  if (ctx.sorting && !workspaceAccessible) skipped.push("sorting");
  if (ctx.viewId && !workspaceAccessible) skipped.push("view");

  let safeCheckpoint = checkpoint;
  if (!workspaceAccessible || (ctx.pageId && !pageAccessible)) {
    safeCheckpoint = {
      ...checkpoint,
      context: {
        route: "/",
        workspaceId: ctx.workspaceId,
      },
    };
  } else if (ctx.selectedRecordId && !selectedRecordAccessible) {
    const { selectedRecordId: _selectedRecordId, ...safeContext } = ctx;
    safeCheckpoint = {
      ...checkpoint,
      context: { ...safeContext, route: ctx.route.replace(/#.*$/, ""), panels: undefined },
    };
  }

  return {
    checkpoint: safeCheckpoint,
    workspaceAccessible,
    pageAccessible,
    skippedFields: skipped,
  };
}
