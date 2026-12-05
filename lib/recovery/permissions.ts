// Recovery Engine — permission revalidation before restore.
// Checks workspace membership and page/record access for the authenticated
// user at restore time, not just at capture time.
import { one } from "@/lib/db";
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

// Check whether a page exists and the user can access it via workspace membership.
export async function checkPageAccess(userId: string, pageId: string, workspaceId: string): Promise<boolean> {
  const row = await one<{ id: string }>(
    `SELECT p.id FROM pages p
     WHERE p.id=? AND p.workspace_id=?
     AND EXISTS (SELECT 1 FROM members m WHERE m.user_id=? AND m.workspace_id=p.workspace_id)`,
    pageId,
    workspaceId,
    userId,
  );
  return !!row;
}

// Validate a checkpoint for restoration. Revalidates all accessible
// identifiers and builds a RecoveryCandidate. Missing/inaccessible entities
// are skipped rather than failing the whole restore.
export async function validateForRestore(
  userId: string,
  checkpoint: RecoveryCheckpointV1,
): Promise<RecoveryCandidate> {
  const skipped: string[] = [];
  const ctx = checkpoint.context;

  const workspaceAccessible = await checkWorkspaceAccess(userId, ctx.workspaceId);
  if (!workspaceAccessible) {
    skipped.push("workspace");
  }

  let pageAccessible = false;
  if (ctx.pageId && workspaceAccessible) {
    pageAccessible = await checkPageAccess(userId, ctx.pageId, ctx.workspaceId);
    if (!pageAccessible) skipped.push("page");
  }

  // Record/task references: check the page's workspace membership only —
  // row-level access is enforced when the app renders them.
  if (ctx.selectedRecordId && !workspaceAccessible) skipped.push("selectedRecord");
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
  }

  return {
    checkpoint: safeCheckpoint,
    workspaceAccessible,
    pageAccessible,
    skippedFields: skipped,
  };
}
