"use client";
// Recovery Engine — resume panel.
// Shows available synchronized checkpoints and lets the user choose one to restore.
// Rendered on the workspace home or as a modal.
import { useCallback, useEffect, useState } from "react";
import { ArrowClockwise, ArrowRight, CheckCircle, Warning, X } from "@phosphor-icons/react";
import type { CheckpointSummary, RecoveryCandidate } from "@/lib/recovery/types";
import { CheckpointCard } from "./checkpoint-card";

interface ResumePanelProps {
  onClose?: () => void;
  onRestored?: (candidate: RecoveryCandidate) => void;
}

type State =
  | { phase: "loading" }
  | { phase: "empty" }
  | { phase: "list"; checkpoints: CheckpointSummary[]; selected: string | null }
  | { phase: "confirming"; candidate: RecoveryCandidate }
  | { phase: "restored"; candidate: RecoveryCandidate }
  | { phase: "error"; message: string };

export function ResumePanel({ onClose, onRestored }: ResumePanelProps) {
  const [state, setState] = useState<State>({ phase: "loading" });

  useEffect(() => {
    void loadCheckpoints();
    const timer = window.setInterval(async () => {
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
    }, 15_000);
    return () => window.clearInterval(timer);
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
      setState({ phase: "confirming", candidate });
    } catch (err) {
      setState({ phase: "error", message: err instanceof Error ? err.message : "Unknown error" });
    }
  }

  async function confirmRestore(candidate: RecoveryCandidate) {
    try {
      const res = await fetch(`/api/recovery/checkpoints/${encodeURIComponent(candidate.checkpoint.checkpointId)}/restore`, {
        method: "POST",
      });
      if (!res.ok) throw new Error(res.status === 403 ? "You no longer have access to this workspace." : "Could not restore this checkpoint.");
      const result = await res.json() as { candidate?: RecoveryCandidate };
      // Permissions are checked again at the moment of restoration.
      const restored = result.candidate ?? candidate;
      if (!restored.workspaceAccessible) throw new Error("You no longer have access to this workspace.");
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
            scroll: restored.checkpoint.context.scroll,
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
          <div style={{ display: "flex", gap: 8, marginTop: 16 }}>
            <button
              className="button"
              onClick={() => void confirmRestore(state.candidate)}
              style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", gap: 6 }}
            >
              <ArrowRight size={14} />
              Resume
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
      {checkpoint.metadata.deviceLabel && (
        <div>From: {checkpoint.metadata.deviceLabel}</div>
      )}
    </div>
  );
}
