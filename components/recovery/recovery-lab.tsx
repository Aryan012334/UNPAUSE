"use client";

import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { ArrowClockwise, ArrowSquareOut, CheckCircle, ClockCounterClockwise, CloudArrowUp, DeviceMobile, Desktop, Eye, FloppyDisk, Warning } from "@phosphor-icons/react";
import type { CheckpointSummary, RecoveryCandidate, RecoveryContext } from "@/lib/recovery/types";
import { captureNow, onCheckpointStatusChange, syncCheckpoint, type CheckpointStatus as LiveCheckpointStatus } from "@/lib/recovery/capture";
import { getLocalCheckpoints } from "@/lib/recovery/local-store";
import { ResumePanel } from "./resume-panel";
import { clearAccountData } from "../sign-out";
import { openRecoveryAvailability } from "./availability-live";
import styles from "./recovery-lab.module.css";

type RecoveryLabProps = {
  userId: string;
  context: RecoveryContext;
  onClose: () => void;
};

type DeviceSession = {
  id: string;
  current: boolean;
  app: string;
  browser: string;
  system: string;
  createdAt: number | null;
  lastSeen: number | null;
  expires: number;
  remember: boolean;
  widgetsOnly?: boolean;
};

const STATUS_TEXT: Record<LiveCheckpointStatus, string> = {
  local: "Saved on this device",
  syncing: "Syncing to your account…",
  synced: "Synced to your account",
  conflict: "A concurrent checkpoint needs review",
  sync_failed: "Sync failed; the local checkpoint is kept",
};

