"use client";
// Recovery Engine — resume panel.
// Shows available synchronized checkpoints and lets the user choose one to restore.
// Rendered on the workspace home or as a modal.
import { useEffect, useState, type CSSProperties } from "react";
import { ArrowClockwise, ArrowRight, CheckCircle, Warning, X } from "@phosphor-icons/react";
import type { CheckpointSummary, RecoveryCandidate } from "@/lib/recovery/types";
import { setRecoveryBaseRevision } from "@/lib/recovery/capture";
import { CheckpointCard } from "./checkpoint-card";
import { openRecoveryAvailability } from "./availability-live";

interface ResumePanelProps {
  onClose?: () => void;
  onRestored?: (candidate: RecoveryCandidate) => void;
}

type State =
  | { phase: "loading" }
  | { phase: "empty" }
  | { phase: "list"; checkpoints: CheckpointSummary[]; selected: string | null }
  | { phase: "confirming"; candidate: RecoveryCandidate; currentHead?: RecoveryCandidate }
  | { phase: "restored"; candidate: RecoveryCandidate }
  | { phase: "error"; message: string };

export function ResumePanel({ onClose, onRestored }: ResumePanelProps) {
  const [state, setState] = useState<State>({ phase: "loading" });

  useEffect(() => {
    void loadCheckpoints();
    const refreshIfVisible = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const res = await fetch("/api/recovery/checkpoints?limit=10");
        if (!res.ok) return;
        const data = await res.json() as { checkpoints: CheckpointSummary[] };
        setState((current) => {
          if (current.phase === "list") {
            return data.checkpoints.length
              ? { ...current, checkpoints: data.checkpoints, selected: data.checkpoints.some((cp) => cp.checkpointId === current.selected) ? current.selected : null }
              : { phase: "empty" };
          }
          return current.phase === "empty" && data.checkpoints.length
            ? { phase: "list", checkpoints: data.checkpoints, selected: null }
            : current;
        });
      } catch {
        // Keep the current list visible when a background refresh is offline.
      }
    };
    const closeLive = openRecoveryAvailability((event) => {
      if (event === "ready" || event === "changed") void refreshIfVisible();
    });
    // EventSource reconnects automatically; this slow check catches up if the
    // browser or network keeps the stream unavailable for a longer period.
    const fallback = window.setInterval(() => void refreshIfVisible(), 30_000);
    return () => {
      closeLive();
      window.clearInterval(fallback);
    };
  }, []);

  async function loadCheckpoints() {
    setState({ phase: "loading" });
    try {
      const res = await fetch("/api/recovery/checkpoints?limit=10");
      if (!res.ok) throw new Error("Could not load checkpoints");
      const data = await res.json() as { checkpoints: CheckpointSummary[] };
      if (!data.checkpoints?.length) {
        setState({ phase: "empty" });
      } else {
        setState({ phase: "list", checkpoints: data.checkpoints, selected: null });
      }
    } catch (err) {
      setState({ phase: "error", message: err instanceof Error ? err.message : "Unknown error" });
    }
  }

  async function handleResume(checkpointId: string) {
    setState((current) => current.phase === "list"
      ? { ...current, selected: checkpointId }
      : current);
    try {
      const res = await fetch(`/api/recovery/checkpoints/${encodeURIComponent(checkpointId)}`, {
        headers: { Accept: "application/json" },
      });
      if (!res.ok) throw new Error(res.status === 404 ? "This checkpoint is no longer available." : "Could not retrieve checkpoint");
      const candidate = await res.json() as RecoveryCandidate;
      let currentHead: RecoveryCandidate | undefined;
      if (candidate.checkpoint.status === "conflict") {
        // Compare with the latest synchronized head, not another conflict branch.
        const listResponse = await fetch("/api/recovery/checkpoints?limit=10");
        if (listResponse.ok) {
          const list = await listResponse.json() as { checkpoints: CheckpointSummary[] };
          const head = list.checkpoints.find((item) => item.status === "synced" && item.workspaceId === candidate.checkpoint.workspaceId);
          if (head) {
            const headResponse = await fetch(`/api/recovery/checkpoints/${encodeURIComponent(head.checkpointId)}`, { headers: { Accept: "application/json" } });
            if (headResponse.ok) currentHead = await headResponse.json() as RecoveryCandidate;
          }
        }
      }
      setState({ phase: "confirming", candidate, currentHead });
    } catch (err) {
      setState({ phase: "error", message: err instanceof Error ? err.message : "Unknown error" });
    }
  }

  async function confirmRestore(candidate: RecoveryCandidate) {
    try {
      const resolving = candidate.checkpoint.status === "conflict";
      const res = await fetch(`/api/recovery/checkpoints/${encodeURIComponent(candidate.checkpoint.checkpointId)}/${resolving ? "resolve" : "restore"}`, {
        method: "POST",
      });
      if (!res.ok) throw new Error(res.status === 403 ? "You no longer have access to this workspace." : "Could not restore this checkpoint.");
      const result = await res.json() as { candidate?: RecoveryCandidate; revision?: number };
      // Permissions are checked again at the moment of restoration.
      const restored = result.candidate ?? candidate;
      if (!restored.workspaceAccessible) throw new Error("You no longer have access to this workspace.");
      setRecoveryBaseRevision(restored.checkpoint.userId, restored.checkpoint.workspaceId, result.revision ?? restored.checkpoint.revision);
      setState({ phase: "restored", candidate: restored });
      if (onRestored) onRestored(restored);
      else if (
        restored.workspaceAccessible &&
        (!restored.checkpoint.context.pageId || restored.pageAccessible) &&
        restored.checkpoint.context.route.startsWith("/") &&
        !restored.checkpoint.context.route.startsWith("//") &&
        !restored.checkpoint.context.route.includes("\\")
      ) {
        try {
          sessionStorage.setItem("unpause:recovery:restore", JSON.stringify({
            pageId: restored.checkpoint.context.pageId,
            editorPosition: restored.checkpoint.context.editorPosition,
            editorDraft: restored.checkpoint.context.editorDraft,
            editorDraftOmitted: restored.checkpoint.context.editorDraftOmitted,
            scroll: restored.checkpoint.context.scroll,
            databaseId: restored.checkpoint.context.databaseId,
            viewId: restored.checkpoint.context.viewId,
            selectedRecordId: restored.checkpoint.context.selectedRecordId,
            filters: restored.checkpoint.context.filters,
            sorting: restored.checkpoint.context.sorting,
            panels: restored.checkpoint.context.panels,
            createdAt: Date.now(),
          }));
        } catch {}
        window.location.assign(restored.checkpoint.context.route);
      }
    } catch (err) {
      setState({ phase: "error", message: err instanceof Error ? err.message : "Unknown error" });
    }
  }

  return (
    <div
      className="resume-panel"
      style={{
        background: "var(--color-surface)",
        border: "1px solid var(--color-border)",
        borderRadius: 12,
        padding: 20,
        maxWidth: 420,
        width: "100%",
        position: "relative",
      }}
      role="region"
      aria-label="Resume your work checkpoints"
    >
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 16 }}>
        <div>
          <h2 style={{ margin: 0, fontSize: 16, fontWeight: 600 }}>Resume your work</h2>
          <p style={{ margin: "4px 0 0", fontSize: 12, color: "var(--color-text-2)" }}>
            Restore a synchronized checkpoint from another device.
          </p>
        </div>
        {onClose && (
          <button
            onClick={onClose}
            aria-label="Close"
            style={{ background: "none", border: "none", cursor: "pointer", padding: 4, color: "var(--color-text-2)" }}
          >
            <X size={16} />
          </button>
        )}
      </div>

      {state.phase === "loading" && (
        <div style={{ textAlign: "center", padding: "24px 0", color: "var(--color-text-2)" }}>
          <ArrowClockwise size={20} style={{ animation: "spin 1s linear infinite" }} />
          <p style={{ marginTop: 8, fontSize: 13 }}>Loading checkpoints…</p>
        </div>
      )}

      {state.phase === "empty" && (
        <div style={{ textAlign: "center", padding: "24px 0", color: "var(--color-text-2)" }}>
          <p style={{ fontSize: 13 }}>No synchronized checkpoints found.</p>
          <p style={{ fontSize: 11, marginTop: 4 }}>Work on another device and your checkpoint will appear here.</p>
        </div>
      )}

      {state.phase === "list" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {state.checkpoints.map((cp) => (
            <CheckpointCard
              key={cp.checkpointId}
              checkpoint={cp}
              onResume={handleResume}
              selected={state.selected === cp.checkpointId}
            />
          ))}
        </div>
      )}

      {state.phase === "confirming" && (
        <div>
          <RestoreSummary candidate={state.candidate} />
          {state.candidate.checkpoint.status === "conflict" && (
            <ConflictReview
              candidate={state.candidate}
              currentHead={state.currentHead}
              onKeepCurrent={() => void loadCheckpoints()}
            />
          )}
          <div style={{ display: "flex", gap: 8, marginTop: 16 }}>
            <button
              className="button"
              onClick={() => void confirmRestore(state.candidate)}
              style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", gap: 6 }}
            >
              <ArrowRight size={14} />
              {state.candidate.checkpoint.status === "conflict" ? "Restore and keep this branch" : "Resume"}
            </button>
            <button
              className="button button--secondary"
              onClick={() => void loadCheckpoints()}
            >
              Back
            </button>
          </div>
        </div>
      )}

      {state.phase === "restored" && (
        <div style={{ textAlign: "center", padding: "16px 0" }}>
          <CheckCircle size={32} style={{ color: "var(--color-green, #22c55e)" }} />
          <p style={{ fontWeight: 600, marginTop: 8, fontSize: 14 }}>Workspace restored</p>
          <RestoreSummary candidate={state.candidate} />
        </div>
      )}

      {state.phase === "error" && (
        <div style={{ textAlign: "center", padding: "16px 0", color: "var(--color-warning, #f59e0b)" }}>
          <Warning size={24} />
          <p style={{ fontSize: 13, marginTop: 8 }}>{state.message}</p>
          <button className="button button--secondary" onClick={() => void loadCheckpoints()} style={{ marginTop: 8 }}>
            Try again
          </button>
        </div>
      )}
    </div>
  );
}

