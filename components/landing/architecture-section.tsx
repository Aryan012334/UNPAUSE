import type { CSSProperties } from "react";

export function ArchitectureSection() {
  return (
    <section aria-labelledby="arch-headline" style={sectionStyle}>
      <div style={containerStyle}>
        <div style={{ textAlign: "center", marginBottom: 48 }}>
          <h2 id="arch-headline" style={h2Style}>How the recovery works, under the hood.</h2>
          <p style={subStyle}>Deterministic engineering. No black boxes.</p>
        </div>

        {/* Architecture flow diagram */}
        <div style={flowContainer} aria-label="Architecture flow: Device state to Local checkpoint to Authenticated sync to Server persistence to Permission validation to Resume on another device">
          {[
            { label: "Device state", note: "Active workspace context" },
            { label: "Local checkpoint", note: "Stored in IndexedDB" },
            { label: "Authenticated sync", note: "Verified session only" },
            { label: "Server persistence", note: "SQLite / PostgreSQL" },
            { label: "Permission validation", note: "Revalidated on restore" },
            { label: "Resume", note: "On any signed-in device" },
          ].map((node, i, arr) => (
            <div key={node.label} style={{ display: "flex", alignItems: "center" }}>
              <div style={archNode}>
                <div style={nodeLabel}>{node.label}</div>
                <div style={nodeNote}>{node.note}</div>
              </div>
              {i < arr.length - 1 && (
                <div style={connectorStyle}>
                  <div style={connectorLine} />
                  <div style={connectorArrow}>→</div>
                </div>
              )}
            </div>
          ))}
        </div>

        <div style={trustNote}>
          <strong style={{ color: "#a78bfa" }}>Privacy:</strong>{" "}
          Checkpoints are private to your account. Access tokens and secrets are never persisted.
          Workspace and page permissions are revalidated at restoration time.
        </div>
      </div>
    </section>
  );
}

const sectionStyle: CSSProperties = { padding: "80px 0", background: "rgba(99,102,241,0.04)" };
const containerStyle: CSSProperties = { maxWidth: 1100, margin: "0 auto", padding: "0 24px" };
const h2Style: CSSProperties = { fontSize: "clamp(28px, 4vw, 40px)", fontWeight: 800, letterSpacing: -1, color: "#f4f3ff", marginBottom: 12 };
const subStyle: CSSProperties = { fontSize: 16, color: "#a5b4fc" };
const flowContainer: CSSProperties = {
  display: "flex",
  flexWrap: "wrap",
  alignItems: "center",
  justifyContent: "center",
  gap: 8,
  marginBottom: 40,
};
const archNode: CSSProperties = {
  background: "rgba(13,13,20,0.9)",
  border: "1px solid rgba(99,102,241,0.3)",
  borderRadius: 10,
  padding: "12px 16px",
  textAlign: "center",
  minWidth: 110,
};
const nodeLabel: CSSProperties = { fontSize: 13, fontWeight: 700, color: "#c4b5fd", marginBottom: 4 };
const nodeNote: CSSProperties = { fontSize: 10, color: "rgba(165,180,252,0.5)", lineHeight: 1.3 };
const connectorStyle: CSSProperties = { display: "flex", flexDirection: "column", alignItems: "center", padding: "0 4px" };
const connectorLine: CSSProperties = { width: 20, height: 1, background: "rgba(99,102,241,0.4)" };
const connectorArrow: CSSProperties = { color: "#6366f1", fontSize: 14 };
const trustNote: CSSProperties = {
  fontSize: 13,
  color: "#a5b4fc",
  background: "rgba(99,102,241,0.08)",
  border: "1px solid rgba(99,102,241,0.2)",
  borderRadius: 10,
  padding: "14px 20px",
  lineHeight: 1.6,
  textAlign: "center",
};
