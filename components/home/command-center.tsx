"use client";

import { useCallback, useEffect, useMemo, useState, type CSSProperties } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  CheckCircle,
  ClockCounterClockwise,
  CloudArrowUp,
  Desktop,
  DeviceMobile,
  Pulse,
  ShieldCheck,
  WarningCircle,
} from "@phosphor-icons/react";
import type { Bootstrap, Page } from "@/lib/types";
import type { CheckpointSummary } from "@/lib/recovery/types";
import { openRecoveryAvailability } from "@/components/recovery/availability-live";
import { useT } from "@/components/i18n";
import { relativeTime } from "./format";

type Props = {
  boot: Bootstrap;
  pages: Page[];
  clock: number | null;
  openPage: (id: string) => void;
  onResume: () => void;
  onRecoveryLab?: () => void;
};

type DeviceSession = {
  id: string;
  current: boolean;
  app: string;
  browser: string;
  system: string;
  lastSeen: number | null;
  expires: number;
};

const ink = "#f4f7ff";
const muted = "rgba(221,231,255,.66)";
const card: CSSProperties = {
  background: "rgba(255,255,255,.055)",
  border: "1px solid rgba(255,255,255,.10)",
  borderRadius: 16,
};

function deviceName(session: DeviceSession) {
  return [session.browser, session.system].filter(Boolean).join(" · ") || session.app || "Signed-in device";
}

