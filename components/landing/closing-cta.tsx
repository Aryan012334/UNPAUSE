import type { CSSProperties } from "react";

export function ClosingCTA() {
  return (
    <section aria-labelledby="cta-headline" style={sectionStyle}>
      <div style={containerStyle}>
        <h2 id="cta-headline" style={h2Style}>Pick up where you left off.</h2>
        <p style={subStyle}>
          Your work remembers you. Resume it on any device.
        </p>
        <a href="/login" className="button" style={ctaButton}>
          Get started with UNPAUSE
        </a>
      </div>
    </section>
  );
}

const sectionStyle: CSSProperties = {
  padding: "100px 0",
  background: "radial-gradient(ellipse 60% 50% at 50% 100%, rgba(99,102,241,0.2) 0%, transparent 70%)",
  textAlign: "center",
};
const containerStyle: CSSProperties = { maxWidth: 700, margin: "0 auto", padding: "0 24px" };
const h2Style: CSSProperties = {
  fontSize: "clamp(32px, 5vw, 60px)",
  fontWeight: 800,
  letterSpacing: -2,
  color: "#f4f3ff",
  marginBottom: 16,
};
const subStyle: CSSProperties = {
  fontSize: 18,
  color: "#a5b4fc",
  lineHeight: 1.6,
  marginBottom: 36,
};
const ctaButton: CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  gap: 10,
  background: "#6366f1",
  color: "#fff",
  border: "none",
  borderRadius: 12,
  padding: "16px 36px",
  fontSize: 18,
  fontWeight: 700,
  textDecoration: "none",
  letterSpacing: 0.3,
  boxShadow: "0 0 48px rgba(99,102,241,0.5)",
  cursor: "pointer",
};
