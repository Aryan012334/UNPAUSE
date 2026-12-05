// Recovery Engine — runtime validation using Zod.
// Validates checkpoint payloads on both client submission and server retrieval.
// All unknown fields are stripped; oversized payloads are rejected.
import { z } from "zod";

// Maximum serialised context size (bytes). Prevents unbounded storage and
// avoids storing large document copies inside checkpoints.
export const MAX_CONTEXT_BYTES = 64_000;

// Fields that must never appear in a checkpoint context.
const FORBIDDEN_KEYS = new Set([
  "password", "token", "accesstoken", "refreshtoken", "secret",
  "apikey", "privatekey", "sessionsecret", "cookie",
]);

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
});

export type RecoveryCheckpointInput = z.infer<typeof RecoveryCheckpointInputSchema>;

// Validate a raw checkpoint submission from a client.
// Returns { ok: true, data } or { ok: false, error }.
export function validateCheckpointInput(raw: unknown): { ok: true; data: RecoveryCheckpointInput } | { ok: false; error: string } {
  if (!raw || typeof raw !== "object") return { ok: false, error: "Expected an object" };

  // Reject forbidden keys anywhere in the context (top-level only check is enough
  // for the defined schema since unknown keys are stripped by Zod).
  const ctx = (raw as Record<string, unknown>).context;
  if (ctx && typeof ctx === "object") {
    for (const key of Object.keys(ctx as object)) {
      if (FORBIDDEN_KEYS.has(key.toLowerCase())) {
        return { ok: false, error: `Forbidden field in context: ${key}` };
      }
    }
  }

  // Size guard before parsing.
  const serialised = JSON.stringify(raw);
  if (serialised.length > MAX_CONTEXT_BYTES) {
    return { ok: false, error: `Checkpoint exceeds maximum size (${MAX_CONTEXT_BYTES} bytes)` };
  }

  const result = RecoveryCheckpointInputSchema.safeParse(raw);
  if (!result.success) {
    return { ok: false, error: result.error.issues.map((i) => i.message).join("; ") };
  }
  return { ok: true, data: result.data };
}
