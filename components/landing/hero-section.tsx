import styles from "./premium-landing.module.css";
import { HeroSceneClient } from "./three-scene-client";

// A real product composition around the Three.js continuity scene: the 3D
// scene carries the transition while these interface layers show what moves.
export function HeroSection() {
  return (
    <section className={styles.hero} aria-labelledby="hero-headline">
      <div className={styles.grid} aria-hidden="true" />
      <div className={styles.ambient} aria-hidden="true" />
      <div className={styles.heroInner}>
        <div className={styles.copy}>
          <div className={styles.eyebrow}><span /> WORKSPACE CONTINUITY, WITHOUT THE RESET</div>
          <h1 id="hero-headline">Pick up<br /><em>right here.</em></h1>
          <p className={styles.lede}>
            Your work has a place, a view, a next step. UNPAUSE saves that context,
            syncs it across your signed-in devices, and brings you back to the work itself.
          </p>
          <div className={styles.actions}>
            <a href="/login" className={styles.primary}>Open your workspace <span aria-hidden="true">↗</span></a>
            <a href="#how-it-works" className={styles.secondary}><span className={styles.play} aria-hidden="true">▶</span> See how continuity works</a>
          </div>
          <div className={styles.trustLine}>
            <span><i /> Saved on this device first</span>
            <span><i /> Syncs when you’re online</span>
            <span><i /> Access checked on resume</span>
          </div>
          <div className={styles.heroFootnote}><span>01</span> CONTEXT IN. MOMENTUM BACK.</div>
        </div>

        <div className={styles.stage} aria-label="A workspace checkpoint traveling from a laptop to a phone">
          <div className={styles.scene}><HeroSceneClient /></div>
          <div className={styles.sceneVignette} aria-hidden="true" />
          <div className={styles.stageLabel}><span className={styles.signal} /> LIVE WORKSPACE STATE <b>01 — 03</b></div>

          <div className={styles.workspaceCard} aria-hidden="true">
            <div className={styles.windowBar}>
              <span className={styles.windowDots}><i /><i /><i /></span>
              <span className={styles.windowTitle}>UNPAUSE <b>/</b> Engineering</span>
              <span className={styles.windowSaved}><i /> SAVED LOCALLY</span>
            </div>
            <div className={styles.workspaceBody}>
              <div className={styles.workspaceRail}>
                <span className={styles.railMark}>U</span>
                <i className={styles.railActive} /><i /><i /><i />
              </div>
              <div className={styles.workspaceContent}>
                <div className={styles.workspaceMeta}>ENGINEERING <span>›</span> PRODUCT</div>
                <div className={styles.workspaceHeading}>Recovery architecture</div>
                <div className={styles.workspaceSub}>Sprint planning <span>·</span> Edited just now</div>
                <div className={styles.docRule} />
                <div className={styles.docLine} />
                <div className={styles.docLineShort} />
                <div className={styles.nextStep}><span className={styles.checkBox}>✓</span><span>Validate cross-device resume flow</span><b>IN PROGRESS</b></div>
                <div className={styles.contextRow}>
                  <span className={styles.contextIcon}>↗</span>
                  <span><small>ACTIVE VIEW</small><strong>Engineering · Sprint board</strong></span>
                  <span className={styles.contextChevron}>↗</span>
                </div>
              </div>
            </div>
            <div className={styles.cardFooter}><span><i /> Checkpoint ready</span><span>PAGE <b>01</b> / 04</span></div>
          </div>

          <div className={styles.syncPill} aria-hidden="true"><span className={styles.syncIcon}>↗</span><span><small>CONTEXT BRIDGE</small><b>Synced to your account</b></span><i /></div>
          <div className={styles.deviceTag}><span className={styles.deviceTagIcon}>▰</span><span><small>RESUME ON</small><b>Phone · signed in</b></span><span className={styles.readyDot} /></div>
          <div className={styles.stageCaption}><span>CAPTURE</span><i /><span>SYNCHRONIZE</span><i /><span>RESUME</span></div>
        </div>
      </div>
      <div className={styles.bottomLine} aria-hidden="true"><span>BUILT FOR THE MOMENT AFTER INTERRUPTION</span><span>SCROLL TO EXPLORE <b>↓</b></span></div>
      <a className={styles.skip} href="#how-it-works">Explore how it works <span aria-hidden="true">↓</span></a>
    </section>
  );
}
