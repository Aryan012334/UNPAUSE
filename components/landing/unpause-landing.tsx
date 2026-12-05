import type { CSSProperties } from "react";
import { HeroSection } from "./hero-section";
import { ProblemSection } from "./problem-section";
import { HowItWorks } from "./how-it-works";
import { StorySection } from "./story-section";
import { FeatureShowcase } from "./feature-showcase";
import { ArchitectureSection } from "./architecture-section";
import { ClosingCTA } from "./closing-cta";
import { LandingFooter } from "./landing-footer";
import styles from "./premium-landing.module.css";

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
    <nav aria-label="Main navigation" className={styles.siteNav}>
      <div className={styles.navInner}>
        <a href="/" aria-label="UNPAUSE home" className={styles.brand}>
          <span className={styles.brandMark}><UnpauseLogoMark size={28} /></span>
          <span className={styles.brandName}>UNPAUSE</span>
        </a>
        <div className={styles.navLinks}>
          <a href="#how-it-works" className={styles.navLink}>How continuity works</a>
          <a href="/login" className={styles.navAction}>Open workspace <span aria-hidden="true">↗</span></a>
        </div>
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