function ConflictReview({ candidate, currentHead, onKeepCurrent }: {
  candidate: RecoveryCandidate;
  currentHead?: RecoveryCandidate;
  onKeepCurrent: () => void;
}) {
  const fields: Array<[string, keyof RecoveryCandidate["checkpoint"]["context"]]> = [
    ["Route", "route"], ["Page", "pageId"], ["Database", "databaseId"], ["View", "viewId"],
    ["Selected record", "selectedRecordId"], ["Selected task", "selectedTaskId"], ["Filters", "filters"],
    ["Sorting", "sorting"], ["Navigation", "navigation"], ["Tabs", "tabs"], ["Panels", "panels"],
    ["Scroll position", "scroll"], ["Layout", "layout"], ["Editor position", "editorPosition"],
    ["Draft references", "draftReferences"], ["Workflow stage", "workflowStage"], ["Temporary state", "temporaryState"],
  ];
  const selectedContext = candidate.checkpoint.context;
  const currentContext = currentHead?.checkpoint.context;
  return (
    <section aria-labelledby="recovery-conflict-title" style={{ marginTop: 14, padding: 12, border: "1px solid var(--color-border)", borderRadius: 8 }}>
      <h3 id="recovery-conflict-title" style={{ margin: "0 0 4px", fontSize: 13 }}>Review the two versions</h3>
      <p style={{ margin: "0 0 10px", fontSize: 11, color: "var(--color-text-2)" }}>
        Compare the current synchronized checkpoint with the selected branch. Both versions are retained after either choice.
      </p>
      {currentHead ? <div style={{ overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 11 }}>
          <caption style={{ textAlign: "left", paddingBottom: 6 }}>Checkpoint context differences</caption>
          <thead><tr><th scope="col" style={cellStyle}>Context field</th><th scope="col" style={cellStyle}>Current synced</th><th scope="col" style={cellStyle}>Selected branch</th></tr></thead>
          <tbody>{fields.map(([label, key]) => {
            const before = currentContext?.[key];
            const after = selectedContext[key];
            const changed = stableValue(before) !== stableValue(after);
            return <tr key={key}>
              <th scope="row" style={{ ...cellStyle, fontWeight: 500 }}>{label}{changed && <span> · changed</span>}</th>
              <td style={cellStyle}>{displayValue(before)}</td><td style={cellStyle}>{displayValue(after)}</td>
            </tr>;
          })}</tbody>
        </table>
      </div> : <p role="status" style={{ fontSize: 11, color: "var(--color-warning, #f59e0b)" }}>The current synced checkpoint could not be loaded, so a field comparison is unavailable.</p>}
      <button type="button" className="button button--secondary" onClick={onKeepCurrent} style={{ marginTop: 10 }}>
        Keep current synced version
      </button>
    </section>
  );
}

