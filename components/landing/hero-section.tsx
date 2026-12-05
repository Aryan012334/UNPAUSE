import type { CSSProperties } from "react";
import { HeroSceneClient } from "./three-scene-client";

// Hero section — the first thing a visitor sees.
// The Three.js continuity bridge scene loads lazily in the background;
// the headline and CTA render immediately.
export function HeroSection() {
  return (
    <section
      aria-labelledby="hero-headline"
      style={sectionStyle}
    >
      {/* Background gradient and grid */}
      <div style={bgStyle} aria-hidden="true" />

      {/* Three.js hero — lazy loaded, non-blocking */}
      <div style={canvasWrapStyle} aria-hidden="true">
        <HeroSceneClient />
      </div>

      {/* Content */}
      <div style={contentStyle}>
        <div style={eyebrowStyle}>WD-01 StateSync Web</div>
        <h1 id="hero-headline" style={headlineStyle}>
          Your work deserves<br />a way back.
        </h1>
        <p style={subStyle}>
          UNPAUSE remembers where you left off, preserves your working context
          and helps you continue across devices without starting over.
        </p>
        <div style={actionsStyle}>
          <a href="/login" className="button" style={primaryCta}>
            Resume your work
          </a>
          <a href="#how-it-works" style={secondaryCta}>
            See how it works ↓
          </a>
        </div>
        <p style={trustStyle}>
          Permission-aware restoration · Local-first · Works offline
        </p>
      </div>
    </section>
  );
}

const sectionStyle: CSSProperties = {
  position: "relative",
  minHeight: "100vh",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  paddingTop: 80,
  overflow: "hidden",
};

const bgStyle: CSSProperties = {
  position: "absolute",
  inset: 0,
  background: "radial-gradient(ellipse 80% 60% at 50% 0%, rgba(99,102,241,0.18) 0%, transparent 70%), radial-gradient(ellipse 60% 40% at 80% 60%, rgba(139,92,246,0.1) 0%, transparent 60%)",
  pointerEvents: "none",
};

const canvasWrapStyle: CSSProperties = {
  position: "absolute",
  inset: 0,
  pointerEvents: "none",
};

const contentStyle: CSSProperties = {
  position: "relative",
  zIndex: 10,
  textAlign: "center",
  maxWidth: 700,
  padding: "0 24px",
};

const eyebrowStyle: CSSProperties = {
  display: "inline-block",
  background: "rgba(99,102,241,0.15)",
  border: "1px solid rgba(99,102,241,0.3)",
  borderRadius: 100,
  padding: "4px 14px",
  fontSize: 11,
  fontWeight: 600,
  letterSpacing: 2,
  color: "#a5b4fc",
  marginBottom: 24,
  textTransform: "uppercase",
};

const headlineStyle: CSSProperties = {
  fontSize: "clamp(36px, 6vw, 76px)",
  fontWeight: 800,
  lineHeight: 1.08,
  letterSpacing: -2,
  color: "#f4f3ff",
  margin: "0 0 24px",
};

const subStyle: CSSProperties = {
  fontSize: "clamp(16px, 2vw, 20px)",
  color: "#a5b4fc",
  lineHeight: 1.6,
  maxWidth: 560,
  margin: "0 auto 36px",
};

const actionsStyle: CSSProperties = {
  display: "flex",
  gap: 16,
  justifyContent: "center",
  flexWrap: "wrap",
  marginBottom: 24,
};

const primaryCta: CSSProperties = {
  background: "#6366f1",
  color: "#fff",
  border: "none",
  borderRadius: 10,
  padding: "14px 28px",
  fontSize: 16,
  fontWeight: 700,
  textDecoration: "none",
  display: "inline-flex",
  alignItems: "center",
  gap: 8,
  letterSpacing: 0.3,
  boxShadow: "0 0 32px rgba(99,102,241,0.4)",
};

const secondaryCta: CSSProperties = {
  color: "#a5b4fc",
  textDecoration: "none",
  fontSize: 16,
  fontWeight: 500,
  display: "inline-flex",
  alignItems: "center",
  padding: "14px 0",
};

const trustStyle: CSSProperties = {
  fontSize: 12,
  color: "rgba(165,180,252,0.6)",
  letterSpacing: 0.5,
  margin: 0,
};
