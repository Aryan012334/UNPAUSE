// Recovery Engine — runtime validation using Zod.
// Validates checkpoint payloads on both client submission and server retrieval.
// All unknown fields are stripped; oversized payloads are rejected.
import { z } from "zod";
import { MAX_EDITOR_DRAFT_BYTES } from "./editor-draft";

// Maximum serialised context size (bytes). Prevents unbounded storage and
// avoids storing large document copies inside checkpoints.
export const MAX_CONTEXT_BYTES = 64_000;

// Fields that must never appear in a checkpoint context.
const FORBIDDEN_KEYS = new Set([
  "password", "token", "accesstoken", "refreshtoken", "secret",
  "apikey", "privatekey", "sessionsecret", "cookie",
]);
const MAX_CONTEXT_DEPTH = 24;
const MAX_NESTED_ARRAY_ITEMS = 5000;

function unsafeContext(value: unknown, depth = 0): string | null {
  if (depth > MAX_CONTEXT_DEPTH) return `Context nesting exceeds ${MAX_CONTEXT_DEPTH} levels`;
  if (Array.isArray(value)) {
    if (value.length > MAX_NESTED_ARRAY_ITEMS) return `Context arrays cannot exceed ${MAX_NESTED_ARRAY_ITEMS} items`;
    for (const item of value) {
      const issue = unsafeContext(item, depth + 1);
      if (issue) return issue;
    }
    return null;
  }
  if (!value || typeof value !== "object") return null;
  for (const [key, child] of Object.entries(value)) {
    const normalized = key.toLowerCase().replace(/[^a-z0-9]/g, "");
    if (FORBIDDEN_KEYS.has(normalized)) return `Forbidden field in context: ${key}`;
    const issue = unsafeContext(child, depth + 1);
    if (issue) return issue;
  }
  return null;
}

const RecoveryContextSchema = z.object({
  route: z.string().min(1).max(2000),
  workspaceId: z.string().uuid(),
  pageId: z.string().uuid().optional(),
  databaseId: z.string().uuid().optional(),
  viewId: z.string().uuid().optional(),
  selectedRecordId: z.string().uuid().optional(),
  selectedTaskId: z.string().uuid().optional(),
  filters: z.unknown().optional(),
  sorting: z.unknown().optional(),
  navigation: z.unknown().optional(),
  tabs: z.unknown().optional(),
  panels: z.unknown().optional(),
  scroll: z.object({ x: z.number(), y: z.number() }).nullable().optional(),
  layout: z.unknown().optional(),
  editorPosition: z.unknown().optional(),
  editorDraft: z.object({
    type: z.literal("doc"),
    content: z.array(z.unknown()).max(5000).optional(),
  }).passthrough().optional().superRefine((draft, ctx) => {
    if (new TextEncoder().encode(JSON.stringify(draft) ?? "").byteLength > MAX_EDITOR_DRAFT_BYTES) {
      ctx.addIssue({ code: "custom", message: `Editor draft exceeds ${MAX_EDITOR_DRAFT_BYTES} bytes` });
    }
  }),
  editorDraftOmitted: z.boolean().optional(),
  draftReferences: z.array(z.string().uuid()).max(20).optional(),
  workflowStage: z.string().max(200).optional(),
  temporaryState: z.unknown().optional(),
});

export const RecoveryCheckpointInputSchema = z.object({
  schemaVersion: z.literal(1),
  checkpointId: z.string().uuid(),
  workspaceId: z.string().uuid(),
  deviceSessionId: z.string().min(1).max(200),
  capturedAt: z.string().datetime(),
  baseRevision: z.number().int().nonnegative().optional(),
  context: RecoveryContextSchema,
  metadata: z.object({
    deviceLabel: z.string().max(100).optional(),
    deviceClass: z.enum(["desktop", "tablet", "phone", "unknown"]).optional(),
    appVersion: z.string().max(50).optional(),
    source: z.enum(["automatic", "manual", "lifecycle"]).optional(),
  }),
}).superRefine((checkpoint, ctx) => {
  if (checkpoint.workspaceId !== checkpoint.context.workspaceId) {
    ctx.addIssue({ code: "custom", message: "Checkpoint workspace references do not match", path: ["context", "workspaceId"] });
  }
});

export type RecoveryCheckpointInput = z.infer<typeof RecoveryCheckpointInputSchema>;

// Validate a raw checkpoint submission from a client.
// Returns { ok: true, data } or { ok: false, error }.
export function validateCheckpointInput(raw: unknown): { ok: true; data: RecoveryCheckpointInput } | { ok: false; error: string } {
  if (!raw || typeof raw !== "object") return { ok: false, error: "Expected an object" };

  // Reject secret-shaped keys recursively because several allowlisted fields
  // intentionally carry structured filters, tabs and temporary UI state.
  const ctx = (raw as Record<string, unknown>).context;
  const unsafe = unsafeContext(ctx);
  if (unsafe) return { ok: false, error: unsafe };

  // Size guard before parsing.
  const serialised = JSON.stringify(raw);
  if (new TextEncoder().encode(serialised).byteLength > MAX_CONTEXT_BYTES) {
    return { ok: false, error: `Checkpoint exceeds maximum size (${MAX_CONTEXT_BYTES} bytes)` };
  }

  const result = RecoveryCheckpointInputSchema.safeParse(raw);
  if (!result.success) {
    return { ok: false, error: result.error.issues.map((i) => i.message).join("; ") };
  }
  return { ok: true, data: result.data };
}