const cellStyle: CSSProperties = { borderBottom: "1px solid var(--color-border)", padding: "5px 6px", textAlign: "left", verticalAlign: "top", maxWidth: 150, overflowWrap: "anywhere" };

function stableValue(value: unknown): string {
  if (value === undefined) return "<unset>";
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(stableValue).join(",")}]`;
  return `{${Object.keys(value as Record<string, unknown>).sort().map((key) => `${key}:${stableValue((value as Record<string, unknown>)[key])}`).join(",")}}`;
}

function displayValue(value: unknown): string {
  if (value === undefined || value === null || value === "") return "Not set";
  const text = typeof value === "string" ? value : JSON.stringify(value);
  return text.length > 160 ? `${text.slice(0, 157)}…` : text;
}


function RestoreSummary({ candidate }: { candidate: RecoveryCandidate }) {
  const { checkpoint, workspaceAccessible, pageAccessible, skippedFields } = candidate;
  const ctx = checkpoint.context;

  return (
    <div style={{ fontSize: 12, lineHeight: 1.6, color: "var(--color-text-2)", marginTop: 8 }}>
      <div>
        <span style={{ color: workspaceAccessible ? "var(--color-green, #22c55e)" : "var(--color-warning, #f59e0b)" }}>
          {workspaceAccessible ? "✓" : "✗"} Workspace
        </span>
        {ctx.pageId && (
          <>
            {" · "}
            <span style={{ color: pageAccessible ? "var(--color-green, #22c55e)" : "var(--color-warning, #f59e0b)" }}>
              {pageAccessible ? "✓" : "✗"} Page
            </span>
          </>
        )}
      </div>
      {skippedFields.length > 0 && (
        <div style={{ marginTop: 4, color: "var(--color-warning, #f59e0b)" }}>
          Skipped: {skippedFields.join(", ")}
        </div>
      )}
      <div style={{ marginTop: 4 }}>
        Last synced: {new Date(checkpoint.synchronizedAt ?? checkpoint.capturedAt).toLocaleString("en-GB")}
      </div>
      {checkpoint.status === "conflict" && (
        <div role="status" style={{ marginTop: 8, padding: 8, borderRadius: 6, background: "var(--color-warning-bg, #f59e0b18)" }}>
          This checkpoint diverged from a newer session. Restoring this branch makes it current and retains both versions.
        </div>
      )}
      {checkpoint.metadata.deviceLabel && (
        <div>From: {checkpoint.metadata.deviceLabel}</div>
      )}
    </div>
  );
}
