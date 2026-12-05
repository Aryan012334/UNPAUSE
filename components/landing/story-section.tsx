import styles from "./premium-landing.module.css";

const context = [
  ["WORKSPACE", "UNPAUSE Engineering"],
  ["OPEN PAGE", "Recovery architecture"],
  ["EDITOR", "Saved content + selection"],
  ["LOCATION", "Page and scroll position"],
];

export function StorySection() {
  return (
    <section aria-labelledby="story-headline" className={styles.story}>
      <div className={styles.storyInner}>
        <div className={styles.storyIntro}>
          <span className={styles.sectionKicker}>SAME WORK. NEW DEVICE.</span>
          <h2 id="story-headline">Interruption is a moment.<br /><em>Not a restart.</em></h2>
          <p>The last checkpoint confirmed by the server can travel with you. Work that has not synced stays on its original device until it reconnects.</p>
        </div>
        <div className={styles.storyBoard}>
          <div className={styles.storyDevice}>
            <div className={styles.storyDeviceTop}><span className={styles.storyDeviceIcon}>▱</span><span><small>DEVICE A · LAPTOP</small><strong>UNPAUSE Engineering</strong></span><b className={styles.storyState}><i /> CHECKPOINT SAVED</b></div>
            <div className={styles.storyDoc}>
              <div className={styles.storyDocLabel}>ILLUSTRATIVE WORKSPACE CONTEXT</div>
              {context.map(([label, value]) => <div className={styles.storyRow} key={label}><span>{label}</span><strong>{value}</strong><i>✓</i></div>)}
              <div className={styles.storyUnsynced}><span>LOCAL CHANGES</span><span>Stay on this device until sync</span></div>
            </div>
          </div>
          <div className={styles.storyBridge} aria-hidden="true"><span>SYNCED CONTEXT</span><i /><b>↗</b><i /><span>ACCESS CHECK</span></div>
          <div className={`${styles.storyDevice} ${styles.storyPhone}`}>
            <div className={styles.storyDeviceTop}><span className={styles.storyDeviceIcon}>▯</span><span><small>DEVICE B · SIGNED IN</small><strong>Resume your work</strong></span><b className={styles.storyState}><i /> AVAILABLE</b></div>
            <div className={styles.storyDoc}>
              <div className={styles.resumeEyebrow}>CHECKPOINT FROM DEVICE A</div>
              <div className={styles.resumeTitle}>Recovery architecture</div>
              <div className={styles.resumeMeta}>UNPAUSE Engineering <span>·</span> Permission checked</div>
              <div className={styles.resumeSelection}><span>↳</span> Saved editor position</div>
              <a href="/login" className={styles.storyResume}>Resume this workspace <span>↗</span></a>
            </div>
          </div>
        </div>
        <div className={styles.storyFoot}><span><i /> CONTENT FOLLOWS THE PERMISSION CHECK</span><span>Unsynced device work remains local until reconnection.</span></div>
      </div>
    </section>
  );
}
