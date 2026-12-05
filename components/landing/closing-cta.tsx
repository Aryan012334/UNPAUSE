import styles from "./premium-landing.module.css";

export function ClosingCTA() {
  return (
    <section aria-labelledby="cta-headline" className={styles.cta}>
      <div className={styles.ctaInner}>
        <div className={styles.ctaSignal}><i /> READY WHEN YOU ARE</div>
        <h2 id="cta-headline">The next moment starts here.</h2>
        <p>Open your workspace. Capture where you are. When the day moves you elsewhere, your context comes along.</p>
        <a href="/login" className={styles.ctaLink}>Continue to UNPAUSE <span aria-hidden="true">↗</span></a>
        <div className={styles.ctaMeta}><span><i /> Local-first capture</span><span><i /> Authenticated sync</span><span><i /> Permission-aware resume</span></div>
      </div>
    </section>
  );
}
