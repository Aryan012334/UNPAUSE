import type { CSSProperties } from "react";

// Visual step-by-step narrative: laptop → interruption → phone resume.
export function StorySection() {
  return (
    <section aria-labelledby="story-headline" style={sectionStyle}>
      <div style={containerStyle}>
        <div style={{ textAlign: "center", marginBottom: 48 }}>
          <h2 id="story-headline" style={h2Style}>
            Continue on any device.
          </h2>
          <p style={subStyle}>
            When your laptop loses connectivity, your last synchronized checkpoint
            remains available to your other devices.
          </p>
        </div>

        <div style={storyGrid}>
          {/* Device A */}
          <div style={deviceCard}>
            <div style={deviceLabel}>Laptop A — Context captured</div>
            <div style={contextList}>
              {[
                ["Workspace", "Engineering"],
                ["Page", "Sprint Planning"],
                ["Task", "API Authentication"],
                ["Filter", "In Progress"],
                ["Details panel", "Open"],
                ["Scroll", "65%"],
                ["Draft", "Unfinished"],
              ].map(([key, val]) => (
                <div key={key} style={contextRow}>
                  <span style={keyStyle}>{key}</span>
                  <span style={valStyle}>{val}</span>
                </div>
              ))}
            </div>
            <div style={syncBadge}>✓ Checkpoint synced</div>
          </div>

          {/* Arrow */}
          <div style={arrowSection} aria-hidden="true">
            <div style={interruptionNote}>Network lost —<br />offline edits stay local</div>
            <div style={arrowLine} />
            <div style={arrowTip}>→</div>
          </div>

          {/* Device B */}
          <div style={{ ...deviceCard, borderColor: "rgba(99,102,241,0.4)" }}>
            <div style={{ ...deviceLabel, color: "#a78bfa" }}>Phone B — Resume</div>
            <div style={contextList}>
              {[
                ["Workspace", "Engineering"],
                ["Page", "Sprint Planning"],
                ["Task", "API Authentication"],
                ["Filter", "In Progress"],
                ["Details panel", "Restored"],
                ["Scroll", "65%"],
                ["Draft", "Restored from server"],
              ].map(([key, val]) => (
                <div key={key} style={contextRow}>
                  <span style={keyStyle}>{key}</span>
                  <span style={{ ...valStyle, color: "#a78bfa" }}>{val}</span>
                </div>
              ))}
            </div>
            <div style={{ ...syncBadge, background: "rgba(99,102,241,0.2)", borderColor: "rgba(99,102,241,0.4)", color: "#a78bfa" }}>
              ↻ Restored from last sync
            </div>
          </div>
        </div>

        <p style={noteStyle}>
          <strong>Note:</strong> Changes made on Laptop A after losing network are local only and not visible on Phone B
          until Laptop A reconnects and synchronizes.
        </p>
      </div>
    </section>
  );
}

const sectionStyle: CSSProperties = { padding: "80px 0", background: "rgba(139,92,246,0.04)" };
const containerStyle: CSSProperties = { maxWidth: 1100, margin: "0 auto", padding: "0 24px" };
const h2Style: CSSProperties = { fontSize: "clamp(28px, 4vw, 44px)", fontWeight: 800, letterSpacing: -1, color: "#f4f3ff", marginBottom: 12 };
const subStyle: CSSProperties = { fontSize: 16, color: "#a5b4fc", lineHeight: 1.6, maxWidth: 600, margin: "0 auto" };
const storyGrid: CSSProperties = {
  display: "grid",
  gridTemplateColumns: "1fr auto 1fr",
  gap: 24,
  alignItems: "center",
  marginBottom: 24,
};
const deviceCard: CSSProperties = {
  background: "rgba(13,13,20,0.8)",
  border: "1px solid rgba(99,102,241,0.2)",
  borderRadius: 12,
  padding: 20,
};
const deviceLabel: CSSProperties = { fontSize: 12, fontWeight: 700, letterSpacing: 1, color: "#6366f1", marginBottom: 16, textTransform: "uppercase" };
const contextList: CSSProperties = { display: "flex", flexDirection: "column", gap: 8, marginBottom: 16 };
const contextRow: CSSProperties = { display: "flex", justifyContent: "space-between", gap: 8 };
const keyStyle: CSSProperties = { fontSize: 12, color: "rgba(165,180,252,0.5)" };
const valStyle: CSSProperties = { fontSize: 12, color: "#c4b5fd", fontWeight: 500 };
const syncBadge: CSSProperties = {
  display: "inline-block",
  background: "rgba(34,197,94,0.1)",
  border: "1px solid rgba(34,197,94,0.3)",
  borderRadius: 6,
  padding: "4px 10px",
  fontSize: 11,
  color: "#22c55e",
  fontWeight: 600,
};
const arrowSection: CSSProperties = { display: "flex", flexDirection: "column", alignItems: "center", gap: 8 };
const interruptionNote: CSSProperties = { fontSize: 10, color: "#f59e0b", textAlign: "center", lineHeight: 1.4 };
const arrowLine: CSSProperties = { width: 1, height: 40, background: "linear-gradient(to bottom, rgba(99,102,241,0.3), rgba(99,102,241,0.6))" };
const arrowTip: CSSProperties = { fontSize: 20, color: "#6366f1" };
const noteStyle: CSSProperties = {
  fontSize: 12,
  color: "rgba(165,180,252,0.6)",
  background: "rgba(245,158,11,0.08)",
  border: "1px solid rgba(245,158,11,0.2)",
  borderRadius: 8,
  padding: "10px 16px",
  lineHeight: 1.6,
};
