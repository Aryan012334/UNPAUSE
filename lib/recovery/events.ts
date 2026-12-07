import type { CheckpointSummary } from "./types";

// This cursor stays on the server. The SSE stream never sends checkpoint
// identifiers, context, page IDs, or other workspace metadata to listeners.
export function checkpointAvailabilityCursor(checkpoints: CheckpointSummary[]): string {
  return JSON.stringify(checkpoints.map((checkpoint) => [
    checkpoint.checkpointId,
    checkpoint.revision,
    checkpoint.status,
    checkpoint.synchronizedAt ?? "",
  ]));
}

export type RecoveryEventType = "ready" | "changed" | "revoked";

export function encodeRecoveryEvent(type: RecoveryEventType): string {
  return `data: ${JSON.stringify({ type })}\n\n`;
}
