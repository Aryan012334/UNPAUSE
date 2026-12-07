// Bounded TipTap document snapshots for Recovery checkpoints.
// The canonical document remains stored by the existing document/Yjs system;
// this small snapshot preserves a recent editable draft for explicit recovery.

export const MAX_EDITOR_DRAFT_BYTES = 48_000;

export interface RecoveryEditorDraft {
  type: "doc";
  content?: unknown[];
  [key: string]: unknown;
}

export type EditorDraftSnapshot =
  | { editorDraft: RecoveryEditorDraft; editorDraftOmitted?: false }
  | { editorDraft?: undefined; editorDraftOmitted: true };

export function snapshotEditorDraft(value: unknown): EditorDraftSnapshot {
  if (!value || typeof value !== "object" || Array.isArray(value)) return { editorDraftOmitted: true };
  const candidate = value as Record<string, unknown>;
  if (candidate.type !== "doc" || (candidate.content !== undefined && !Array.isArray(candidate.content))) {
    return { editorDraftOmitted: true };
  }

  try {
    const encoded = new TextEncoder().encode(JSON.stringify(value));
    if (encoded.byteLength > MAX_EDITOR_DRAFT_BYTES) return { editorDraftOmitted: true };
    return { editorDraft: value as RecoveryEditorDraft, editorDraftOmitted: false };
  } catch {
    return { editorDraftOmitted: true };
  }
}
