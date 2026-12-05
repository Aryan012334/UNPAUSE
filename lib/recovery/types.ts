// Recovery Engine — domain types.
// A checkpoint captures the user's working context at a point in time.
// It is first local-only; after a successful server round-trip it becomes
// 'synced' and available to the user's other authenticated devices.
//
// Never put tokens, passwords, secrets, or unacceptable PII in a checkpoint.
// All fields are optional beyond the route and workspace references.

export type DeviceClass = "desktop" | "tablet" | "phone" | "unknown";
export type CheckpointStatus = "local" | "syncing" | "synced" | "conflict" | "sync_failed";
export type CheckpointSource = "automatic" | "manual" | "lifecycle";

// Serialisable working context. All fields beyond route/workspaceId are optional.
// Extend here as new context sources are integrated.
export interface RecoveryContext {
  route: string;
  workspaceId: string;
  pageId?: string;
  databaseId?: string;
  viewId?: string;
  selectedRecordId?: string;
  selectedTaskId?: string;
  filters?: unknown;
  sorting?: unknown;
  navigation?: unknown;
  tabs?: unknown;
  panels?: unknown;
  scroll?: { x: number; y: number } | null;
  layout?: unknown;
  editorPosition?: unknown;
  editorDraft?: import("./editor-draft").RecoveryEditorDraft;
  editorDraftOmitted?: boolean;
  draftReferences?: string[];
  workflowStage?: string;
  temporaryState?: unknown;
}

// The full checkpoint record as persisted in the DB and returned by the API.
export interface RecoveryCheckpointV1 {
  schemaVersion: 1;
  checkpointId: string;
  userId: string;
  workspaceId: string;
  deviceSessionId: string;
  capturedAt: string; // ISO-8601 UTC
  synchronizedAt?: string; // ISO-8601 UTC, set after server ack
  baseRevision?: number;
  revision: number;
  status?: CheckpointStatus;
  context: RecoveryContext;
  metadata: {
    deviceLabel?: string;
    deviceClass?: DeviceClass;
    appVersion?: string;
    source?: CheckpointSource;
  };
}

// What the server returns in list views (no draft content).
export interface CheckpointSummary {
  checkpointId: string;
  workspaceId: string;
  deviceSessionId: string;
  deviceLabel?: string;
  deviceClass?: DeviceClass;
  capturedAt: string;
  synchronizedAt?: string;
  revision: number;
  status: CheckpointStatus;
  route: string;
  pageId?: string;
}

// A validated checkpoint ready to restore.
export interface RecoveryCandidate {
  checkpoint: RecoveryCheckpointV1;
  workspaceAccessible: boolean;
  pageAccessible: boolean;
  skippedFields: string[];
}

// Conflict: two checkpoints from different devices have diverged from the same base.
export interface CheckpointConflict {
  local: RecoveryCheckpointV1;
  remote: RecoveryCheckpointV1;
  baseRevision: number;
}
