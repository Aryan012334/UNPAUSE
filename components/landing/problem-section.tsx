import type { CSSProperties } from "react";

export function ProblemSection() {
  const contextItems = [
    "Active workspace",
    "Current page",
    "Database view",
    "Selected record or task",
    "Active filters and sorting",
    "Open tabs and side panels",
    "Scroll position",
    "Selected editor block / cursor",
    "Unfinished draft",
    "Current workflow stage",
  ];

  return (
    <section
      aria-labelledby="problem-headline"
      style={{ ...sectionStyle, background: "rgba(99,102,241,0.04)" }}
    >
      <div style={containerStyle}>
        <div style={textSideStyle}>
          <h2 id="problem-headline" style={h2Style}>
            A saved document isn't a saved workflow.
          </h2>
          <p style={bodyStyle}>
            Your work lives in context — the page you had open, the filter you
            applied, the task you were reviewing, the draft you were writing.
            Content persistence does not capture that surrounding operational
            state. When you switch devices or resume after an interruption, you
            start over.
          </p>
          <p style={bodyStyle}>
            UNPAUSE captures, synchronizes, and restores the full operational
            context, not just a URL.
          </p>
        </div>
        <div style={gridSideStyle}>
          <div style={contextGridStyle}>
            {contextItems.map((item) => (
              <div key={item} style={contextItemStyle}>
                <span style={checkStyle}>✓</span>
                <span style={{ fontSize: 13, color: "#c4b5fd" }}>{item}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

const sectionStyle: CSSProperties = { padding: "80px 0" };
const containerStyle: CSSProperties = {
  maxWidth: 1100,
  margin: "0 auto",
  padding: "0 24px",
  display: "grid",
  gridTemplateColumns: "1fr 1fr",
  gap: 60,
  alignItems: "center",
};
const textSideStyle: CSSProperties = {};
const h2Style: CSSProperties = {
  fontSize: "clamp(28px, 4vw, 44px)",
  fontWeight: 800,
  lineHeight: 1.15,
  letterSpacing: -1,
  color: "#f4f3ff",
  marginBottom: 20,
};
const bodyStyle: CSSProperties = {
  fontSize: 16,
  color: "#a5b4fc",
  lineHeight: 1.7,
  marginBottom: 16,
};
const gridSideStyle: CSSProperties = {};
const contextGridStyle: CSSProperties = {
  display: "flex",
  flexDirection: "column",
  gap: 8,
  background: "rgba(99,102,241,0.08)",
  border: "1px solid rgba(99,102,241,0.2)",
  borderRadius: 12,
  padding: 24,
};
const contextItemStyle: CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: 10,
};
const checkStyle: CSSProperties = {
  color: "#6366f1",
  fontSize: 14,
  fontWeight: 700,
  flexShrink: 0,
};
