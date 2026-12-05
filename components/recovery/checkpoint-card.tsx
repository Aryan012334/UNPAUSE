"use client";
// Recovery Engine — checkpoint card.
// Displays a checkpoint summary with device, time, and workspace info.
import { ArrowRight, Clock, DeviceTablet, Desktop, DeviceMobile, Globe } from "@phosphor-icons/react";
import type { CheckpointSummary } from "@/lib/recovery/types";

function DeviceIcon({ deviceClass }: { deviceClass?: string }) {
  if (deviceClass === "phone") return <DeviceMobile size={16} />;
  if (deviceClass === "tablet") return <DeviceTablet size={16} />;
  if (deviceClass === "desktop") return <Desktop size={16} />;
  return <Globe size={16} />;
}

function relativeTime(isoDate: string): string {
  const diff = Date.now() - new Date(isoDate).getTime();
  const mins = Math.floor(diff / 60_000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

interface CheckpointCardProps {
  checkpoint: CheckpointSummary;
  onResume?: (checkpointId: string) => void;
  selected?: boolean;
}

export function CheckpointCard({ checkpoint, onResume, selected }: CheckpointCardProps) {
  const time = checkpoint.synchronizedAt ?? checkpoint.capturedAt;
  const deviceName = checkpoint.deviceLabel ?? checkpoint.deviceClass ?? "Unknown device";

  return (
    <div
      className={`checkpoint-card${selected ? " checkpoint-card--selected" : ""}`}
      style={{
        display: "flex",
        alignItems: "center",
        gap: 12,
        padding: "10px 14px",
        borderRadius: 8,
        border: `1px solid ${selected ? "var(--color-primary, #6366f1)" : "var(--color-border)"}`,
        background: selected ? "var(--color-primary-bg, #6366f110)" : "var(--color-surface)",
        cursor: onResume ? "pointer" : "default",
        transition: "border-color 0.15s, background 0.15s",
      }}
      onClick={() => onResume?.(checkpoint.checkpointId)}
      role={onResume ? "button" : undefined}
      tabIndex={onResume ? 0 : undefined}
      onKeyDown={onResume ? (e) => e.key === "Enter" && onResume(checkpoint.checkpointId) : undefined}
      aria-pressed={selected}
    >
      <DeviceIcon deviceClass={checkpoint.deviceClass} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontWeight: 500, fontSize: 13, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
          {deviceName}
        </div>
        <div style={{ fontSize: 11, color: "var(--color-text-2)", display: "flex", alignItems: "center", gap: 4, marginTop: 2 }}>
          <Clock size={10} />
          <span>{relativeTime(time)}</span>
          {checkpoint.pageId && <span>· Page saved</span>}
        </div>
        {checkpoint.status === "conflict" && (
          <span style={{ display: "inline-block", marginTop: 4, padding: "2px 6px", borderRadius: 5, fontSize: 10, color: "var(--color-warning, #b45309)", background: "var(--color-warning-bg, #f59e0b18)" }}>
            Conflict · choose version
          </span>
        )}
      </div>
      {onResume && (
        <ArrowRight size={14} style={{ color: "var(--color-text-2)", flexShrink: 0 }} />
      )}
    </div>
  );
}
