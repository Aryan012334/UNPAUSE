import styles from "./premium-landing.module.css";

const steps = [
  {
    number: "01",
    title: "Capture",
    description: "UNPAUSE captures your workspace, active page, editor position, scroll and a bounded editor snapshot. The checkpoint is saved on this device first.",
    status: "LOCAL FIRST",
    icon: "⌖",
  },
  {
    number: "02",
    title: "Synchronize",
    description: "When a connection is available, your signed-in session sends the checkpoint to your account. Competing changes remain as separate branches for review.",
    status: "WHEN ONLINE",
    icon: "↗",
  },
  {
    number: "03",
    title: "Resume",
    description: "Preview the checkpoint on another device, then resume. UNPAUSE checks access again and returns the saved editor content and location where supported.",
    status: "ACCESS REVALIDATED",
    icon: "↩",
  },
];

export function HowItWorks() {
  return (
    <section id="how-it-works" aria-labelledby="hiw-headline" className={styles.process}>
      <div className={styles.processInner}>
        <div className={styles.processIntro}>
          <span className={styles.sectionKicker}>A CONTINUOUS WORKFLOW</span>
          <h2 id="hiw-headline">The work moves with you.</h2>
          <p>Each checkpoint carries the useful details of the moment you paused.</p>
        </div>
        <div className={styles.steps}>
          {steps.map((step) => (
            <article key={step.number} className={styles.step}>
              <div className={styles.stepHead}>
                <span className={styles.stepIcon} aria-hidden="true">{step.icon}</span>
                <span className={styles.stepNumber}>{step.number}</span>
              </div>
              <h3>{step.title}</h3>
              <p>{step.description}</p>
              <div className={styles.stepFoot}><span>{step.status}</span><i /></div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
