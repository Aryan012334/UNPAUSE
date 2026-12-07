import styles from "./premium-landing.module.css";

const features = [
  { title: "Context that comes back", description: "Return to the workspace, page, editor position and location around your unfinished work.", icon: "↩", label: "RESUME" },
  { title: "Saved on this device first", description: "Local checkpoints remain available when the network drops and wait here for a safe retry.", icon: "⌂", label: "LOCAL FIRST" },
  { title: "A draft with a boundary", description: "A compact editor snapshot travels in the checkpoint. Oversized content is omitted intact.", icon: "▤", label: "BOUNDED SNAPSHOT" },
  { title: "Changes stay recoverable", description: "Concurrent device updates create reviewable branches so one checkpoint cannot silently replace another.", icon: "⑂", label: "CONFLICT AWARE" },
  { title: "Access checked again", description: "Protected workspace and page access is verified when the checkpoint is restored.", icon: "◈", label: "PERMISSION CHECK" },
  { title: "Your workspace, intact", description: "Documents, databases, tasks and collaboration remain part of the full workspace experience.", icon: "▦", label: "FULL WORKSPACE" },
];

export function FeatureShowcase() {
  return (
    <section aria-labelledby="features-headline" className={styles.features}>
      <div className={styles.featuresInner}>
        <div className={styles.featuresIntro}>
          <span className={styles.sectionKicker}>CONTINUITY BUILT INTO YOUR WORKSPACE</span>
          <h2 id="features-headline">A way back into the whole picture.</h2>
          <p>UNPAUSE keeps the tools you work in and makes the context around them easier to recover.</p>
        </div>
        <div className={styles.featureGrid}>
          {features.map((feature) => (
            <article key={feature.title} className={styles.featureCard}>
              <div className={styles.featureHead}><span className={styles.featureIcon} aria-hidden="true">{feature.icon}</span><span className={styles.featureLabel}>{feature.label}</span></div>
              <h3>{feature.title}</h3>
              <p>{feature.description}</p>
              <span className={styles.featureEdge} aria-hidden="true" />
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