export function CommandCenter({ boot, pages, clock, openPage, onResume, onRecoveryLab }: Props) {
  const t = useT();
  const [checkpoints, setCheckpoints] = useState<CheckpointSummary[]>([]);
  const [devices, setDevices] = useState<DeviceSession[]>([]);
  const [checkpointLoading, setCheckpointLoading] = useState(true);
  const [deviceLoading, setDeviceLoading] = useState(true);
  const [checkpointError, setCheckpointError] = useState(false);
  const [deviceError, setDeviceError] = useState(false);

  const refreshCheckpoints = useCallback(async () => {
    try {
      const response = await fetch("/api/recovery/checkpoints?limit=20", { cache: "no-store", headers: { Accept: "application/json" } });
      if (!response.ok) throw new Error("checkpoint request failed");
      const body = await response.json() as { checkpoints?: CheckpointSummary[] };
      setCheckpoints(Array.isArray(body.checkpoints) ? body.checkpoints : []);
      setCheckpointError(false);
    } catch {
      setCheckpointError(true);
    } finally {
      setCheckpointLoading(false);
    }
  }, []);

  const refreshDevices = useCallback(async () => {
    try {
      const response = await fetch("/api/sessions", { cache: "no-store", headers: { Accept: "application/json" } });
      if (!response.ok) throw new Error("device request failed");
      const body = await response.json() as { sessions?: DeviceSession[] };
      setDevices(Array.isArray(body.sessions) ? body.sessions.filter((session) => session.expires > Date.now()) : []);
      setDeviceError(false);
    } catch {
      setDeviceError(true);
    } finally {
      setDeviceLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshCheckpoints();
    void refreshDevices();
    const close = openRecoveryAvailability((event) => {
      if (event === "changed" || event === "ready") void refreshCheckpoints();
    });
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void refreshCheckpoints();
        void refreshDevices();
      }
    }, 30_000);
    return () => { close(); window.clearInterval(timer); };
  }, [refreshCheckpoints, refreshDevices]);

  const latest = checkpoints[0];
  const activeDeviceCount = devices.length;
  const recent = useMemo(() => {
    const pageById = new Map(pages.map((page) => [page.id, page]));
    return (boot.recentVisits || [])
      .filter((visit) => pageById.has(visit.pageId))
      .sort((a, b) => b.seenAt - a.seenAt)
      .slice(0, 3)
      .map((visit) => ({ page: pageById.get(visit.pageId)!, seenAt: visit.seenAt }));
  }, [boot.recentVisits, pages]);

  const status = checkpointError
    ? { label: t("Verbindung prüfen", "Connection needs attention"), tone: "#ffbb70", icon: WarningCircle }
    : checkpointLoading
      ? { label: t("Wiederherstellung wird geladen", "Checking recovery"), tone: "#9bb9ff", icon: Pulse }
      : latest?.status === "conflict"
        ? { label: t("Versionen vergleichen", "Review a version conflict"), tone: "#ffbb70", icon: WarningCircle }
        : latest?.status === "sync_failed"
          ? { label: t("Lokale Änderung wartet auf Sync", "Local change waiting to sync"), tone: "#ffbb70", icon: CloudArrowUp }
          : latest
            ? { label: t("Wiederherstellung bereit", "Recovery is ready"), tone: "#71e5c1", icon: CheckCircle }
            : { label: t("Noch kein Checkpoint", "No checkpoint yet"), tone: "#c4cce0", icon: ShieldCheck };
  const StatusIcon = status.icon;
  const latestPage = latest?.pageId ? pages.find((page) => page.id === latest.pageId) : undefined;
  const latestRoute = latestPage?.title || latest?.route || t("Dein Arbeitsbereich", "Your workspace");
  const date = clock === null ? Date.now() : clock;

  return (
    <section aria-labelledby="command-center-title" style={{
      position: "relative", overflow: "hidden", margin: "0 0 24px", padding: "clamp(20px, 3.4vw, 34px)",
      borderRadius: 24, color: ink, background: "radial-gradient(ellipse at 78% 10%, rgba(76,119,255,.33), transparent 36%), radial-gradient(ellipse at 3% 100%, rgba(52,213,181,.16), transparent 34%), linear-gradient(128deg,#10192d 0%,#121d35 48%,#12192a 100%)",
      boxShadow: "0 22px 70px rgba(15,27,52,.18)",
    }}>
      <div aria-hidden style={{ position: "absolute", inset: 0, opacity: .18, backgroundImage: "linear-gradient(rgba(255,255,255,.10) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,.10) 1px,transparent 1px)", backgroundSize: "54px 54px", maskImage: "linear-gradient(110deg,transparent 6%,black 95%)", pointerEvents: "none" }} />
      <div style={{ position: "relative", display: "grid", gridTemplateColumns: "minmax(0,1.35fr) minmax(260px,.8fr)", gap: 28, alignItems: "stretch" }} className="unpause-command-center-grid">
        <div style={{ minWidth: 0 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 9, color: "#aebfff", fontSize: 11, fontWeight: 750, letterSpacing: ".15em", textTransform: "uppercase" }}>
            <span style={{ width: 7, height: 7, borderRadius: 99, background: status.tone, boxShadow: `0 0 15px ${status.tone}` }} />
            {t("UNPAUSE · Command Center", "UNPAUSE · Command Center")}
          </div>
          <h1 id="command-center-title" style={{ margin: "13px 0 7px", color: ink, fontSize: "clamp(29px, 4.4vw, 48px)", fontWeight: 710, lineHeight: 1.04, letterSpacing: "-.045em" }}>
            {t("Dein Arbeitsfluss, verbunden.", "Your work, connected.")}
          </h1>
          <p style={{ maxWidth: 560, margin: 0, color: muted, fontSize: 14, lineHeight: 1.65 }}>
            {t("Jeder Checkpoint hält fest, wo du warst. Nimm deinen Faden auf, egal welches Gerät du öffnest.", "Each checkpoint keeps your place. Pick up where you left off, on whichever device you open.")}
          </p>

          <div style={{ display: "flex", flexWrap: "wrap", gap: 10, marginTop: 22 }}>
            <button type="button" onClick={onResume} style={{ display: "inline-flex", alignItems: "center", gap: 10, padding: "12px 16px", border: 0, borderRadius: 11, color: "#10192d", background: "linear-gradient(120deg,#c5d0ff,#a7f2dd)", font: "inherit", fontWeight: 730, cursor: "pointer", boxShadow: "0 8px 24px rgba(111,188,230,.18)" }}>
              {t("Schnell fortsetzen", "Quick Resume")} <ArrowRight size={17} weight="bold" />
            </button>
            {onRecoveryLab && <button type="button" onClick={onRecoveryLab} style={{ display: "inline-flex", alignItems: "center", gap: 8, padding: "11px 14px", border: "1px solid rgba(255,255,255,.18)", borderRadius: 11, color: ink, background: "rgba(255,255,255,.055)", font: "inherit", fontWeight: 620, cursor: "pointer" }}>
              <Pulse size={17} /> {t("Recovery Lab öffnen", "Open Recovery Lab")}
            </button>}
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 10, marginTop: 24, color: status.tone, fontSize: 12, fontWeight: 650 }}>
            <StatusIcon size={17} weight="duotone" />
            <span>{status.label}</span>
            <span style={{ width: 1, height: 15, background: "rgba(255,255,255,.2)" }} />
            {deviceLoading ? t("Geräte werden geprüft…", "Checking devices…") : deviceError ? t("Gerätestatus nicht verfügbar", "Device status unavailable") : `${activeDeviceCount} ${activeDeviceCount === 1 ? t("angemeldetes Gerät", "signed-in device") : t("angemeldete Geräte", "signed-in devices")}`}
          </div>
        </div>

        <div style={{ display: "grid", gridTemplateRows: "auto 1fr", gap: 11 }}>
          <div style={{ ...card, padding: 16 }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
              <span style={{ color: muted, fontSize: 11, fontWeight: 700, letterSpacing: ".1em", textTransform: "uppercase" }}>{t("Letzter Checkpoint", "Latest checkpoint")}</span>
              <ClockCounterClockwise size={18} color="#aebfff" />
            </div>
            <div style={{ marginTop: 13, color: ink, fontWeight: 680, fontSize: 18, lineHeight: 1.3, overflowWrap: "anywhere" }}>
              {checkpointLoading ? t("Checkpoint wird geladen…", "Loading checkpoint…") : latestRoute}
            </div>
            <div style={{ marginTop: 7, color: muted, fontSize: 12 }}>
              {latest ? `${latest.deviceLabel || latest.deviceClass || t("Dieses Gerät", "This device")} · ${relativeTime(latest.capturedAt, date, "en")}` : t("Dein nächster Checkpoint erscheint hier.", "Your next checkpoint will appear here.")}
            </div>
            {latest && <div style={{ marginTop: 14, height: 1, background: "rgba(255,255,255,.10)" }} />}
            {latest && <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 12, color: "#9fead4", fontSize: 12 }}><CloudArrowUp size={16} />{latest.status === "conflict" ? t("Konflikt – beide Versionen bleiben erhalten", "Conflict · both versions are kept") : latest.status === "sync_failed" ? t("Lokal gesichert · wartet auf Verbindung", "Saved locally · waiting for connection") : `${t("Synchronisiert", "Synced")} ${latest.synchronizedAt ? relativeTime(latest.synchronizedAt, date, "en") : ""}`}</div>}
          </div>

          <div style={{ ...card, padding: 15 }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
              <span style={{ color: muted, fontSize: 11, fontWeight: 700, letterSpacing: ".1em", textTransform: "uppercase" }}>{t("Deine Geräte", "Your devices")}</span>
              <div style={{ display: "flex", alignItems: "center", gap: 5, color: "#9fead4", fontSize: 11 }}><Pulse size={14} />{t("Live", "Live")}</div>
            </div>
            {deviceLoading ? <p style={{ margin: 0, color: muted, fontSize: 12 }}>{t("Sichere Sitzungen werden geladen…", "Loading authorized sessions…")}</p> : deviceError ? <p style={{ margin: 0, color: muted, fontSize: 12 }}>{t("Sitzungsstatus konnte nicht geladen werden.", "Could not load session status.")}</p> : devices.length === 0 ? <p style={{ margin: 0, color: muted, fontSize: 12 }}>{t("Keine aktiven Sitzungen gefunden.", "No active sessions found.")}</p> : devices.slice(0, 2).map((session) => {
              const Icon = /mobile|phone|android|iphone/i.test(`${session.system} ${session.browser} ${session.app}`) ? DeviceMobile : Desktop;
              return <div key={session.id} style={{ display: "flex", alignItems: "center", gap: 9, padding: "7px 0", color: ink, fontSize: 12 }}>
                <Icon size={17} color={session.current ? "#a7f2dd" : "#aebfff"} />
                <span style={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{deviceName(session)}</span>
                <span style={{ color: session.current ? "#9fead4" : muted, fontSize: 10 }}>{session.current ? t("Dieses Gerät", "This device") : t("Angemeldet", "Signed in")}</span>
              </div>;
            })}
          </div>
        </div>
      </div>

      <div style={{ position: "relative", display: "grid", gridTemplateColumns: "minmax(0,1.25fr) minmax(0,1fr)", gap: 12, marginTop: 16 }} className="unpause-command-center-bottom">
        <div style={{ ...card, padding: "14px 16px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, color: ink, fontSize: 12, fontWeight: 700, letterSpacing: ".07em", textTransform: "uppercase" }}><Pulse size={16} color="#a7f2dd" />{t("Recovery Timeline", "Recovery timeline")}</div>
          {checkpoints.length ? <div style={{ display: "flex", gap: 0, marginTop: 14, overflowX: "auto" }}>
            {checkpoints.slice(0, 4).map((checkpoint, index) => <div key={checkpoint.checkpointId} style={{ position: "relative", flex: "1 0 105px", minWidth: 0, paddingRight: 12 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 7 }}>
                <span style={{ position: "relative", zIndex: 1, display: "grid", width: 20, height: 20, placeItems: "center", borderRadius: 99, color: checkpoint.status === "conflict" ? "#ffc47c" : "#a7f2dd", background: "#14233d", border: "1px solid rgba(255,255,255,.24)" }}>{checkpoint.status === "conflict" ? <WarningCircle size={12} /> : <CheckCircle size={12} />}</span>
                {index < Math.min(checkpoints.length, 4) - 1 && <span aria-hidden style={{ position: "absolute", top: 10, left: 21, right: 0, height: 1, background: "rgba(255,255,255,.18)" }} />}
              </div>
              <strong style={{ display: "block", marginTop: 7, color: ink, fontSize: 11, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{checkpoint.pageId ? pages.find((page) => page.id === checkpoint.pageId)?.title || t("Saved page", "Saved page") : checkpoint.route}</strong>
              <span style={{ color: muted, fontSize: 10 }}>{relativeTime(checkpoint.capturedAt, date, "en")} · {checkpoint.status}</span>
            </div>)}
          </div> : <p style={{ margin: "10px 0 0", color: muted, fontSize: 12 }}>{checkpointLoading ? t("Recent recovery points will appear here.", "Recent recovery points will appear here.") : t("Capture a session to start your timeline.", "Capture a session to start your timeline.")}</p>}
        </div>

        <div style={{ ...card, padding: "14px 16px" }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, color: ink, fontSize: 12, fontWeight: 700, letterSpacing: ".07em", textTransform: "uppercase" }}>
            <span>{t("Zuletzt geöffnet", "Recently opened")}</span><ArrowUpRight size={15} color="#aebfff" />
          </div>
          {recent.length ? <div style={{ display: "grid", gap: 3, marginTop: 7 }}>
            {recent.map(({ page, seenAt }) => <button key={page.id} type="button" onClick={() => openPage(page.id)} style={{ display: "flex", width: "100%", alignItems: "center", gap: 8, padding: "6px 0", border: 0, color: ink, background: "transparent", font: "inherit", textAlign: "left", cursor: "pointer" }}>
              <span style={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontSize: 12 }}>{page.title}</span>
              <span style={{ flex: "none", color: muted, fontSize: 10 }}>{relativeTime(new Date(seenAt).toISOString(), date, "en")}</span><ArrowRight size={13} color="#9aa8c6" />
            </button>)}
          </div> : <p style={{ margin: "10px 0 0", color: muted, fontSize: 12 }}>{t("Pages you open will be ready to continue here.", "Pages you open will be ready to continue here.")}</p>}
        </div>
      </div>
      <style jsx>{`
        @media (max-width: 760px) {
          .unpause-command-center-grid { grid-template-columns: 1fr !important; }
          .unpause-command-center-bottom { grid-template-columns: 1fr !important; }
        }
      `}</style>
    </section>
  );
}
