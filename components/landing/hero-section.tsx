import { HeroSceneClient } from "./three-scene-client";

// Landing hero: direct product promise beside the cross-device continuity scene.
export function HeroSection() {
  return (
    <section className="landing-hero" aria-labelledby="hero-headline">
      <div className="landing-hero-grid" aria-hidden="true" />
      <div className="landing-hero-glow" aria-hidden="true" />

      <div className="landing-hero-scene" aria-hidden="true">
        <HeroSceneClient />
        <div className="landing-hero-scene-caption">
          <span><i /> Context captured</span>
          <span className="landing-hero-caption-link" aria-hidden="true">························</span>
          <span><i /> Ready to resume</span>
        </div>
      </div>

      <div className="landing-hero-content">
        <div className="landing-hero-eyebrow"><span /> WORKSPACE CONTINUITY</div>
        <h1 id="hero-headline">Never lose<br /><em>your flow.</em></h1>
        <p className="landing-hero-copy">
          UNPAUSE saves the context around your work, syncs it securely, and
          helps you pick up where you left off on any device.
        </p>
        <div className="landing-hero-actions">
          <a href="/login" className="landing-hero-primary">Resume your work <span aria-hidden="true">→</span></a>
          <a href="#how-it-works" className="landing-hero-secondary">See how it works <span aria-hidden="true">↓</span></a>
        </div>
        <div className="landing-hero-proof">
          <span><b aria-hidden="true">✓</b> Saved locally first</span>
          <span><b aria-hidden="true">✓</b> Synced when online</span>
          <span><b aria-hidden="true">✓</b> Access checked on restore</span>
        </div>
      </div>
      <a className="landing-hero-scroll" href="#how-it-works" aria-label="Scroll to how it works">SCROLL TO EXPLORE <span aria-hidden="true">↓</span></a>
    </section>
  );
}
