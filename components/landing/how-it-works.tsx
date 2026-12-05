import type { CSSProperties } from "react";

const steps = [
  {
    number: "01",
    title: "Capture",
    description:
      "UNPAUSE automatically captures your meaningful working context locally as you work — your current page, filters, selected item, open panels, scroll position, and unfinished draft.",
    color: "#6366f1",
    icon: "⬛",
  },
  {
    number: "02",
    title: "Synchronize",
    description:
      "When you're online, the checkpoint is securely sent to the server and acknowledged. Only authenticated devices belonging to your account can retrieve it.",
    color: "#8b5cf6",
    icon: "⬛",
  },
  {
    number: "03",
    title: "Resume",
    description:
      "On another device, sign in and choose Resume. UNPAUSE retrieves the last synchronized checkpoint, revalidates your permissions, and restores your workspace exactly where you left off.",
    color: "#a78bfa",
    icon: "⬛",
  },
];

export function HowItWorks() {
  return (
    <section id="how-it-works" aria-labelledby="hiw-headline" style={sectionStyle}>
      <div style={containerStyle}>
        <div style={{ textAlign: "center", marginBottom: 60 }}>
          <h2 id="hiw-headline" style={h2Style}>
            Three steps from interruption to momentum.
          </h2>
        </div>
        <div style={stepsGrid}>
          {steps.map((step) => (
            <div key={step.number} style={stepCard}>
              <div style={{ ...stepNumber, color: step.color }}>{step.number}</div>
              <h3 style={{ ...stepTitle, color: step.color }}>{step.title}</h3>
              <p style={stepBody}>{step.description}</p>
            </div>
          ))}
        </div>
        {/* Visual flow indicator */}
        <div style={flowBar} aria-hidden="true">
          {["Device state", "Local checkpoint", "Authenticated sync", "Server persistence", "Permission validation", "Resume"].map((label, i) => (
            <div key={label} style={{ display: "flex", alignItems: "center" }}>
              <div style={flowNode}>
                <span style={{ fontSize: 11, color: "#c4b5fd", textAlign: "center", display: "block" }}>{label}</span>
              </div>
              {i < 5 && <div style={flowArrow}>→</div>}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

const sectionStyle: CSSProperties = { padding: "80px 0" };
const containerStyle: CSSProperties = { maxWidth: 1100, margin: "0 auto", padding: "0 24px" };
const h2Style: CSSProperties = {
  fontSize: "clamp(28px, 4vw, 44px)",
  fontWeight: 800,
  letterSpacing: -1,
  color: "#f4f3ff",
};
const stepsGrid: CSSProperties = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
  gap: 24,
  marginBottom: 48,
};
const stepCard: CSSProperties = {
  background: "rgba(99,102,241,0.07)",
  border: "1px solid rgba(99,102,241,0.18)",
  borderRadius: 12,
  padding: "28px 24px",
};
const stepNumber: CSSProperties = { fontSize: 32, fontWeight: 800, letterSpacing: -1, marginBottom: 8 };
const stepTitle: CSSProperties = { fontSize: 20, fontWeight: 700, marginBottom: 12, letterSpacing: -0.5 };
const stepBody: CSSProperties = { fontSize: 14, color: "#a5b4fc", lineHeight: 1.7, margin: 0 };
const flowBar: CSSProperties = {
  display: "flex",
  alignItems: "center",
  flexWrap: "wrap",
  gap: 4,
  justifyContent: "center",
  overflowX: "auto",
  padding: "16px 0",
};
const flowNode: CSSProperties = {
  background: "rgba(99,102,241,0.12)",
  border: "1px solid rgba(99,102,241,0.25)",
  borderRadius: 6,
  padding: "6px 10px",
  minWidth: 80,
};
const flowArrow: CSSProperties = { color: "#6366f1", fontSize: 16, padding: "0 4px" };
