import type { CSSProperties } from "react";

// Only implemented capabilities are shown here.
const features = [
  { title: "Cross-device context recovery", description: "Capture your working state on one device and resume it on any other authenticated device.", icon: "⇄" },
  { title: "Local checkpoints", description: "Supported context is saved locally first; unsynchronized checkpoints stay on that device until it reconnects.", icon: "⬛" },
  { title: "Offline editing", description: "Continue working without connectivity. Changes queue and sync when you reconnect.", icon: "✈" },
  { title: "Background synchronization", description: "Checkpoints sync automatically without blocking your work.", icon: "↻" },
  { title: "Conflict-aware restoration", description: "Concurrent changes from different devices are detected and offered for safe resolution.", icon: "⌥" },
  { title: "Device-aware continuity", description: "Checkpoints record their source device class where the browser can identify it.", icon: "⊙" },
  { title: "Permission-aware recovery", description: "Workspace and page access is revalidated at restore time, not just at capture time.", icon: "🔒" },
  { title: "Recovery history", description: "Recent synchronized checkpoints are listed, with timestamps and device origin.", icon: "⏱" },
  { title: "Documents and databases", description: "Full rich-text documents, databases, tables, boards, timelines, and more.", icon: "📄" },
  { title: "Real-time collaboration", description: "Live editing with Yjs-powered conflict-free synchronization.", icon: "👥" },
];

export function FeatureShowcase() {
  return (
    <section aria-labelledby="features-headline" style={sectionStyle}>
      <div style={containerStyle}>
        <div style={{ textAlign: "center", marginBottom: 48 }}>
          <h2 id="features-headline" style={h2Style}>Built on a complete workspace platform.</h2>
          <p style={subStyle}>
            UNPAUSE adds cross-device recovery to a full productivity stack.
          </p>
        </div>
        <div style={grid}>
          {features.map((f) => (
            <div key={f.title} style={card}>
              <div style={iconStyle}>{f.icon}</div>
              <h3 style={titleStyle}>{f.title}</h3>
              <p style={descStyle}>{f.description}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

const sectionStyle: CSSProperties = { padding: "80px 0" };
const containerStyle: CSSProperties = { maxWidth: 1100, margin: "0 auto", padding: "0 24px" };
const h2Style: CSSProperties = { fontSize: "clamp(28px, 4vw, 40px)", fontWeight: 800, letterSpacing: -1, color: "#f4f3ff", marginBottom: 12 };
const subStyle: CSSProperties = { fontSize: 16, color: "#a5b4fc", lineHeight: 1.6 };
const grid: CSSProperties = { display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(240px, 1fr))", gap: 16 };
const card: CSSProperties = {
  background: "rgba(99,102,241,0.06)",
  border: "1px solid rgba(99,102,241,0.14)",
  borderRadius: 10,
  padding: "20px 18px",
};
const iconStyle: CSSProperties = { fontSize: 20, marginBottom: 10, opacity: 0.8 };
const titleStyle: CSSProperties = { fontSize: 14, fontWeight: 700, color: "#c4b5fd", marginBottom: 6 };
const descStyle: CSSProperties = { fontSize: 12, color: "#a5b4fc", lineHeight: 1.6, margin: 0 };
