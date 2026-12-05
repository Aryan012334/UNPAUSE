"use client";
// Recovery Engine — sync status indicator.
// A small chip showing the current checkpoint sync status.
// Used in the workspace top bar or sidebar.
import { useEffect, useState } from "react";
import { ArrowClockwise, Check, CloudArrowUp, Warning, WifiSlash } from "@phosphor-icons/react";
import { onCheckpointStatusChange, type CheckpointStatus } from "@/lib/recovery/capture";

const LABELS: Record<CheckpointStatus, string> = {
  local: "Saved on this device",
  syncing: "Syncing…",
  synced: "Synced across devices",
  conflict: "Conflict needs review",
  sync_failed: "Could not sync — retrying",
};

const COLORS: Record<CheckpointStatus, string> = {
  local: "var(--color-text-3)",
  syncing: "var(--color-blue)",
  synced: "var(--color-green, #22c55e)",
  conflict: "var(--color-warning, #f59e0b)",
  sync_failed: "var(--color-warning, #f59e0b)",
};

export function SyncIndicator({ compact = false }: { compact?: boolean }) {
  const [status, setStatus] = useState<CheckpointStatus>("local");

  useEffect(() => {
    return onCheckpointStatusChange(setStatus);
  }, []);

  const label = LABELS[status];
  const color = COLORS[status];

  return (
    <span
      className="sync-indicator"
      title={label}
      aria-label={label}
      style={{ color, display: "inline-flex", alignItems: "center", gap: 4, fontSize: 12 }}
    >
      {status === "syncing" && <ArrowClockwise size={12} style={{ animation: "spin 1s linear infinite" }} />}
      {status === "synced" && <Check size={12} />}
      {status === "local" && <CloudArrowUp size={12} />}
      {(status === "conflict" || status === "sync_failed") && <Warning size={12} />}
      {!compact && <span>{label}</span>}
    </span>
  );
}
