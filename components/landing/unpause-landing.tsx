import type { CSSProperties } from "react";
import { HeroSection } from "./hero-section";
import { ProblemSection } from "./problem-section";
import { HowItWorks } from "./how-it-works";
import { StorySection } from "./story-section";
import { FeatureShowcase } from "./feature-showcase";
import { ArchitectureSection } from "./architecture-section";
import { ClosingCTA } from "./closing-cta";
import { LandingFooter } from "./landing-footer";

// UNPAUSE public landing page — shown to anonymous visitors.
// All sections are static server components; the Three.js hero
// is a lazy client component that loads after first paint.
export function UnpauseLanding() {
  return (
    <div className="landing" style={rootStyle}>
      {/* Skip-to-content for keyboard users */}
      <a href="#main-content" className="skip-link" style={skipLinkStyle}>
        Skip to main content
      </a>
      <LandingNav />
      <main id="main-content">
        <HeroSection />
        <ProblemSection />
        <HowItWorks />
        <StorySection />
        <FeatureShowcase />
        <ArchitectureSection />
        <ClosingCTA />
      </main>
      <LandingFooter />
    </div>
  );
}

function LandingNav() {
  return (
    <nav
      aria-label="Main navigation"
      style={{
        position: "fixed",
        top: 0,
        left: 0,
        right: 0,
        zIndex: 100,
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        padding: "0 24px",
        height: 56,
        background: "rgba(13,13,20,0.85)",
        backdropFilter: "blur(12px)",
        borderBottom: "1px solid rgba(99,102,241,0.15)",
      }}
    >
      <a href="/" aria-label="UNPAUSE home" style={{ display: "flex", alignItems: "center", gap: 10, textDecoration: "none" }}>
        <UnpauseLogoMark size={28} />
        <span style={{ fontWeight: 700, fontSize: 15, letterSpacing: 3, color: "#f4f3ff" }}>UNPAUSE</span>
      </a>
      <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
        <a href="#how-it-works" style={navLinkStyle}>How it works</a>
        <a href="/login" className="button" style={ctaButtonStyle}>
          Resume your work →
        </a>
      </div>
    </nav>
  );
}

function UnpauseLogoMark({ size = 32 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <defs>
        <linearGradient id="lg-nav" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#6366f1" />
          <stop offset="1" stopColor="#8b5cf6" />
        </linearGradient>
      </defs>
      <rect width="32" height="32" rx="8" fill="url(#lg-nav)" />
      <rect x="9" y="8" width="4.5" height="16" rx="1.5" fill="#ffffff" />
      <rect x="18.5" y="8" width="4.5" height="16" rx="1.5" fill="#ffffff" opacity=".75" />
      <path d="M9 26.5 L16 29 L23 26.5" stroke="#ffffff" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" fill="none" opacity=".5" />
    </svg>
  );
}

const rootStyle: CSSProperties = {
  background: "#0d0d14",
  color: "#f4f3ff",
  minHeight: "100vh",
  fontFamily: "var(--font-ui, system-ui, sans-serif)",
  overflowX: "hidden",
};

const skipLinkStyle: CSSProperties = {
  position: "absolute",
  top: -60,
  left: 16,
  background: "#6366f1",
  color: "#fff",
  padding: "8px 16px",
  borderRadius: 4,
  textDecoration: "none",
  fontSize: 14,
  zIndex: 9999,
  transition: "top 0.2s",
};

const navLinkStyle: CSSProperties = {
  color: "#a5b4fc",
  textDecoration: "none",
  fontSize: 14,
  fontWeight: 500,
};

const ctaButtonStyle: CSSProperties = {
  background: "#6366f1",
  color: "#fff",
  border: "none",
  borderRadius: 8,
  padding: "8px 18px",
  fontSize: 14,
  fontWeight: 600,
  textDecoration: "none",
  display: "inline-flex",
  alignItems: "center",
  gap: 6,
  cursor: "pointer",
  letterSpacing: 0.3,
};
