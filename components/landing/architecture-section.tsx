import styles from "./premium-landing.module.css";

const stages = [
  ["01", "Workspace state", "Page, route, selection"],
  ["02", "Local checkpoint", "Saved on this device"],
  ["03", "Authenticated sync", "When the network is ready"],
  ["04", "Server history", "Revision-aware branches"],
  ["05", "Permission check", "Checked again on resume"],
  ["06", "Restore", "Return to the work"],
];

export function ArchitectureSection() {
  return (
    <section aria-labelledby="arch-headline" className={styles.architecture}>
      <div className={styles.architectureInner}>
        <div className={styles.architectureIntro}>
          <span className={styles.sectionKicker}>BUILT TO BE EXPLAINABLE</span>
          <h2 id="arch-headline">Continuity, step by step.</h2>
          <p>Deterministic capture and synchronization. Explicit permission checks. No black-box recovery claims.</p>
        </div>
        <ol className={styles.archFlow} aria-label="Recovery flow">
          {stages.map(([number, title, note], index) => (
            <li key={number} className={styles.archNode}>
              <span className={styles.archNumber}>{number}</span>
              <strong>{title}</strong>
              <span>{note}</span>
              {index < stages.length - 1 && <i aria-hidden="true">→</i>}
            </li>
          ))}
        </ol>
        <div className={styles.archPrivacy}><span className={styles.archLock} aria-hidden="true">◈</span><span><strong>Protected context stays account-scoped.</strong> Authentication and resource access are checked before a checkpoint is restored.</span></div>
      </div>
    </section>
  );
}