export function RecoveryLab({ userId, context, onClose }: RecoveryLabProps) {
  const [status, setStatus] = useState<LiveCheckpointStatus>("local");
  const [checkpoints, setCheckpoints] = useState<CheckpointSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [capturing, setCapturing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [preview, setPreview] = useState<RecoveryCandidate | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [showTimeline, setShowTimeline] = useState(false);
  const [devices, setDevices] = useState<DeviceSession[] | null>(null);
  const [deviceError, setDeviceError] = useState<string | null>(null);
  const [revoking, setRevoking] = useState<string | null>(null);

  const currentLocation = useMemo(() => {
    if (typeof window === "undefined") return "";
    return window.location.origin;
  }, []);

  const refresh = useCallback(async (quiet = false): Promise<CheckpointSummary[] | null> => {
    if (!quiet) setLoading(true);
    try {
      const response = await fetch("/api/recovery/checkpoints?limit=20", { headers: { Accept: "application/json" }, cache: "no-store" });
      if (!response.ok) throw new Error(response.status === 401 ? "Sign in again to view your recovery checkpoints." : "Could not load recovery checkpoints.");
      const body = await response.json() as { checkpoints?: CheckpointSummary[] };
      const items = Array.isArray(body.checkpoints) ? body.checkpoints : [];
      setCheckpoints(items);
      setError(null);
      return items;
    } catch (cause) {
      if (!quiet) setError(cause instanceof Error ? cause.message : "Could not load recovery checkpoints.");
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  const loadDevices = useCallback(async () => {
    try {
      const response = await fetch("/api/sessions", { headers: { Accept: "application/json" }, cache: "no-store" });
      if (!response.ok) throw new Error("Could not load signed-in devices.");
      const body = await response.json() as { sessions?: DeviceSession[] };
      setDevices(Array.isArray(body.sessions) ? body.sessions : []);
      setDeviceError(null);
    } catch (cause) {
      setDeviceError(cause instanceof Error ? cause.message : "Could not load signed-in devices.");
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onCheckpointStatusChange(setStatus);
    void refresh();
    void loadDevices();
    const closeLive = openRecoveryAvailability((event) => {
      if (event === "changed" || event === "ready") void refresh(true);
      if (event === "revoked") setError("This session is no longer authorized to receive recovery updates. Sign in again.");
    });
    // Keep a bounded fallback if EventSource is blocked by the browser or network.
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void refresh(true);
    }, 30000);
    const deviceTimer = window.setInterval(() => {
      if (document.visibilityState === "visible") void loadDevices();
    }, 30000);
    return () => {
      unsubscribe();
      closeLive();
      window.clearInterval(timer);
      window.clearInterval(deviceTimer);
    };
  }, [loadDevices, refresh]);

  async function captureCurrentSession() {
    setCapturing(true);
    setError(null);
    setNotice(null);
    try {
      // Use the same versioned capture model as automatic recovery, but always
      // create a new manual item so the drill works even when navigation has
      // not changed since the last automatic checkpoint.
      const local = await getLocalCheckpoints(userId);
      const existingIds = new Set(local.map((checkpoint) => checkpoint.checkpointId));
      const editorSnapshot = local.find((checkpoint) =>
        checkpoint.workspaceId === context.workspaceId &&
        checkpoint.context.pageId === context.pageId &&
        (checkpoint.context.editorDraft !== undefined || checkpoint.context.editorDraftOmitted === true),
      );
      const captureContext: RecoveryContext = editorSnapshot
        ? {
            ...context,
            editorPosition: context.editorPosition ?? editorSnapshot.context.editorPosition,
            ...(editorSnapshot.context.editorDraft !== undefined ? { editorDraft: editorSnapshot.context.editorDraft } : {}),
            ...(editorSnapshot.context.editorDraftOmitted ? { editorDraftOmitted: true } : {}),
          }
        : context;
      await captureNow(userId, captureContext, "manual");
      const savedLocal = (await getLocalCheckpoints(userId)).find((checkpoint) => !existingIds.has(checkpoint.checkpointId));
      if (!savedLocal) throw new Error("The checkpoint could not be saved to this device. Check browser storage and try again.");
      const acknowledged = await syncCheckpoint(savedLocal);
      const items = await refresh(true);
      const acknowledgedLocal = (await getLocalCheckpoints(userId)).find((checkpoint) => checkpoint.capturedAt === savedLocal.capturedAt && checkpoint.workspaceId === savedLocal.workspaceId);
      const serverCopy = items?.find((item) => item.checkpointId === (acknowledgedLocal?.checkpointId ?? savedLocal.checkpointId));
      const synced = acknowledged && serverCopy?.status === "synced";
      setNotice(synced
        ? "Checkpoint saved locally and confirmed by the server."
        : serverCopy?.status === "conflict"
          ? "Checkpoint saved on this device and preserved on the server as a conflict branch. Review it in the Recovery Timeline."
          : navigator.onLine
            ? "Checkpoint is saved locally. The server did not confirm sync; it remains available here for retry."
            : "Checkpoint is saved locally. It will sync when this device reconnects.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save a recovery checkpoint.");
    } finally {
      setCapturing(false);
    }
  }

  async function loadPreview(checkpointId: string) {
    setPreviewLoading(true);
    setPreview(null);
    setError(null);
    try {
      const response = await fetch(`/api/recovery/checkpoints/${encodeURIComponent(checkpointId)}`, { headers: { Accept: "application/json" }, cache: "no-store" });
      if (!response.ok) throw new Error(response.status === 404 ? "This checkpoint is no longer available." : "Could not preview this checkpoint.");
      const value = await response.json() as RecoveryCandidate;
      setPreview(value);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not preview this checkpoint.");
    } finally {
      setPreviewLoading(false);
    }
  }

  async function revokeDevice(device: DeviceSession) {
    const deviceName = device.current ? "this device" : device.app || device.browser || device.system || "this device";
    if (!window.confirm(`Sign out ${deviceName}? That session will lose access immediately.`)) return;
    setRevoking(device.id);
    setDeviceError(null);
    try {
      const response = await fetch("/api/sessions/end", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: device.id }),
      });
      const result = await response.json().catch(() => ({})) as { current?: boolean; error?: string };
      if (!response.ok) throw new Error(result.error || "Could not end this session.");
      if (result.current) {
        await clearAccountData();
        window.location.assign("/login");
        return;
      }
      await loadDevices();
    } catch (cause) {
      setDeviceError(cause instanceof Error ? cause.message : "Could not end this session.");
    } finally {
      setRevoking(null);
    }
  }

  const latest = checkpoints[0];
  const conflictCount = checkpoints.filter((checkpoint) => checkpoint.status === "conflict").length;

  return (
    <section className={styles.root} aria-labelledby="recovery-lab-title">
      <header className={styles.header}>
        <div>
          <p className={styles.eyebrow}>Continuity control room <span>·</span> Guided recovery drill</p>
          <h2 id="recovery-lab-title" className={styles.title}>Recovery Lab</h2>
          <p className={styles.intro}>
            Capture this real workspace, open UNPAUSE on a second signed-in device, then preview and resume the server checkpoint there.
          </p>
        </div>
        <button type="button" className="button button--secondary" onClick={onClose}>Close</button>
      </header>

      <div className={styles.steps}>
        <Step number="01" title="Capture this device" icon={<FloppyDisk size={18} />}>
          Save the current workspace and route as a local checkpoint, then try the authenticated server sync.
          <button type="button" className="button" onClick={() => void captureCurrentSession()} disabled={capturing} style={{ marginTop: 12, width: "100%" }}>
            {capturing ? "Saving checkpoint…" : "Capture this session"}
          </button>
        </Step>
        <Step number="02" title="Open a second device" icon={<DeviceMobile size={18} />}>
          Sign in to the same account on another browser or phone and open this same server address.
          {currentLocation && <code style={{ display: "block", overflowWrap: "anywhere", fontSize: 11, marginTop: 9 }}>{currentLocation}</code>}
          <a href={currentLocation || undefined} target="_blank" rel="noreferrer" className="text-button" style={{ display: "inline-flex", alignItems: "center", gap: 5, marginTop: 8 }}>
            Open another tab <ArrowSquareOut size={13} />
          </a>
        </Step>
        <Step number="03" title="Preview and resume" icon={<Desktop size={18} />}>
          The list refreshes when the authenticated server reports new checkpoint activity, with a 30-second fallback. Select a checkpoint to inspect its real saved context.
          <button type="button" className="button button--secondary" onClick={() => void refresh()} disabled={loading} style={{ marginTop: 12, width: "100%" }}>
            <ArrowClockwise size={14} /> Refresh now
          </button>
        </Step>
      </div>

      <div className={styles.metrics} aria-label="Recovery overview">
        <Metric label="Server checkpoints" value={loading ? "—" : String(checkpoints.length)} detail="Available to this account" />
        <Metric label="Conflict branches" value={loading ? "—" : String(conflictCount)} detail={conflictCount ? "Both versions are retained" : "No unresolved branches"} alert={conflictCount > 0} />
        <Metric label="Signed-in devices" value={devices === null ? "—" : String(devices.length)} detail="Session records · refreshed live" />
        <Metric label="Latest sync" value={latest ? new Date(latest.synchronizedAt || latest.capturedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "—"} detail={latest ? `${latest.deviceLabel || latest.deviceClass || "Device"} · ${latest.status}` : "Capture work to begin"} />
      </div>

      <div className={styles.status} role="status" aria-live="polite">
        {status === "synced" ? <CheckCircle size={18} color="var(--color-green, #22c55e)" /> : status === "conflict" || status === "sync_failed" ? <Warning size={18} color="var(--color-warning, #f59e0b)" /> : <CloudArrowUp size={18} color="var(--color-text-2)" />}
        <span style={{ fontSize: 13 }}>{STATUS_TEXT[status]}</span>
        <span style={{ marginLeft: "auto", color: "var(--color-text-3)", fontSize: 11 }}>{typeof navigator === "undefined" || navigator.onLine ? "Online" : "Offline"}</span>
      </div>

      {notice && <p role="status" style={{ padding: 12, borderRadius: 8, background: "var(--color-surface-2, var(--color-surface))", margin: "0 0 12px" }}>{notice}</p>}
      {error && <p role="alert" style={{ padding: 12, borderRadius: 8, color: "var(--color-warning, #f59e0b)", margin: "0 0 12px" }}>{error}</p>}

      <section className={styles.panel} aria-labelledby="recovery-lab-checkpoints">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, marginBottom: 10 }}>
          <h3 id="recovery-lab-checkpoints" style={{ margin: 0, fontSize: 15 }}>Server checkpoints</h3>
          <span style={{ color: "var(--color-text-3)", fontSize: 11 }}>Authenticated account only</span>
        </div>
        {loading ? <p style={{ color: "var(--color-text-2)" }}>Loading checkpoints…</p> : checkpoints.length === 0 ? (
          <p style={{ color: "var(--color-text-2)", margin: "10px 0" }}>No server checkpoints yet. Capture a session above while online, or reconnect to sync a saved local checkpoint.</p>
        ) : (
          <ol style={{ listStyle: "none", padding: 0, margin: 0, display: "grid", gap: 8 }}>
            {checkpoints.map((checkpoint) => (
              <li key={checkpoint.checkpointId} style={{ display: "flex", alignItems: "center", gap: 10, border: "1px solid var(--color-border)", borderRadius: 9, padding: 10 }}>
                <ClockCounterClockwise size={18} color="var(--color-blue)" />
                <div style={{ minWidth: 0, flex: 1 }}>
                  <strong style={{ display: "block", fontSize: 13, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{routeLabel(checkpoint.route)}</strong>
                  <span style={{ fontSize: 11, color: "var(--color-text-2)" }}>{new Date(checkpoint.capturedAt).toLocaleString()} · {checkpoint.deviceLabel || checkpoint.deviceClass || "This device"} · {checkpoint.status}</span>
                </div>
                <button type="button" className="button button--secondary" onClick={() => void loadPreview(checkpoint.checkpointId)} aria-label={`Preview checkpoint from ${new Date(checkpoint.capturedAt).toLocaleString()}`}>
                  <Eye size={15} /> Preview
                </button>
              </li>
            ))}
          </ol>
        )}
      </section>

      <section className={styles.panel} aria-labelledby="recovery-lab-devices">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, marginBottom: 10 }}>
          <h3 id="recovery-lab-devices" style={{ margin: 0, fontSize: 15 }}>Device Center</h3>
          <button type="button" className="button button--secondary" onClick={() => void loadDevices()}>Refresh devices</button>
        </div>
        <p style={{ margin: "0 0 10px", color: "var(--color-text-2)", fontSize: 11 }}>Session presence is approximate. “Last active” comes from the authenticated session record; old sessions are not marked online.</p>
        {deviceError && <p role="alert" style={{ color: "var(--color-warning, #f59e0b)" }}>{deviceError}</p>}
        {devices === null ? <p role="status">Loading signed-in devices…</p> : devices.length === 0 ? <p>No active sessions were returned for this account.</p> : (
          <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "grid", gap: 8 }}>
            {devices.map((device) => {
              const name = [device.app.replace(/\bFlowplan\b/g, "UNPAUSE"), device.browser, device.system].filter(Boolean).join(" · ") || "Unknown device";
              return (
                <li key={device.id} style={{ display: "flex", alignItems: "center", gap: 10, border: "1px solid var(--color-border)", borderRadius: 9, padding: 10 }}>
                  {device.current ? <Desktop size={18} color="var(--color-blue)" /> : <DeviceMobile size={18} color="var(--color-text-2)" />}
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <strong style={{ display: "block", fontSize: 12 }}>{name}{device.current ? " · This device" : ""}</strong>
                    <span style={{ fontSize: 11, color: "var(--color-text-2)" }}>Last active {formatSessionTime(device.lastSeen || device.createdAt)} · Session ends {formatSessionTime(device.expires)}</span>
                  </div>
                  <button type="button" className="button button--secondary" disabled={revoking === device.id} onClick={() => void revokeDevice(device)}>
                    {revoking === device.id ? "Signing out…" : "Sign out"}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {previewLoading && <p role="status" style={{ marginTop: 12 }}>Loading checkpoint preview…</p>}
      {preview && (
        <section aria-labelledby="recovery-lab-preview" style={{ marginTop: 12, border: "1px solid var(--color-border)", borderRadius: 12, padding: 14 }}>
          <h3 id="recovery-lab-preview" style={{ margin: "0 0 8px", fontSize: 15 }}>Checkpoint preview</h3>
          {!preview.workspaceAccessible || !preview.pageAccessible
            ? <p role="alert" style={{ color: "var(--color-warning, #f59e0b)" }}>This checkpoint references content that is no longer accessible. It will not be restored.</p>
            : <>
              <dl style={{ display: "grid", gridTemplateColumns: "max-content 1fr", gap: "6px 14px", margin: 0, fontSize: 12 }}>
                <dt style={{ color: "var(--color-text-2)" }}>Route</dt><dd style={{ margin: 0, overflowWrap: "anywhere" }}>{routeLabel(preview.checkpoint.context.route)}</dd>
                <dt style={{ color: "var(--color-text-2)" }}>Workspace</dt><dd style={{ margin: 0 }}>{preview.checkpoint.workspaceId}</dd>
                <dt style={{ color: "var(--color-text-2)" }}>Captured</dt><dd style={{ margin: 0 }}>{new Date(preview.checkpoint.capturedAt).toLocaleString()}</dd>
                <dt style={{ color: "var(--color-text-2)" }}>Device</dt><dd style={{ margin: 0 }}>{preview.checkpoint.metadata.deviceLabel || preview.checkpoint.metadata.deviceClass || "Unknown device"}</dd>
                <dt style={{ color: "var(--color-text-2)" }}>Restorable fields</dt><dd style={{ margin: 0 }}>{Object.keys(preview.checkpoint.context).filter((key) => key !== "workspaceId" && key !== "route").join(", ") || "Route and workspace"}</dd>
              </dl>
              {preview.skippedFields.length > 0 && <p style={{ fontSize: 11, color: "var(--color-text-2)" }}>Unavailable fields will be skipped: {preview.skippedFields.join(", ")}.</p>}
              <button type="button" className="button" onClick={() => setShowTimeline(true)} style={{ marginTop: 12 }}>Open Recovery Timeline to resume</button>
            </>}
        </section>
      )}

      {showTimeline && (
        <section aria-label="Recovery timeline" style={{ marginTop: 14, borderTop: "1px solid var(--color-border)", paddingTop: 14 }}>
          <h3 style={{ margin: "0 0 10px", fontSize: 15 }}>Choose a checkpoint to restore</h3>
          <ResumePanel onClose={() => setShowTimeline(false)} />
        </section>
      )}

      {latest && <p style={{ margin: "12px 0 0", color: "var(--color-text-3)", fontSize: 11 }}>Latest server checkpoint: {new Date(latest.capturedAt).toLocaleString()}. Availability updates use an authenticated event stream with a 30-second fallback.</p>}
    </section>
  );
}

function Step({ number, title, icon, children }: { number: string; title: string; icon: ReactNode; children: ReactNode }) {
  return (
    <article className={styles.step}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8, color: "var(--color-blue)" }}>
        {icon}<span style={{ fontSize: 10, letterSpacing: ".1em", fontWeight: 700 }}>{number}</span>
      </div>
      <h3 style={{ margin: "0 0 5px", fontSize: 14 }}>{title}</h3>
      <div style={{ color: "var(--color-text-2)", fontSize: 12, lineHeight: 1.5 }}>{children}</div>
    </article>
  );
}

function Metric({ label, value, detail, alert = false }: { label: string; value: string; detail: string; alert?: boolean }) {
  return (
    <article className={alert ? styles.metricAlert : styles.metric}>
      <div style={{ fontSize: 10, color: "var(--color-text-2)", letterSpacing: ".08em", textTransform: "uppercase" }}>{label}</div>
      <strong style={{ display: "block", fontSize: 21, lineHeight: 1.15, marginTop: 4, color: alert ? "var(--color-warning, #f59e0b)" : "var(--color-text)" }}>{value}</strong>
      <div style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontSize: 10, color: "var(--color-text-3)", marginTop: 3 }}>{detail}</div>
    </article>
  );
}

function routeLabel(route: string): string {
  // Search/hash values can contain sensitive application state; they remain
  // available to the trusted restore path but are not echoed in this summary.
  return route.split(/[?#]/, 1)[0] || "/";
}

function formatSessionTime(value: number | null): string {
  return value ? new Date(value).toLocaleString() : "unknown";
}
