"use client";
// Three.js continuity bridge hero scene.
// Lazy-loaded after first paint. Shows a laptop (Device A) on the left and
// a phone (Device B) on the right, with a luminous synchronization trail
// representing a checkpoint travelling between them.
//
// Performance: lazy import, IntersectionObserver pause, capped pixel ratio,
// full resource disposal on unmount, reduced-motion respect.
import { useEffect, useRef, useState } from "react";

// Fallback for when WebGL is unavailable or reduced-motion is set.
function SceneFallback() {
  return (
    <div
      aria-hidden="true"
      style={{
        position: "absolute",
        inset: 0,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "radial-gradient(ellipse 100% 80% at 50% 50%, rgba(99,102,241,0.12) 0%, transparent 70%)",
      }}
    >
      {/* Static CSS representation of the two-device concept */}
      <div style={{ display: "flex", alignItems: "center", gap: 40, opacity: 0.6 }}>
        <DeviceIcon type="laptop" />
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 4 }}>
          <div style={{ width: 60, height: 2, background: "linear-gradient(90deg, #6366f1, #8b5cf6)", borderRadius: 1, boxShadow: "0 0 8px rgba(99,102,241,0.6)" }} />
          <span style={{ fontSize: 9, color: "#6366f1", letterSpacing: 1, textTransform: "uppercase" }}>Synced</span>
        </div>
        <DeviceIcon type="phone" />
      </div>
    </div>
  );
}

function DeviceIcon({ type }: { type: "laptop" | "phone" }) {
  if (type === "phone") {
    return (
      <svg width="30" height="50" viewBox="0 0 30 50" aria-hidden="true">
        <rect x="1" y="1" width="28" height="48" rx="5" fill="none" stroke="#6366f1" strokeWidth="1.5" />
        <rect x="10" y="43" width="10" height="3" rx="1.5" fill="#6366f1" opacity="0.6" />
      </svg>
    );
  }
  return (
    <svg width="60" height="40" viewBox="0 0 60 40" aria-hidden="true">
      <rect x="8" y="2" width="44" height="28" rx="2" fill="none" stroke="#6366f1" strokeWidth="1.5" />
      <rect x="1" y="30" width="58" height="4" rx="2" fill="none" stroke="#6366f1" strokeWidth="1.5" />
    </svg>
  );
}

export function HeroSceneClient() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [webglFailed, setWebglFailed] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    // Check prefers-reduced-motion
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (mq.matches) {
      setReducedMotion(true);
      return;
    }
    const handleChange = () => setReducedMotion(mq.matches);
    mq.addEventListener("change", handleChange);
    return () => mq.removeEventListener("change", handleChange);
  }, []);

  useEffect(() => {
    if (reducedMotion) return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    let disposed = false;
    let animId: number | undefined;
    let observer: IntersectionObserver | undefined;
    let visibilityHandler: (() => void) | undefined;

    // Test WebGL availability before loading Three.js
    try {
      const test = canvas.getContext("webgl2") ?? canvas.getContext("webgl");
      if (!test) throw new Error("no webgl");
    } catch {
      setWebglFailed(true);
      return;
    }

    // Lazy-load Three.js
    void import("three").then((THREE) => {
      if (disposed) return;

      // --- Renderer ---
      const dpr = Math.min(window.devicePixelRatio, 2);
      const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
      renderer.setPixelRatio(dpr);
      renderer.setClearColor(0x000000, 0);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.08;

      // --- Scene & Camera ---
      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
      camera.position.set(0, 1.5, 7);
      camera.lookAt(0, 0, 0);
      const heroGroup = new THREE.Group();
      scene.add(heroGroup);

      // --- Lights ---
      scene.add(new THREE.HemisphereLight(0xc6deff, 0x101523, 1.45));
      const pointA = new THREE.PointLight(0x6e88ff, 95, 22);
      pointA.position.set(-3, 3.3, 4);
      scene.add(pointA);
      const pointB = new THREE.PointLight(0x48d4c9, 65, 18);
      pointB.position.set(3, 1.2, 3);
      scene.add(pointB);
      const rimLight = new THREE.DirectionalLight(0xb5d3ff, 2.3);
      rimLight.position.set(1, 5, -4);
      scene.add(rimLight);

      // --- Device geometries ---
      // Laptop body
      const laptopBodyGeo = new THREE.BoxGeometry(1.8, 0.08, 1.2);
      const laptopBodyMat = new THREE.MeshStandardMaterial({ color: 0x1e1e2e, metalness: 0.8, roughness: 0.3 });
      const laptopBody = new THREE.Mesh(laptopBodyGeo, laptopBodyMat);
      laptopBody.position.set(-2.2, 0, 0);
      heroGroup.add(laptopBody);

      // Low-profile keys and a glass trackpad give the device a readable
      // physical silhouette even when the interface card floats above it.
      const keyboardGeo = new THREE.BoxGeometry(0.09, 0.012, 0.052);
      const keyboardMat = new THREE.MeshStandardMaterial({ color: 0x566782, metalness: 0.3, roughness: 0.56, emissive: 0x111e35, emissiveIntensity: 0.3 });
      const keyboard = new THREE.Group();
      for (let row = 0; row < 4; row++) {
        for (let col = 0; col < 11; col++) {
          const key = new THREE.Mesh(keyboardGeo, keyboardMat);
          key.position.set(-0.52 + col * 0.104, 0, -0.31 + row * 0.084);
          keyboard.add(key);
        }
      }
      keyboard.position.set(-2.2, 0.047, 0.13);
      heroGroup.add(keyboard);
      const trackpadGeo = new THREE.BoxGeometry(0.48, 0.008, 0.25);
      const trackpadMat = new THREE.MeshStandardMaterial({ color: 0x24354d, metalness: 0.48, roughness: 0.38, transparent: true, opacity: 0.86 });
      const trackpad = new THREE.Mesh(trackpadGeo, trackpadMat);
      trackpad.position.set(-2.2, 0.047, 0.47);
      heroGroup.add(trackpad);

      // Laptop screen
      const laptopScreenGeo = new THREE.BoxGeometry(1.8, 1.1, 0.06);
      const laptopScreenMat = new THREE.MeshStandardMaterial({ color: 0x0d0d14, metalness: 0.3, roughness: 0.5, emissive: 0x1a1a3a, emissiveIntensity: 0.6 });
      const laptopScreen = new THREE.Mesh(laptopScreenGeo, laptopScreenMat);
      laptopScreen.position.set(-2.2, 0.62, -0.57);
      laptopScreen.rotation.x = -Math.PI * 0.08;
      heroGroup.add(laptopScreen);

      // Screen glow plane (emissive)
      const glowGeo = new THREE.PlaneGeometry(1.6, 0.9);
      const glowMat = new THREE.MeshBasicMaterial({ color: 0x3b3fdf, transparent: true, opacity: 0.3 });
      const glow = new THREE.Mesh(glowGeo, glowMat);
      glow.position.set(-2.2, 0.62, -0.54);
      glow.rotation.x = -Math.PI * 0.08;
      heroGroup.add(glow);

      // Tiny, readable UI marks make the laptop feel like an active workspace.
      const workspaceUi = new THREE.Group();
      const uiLineGeo = new THREE.BoxGeometry(0.72, 0.035, 0.012);
      const uiLineMat = new THREE.MeshBasicMaterial({ color: 0x9aa7d8, transparent: true, opacity: 0.72 });
      const uiAccentMat = new THREE.MeshBasicMaterial({ color: 0x66d9ef, transparent: true, opacity: 0.92 });
      for (let i = 0; i < 4; i++) {
        const line = new THREE.Mesh(uiLineGeo, i === 0 ? uiAccentMat : uiLineMat);
        line.position.set(-0.34, 0.91 - i * 0.15, 0);
        line.scale.x = i === 2 ? 0.72 : 1;
        workspaceUi.add(line);
      }
      workspaceUi.position.set(-2.2, 0, -0.515);
      workspaceUi.rotation.x = -Math.PI * 0.08;
      heroGroup.add(workspaceUi);

      // Phone body
      const phoneBodyGeo = new THREE.BoxGeometry(0.5, 0.95, 0.07);
      const phoneBodyMat = new THREE.MeshStandardMaterial({ color: 0x1e1e2e, metalness: 0.9, roughness: 0.2 });
      const phoneBody = new THREE.Mesh(phoneBodyGeo, phoneBodyMat);
      phoneBody.position.set(2.2, 0.3, 0);
      heroGroup.add(phoneBody);

      // Phone screen
      const phoneScreenGeo = new THREE.PlaneGeometry(0.4, 0.75);
      const phoneScreenMat = new THREE.MeshBasicMaterial({ color: 0x0d0d14, transparent: true, opacity: 0.9 });
      const phoneScreen = new THREE.Mesh(phoneScreenGeo, phoneScreenMat);
      phoneScreen.position.set(2.2, 0.3, 0.041);
      heroGroup.add(phoneScreen);
      const phoneNotchGeo = new THREE.BoxGeometry(0.15, 0.018, 0.009);
      const phoneNotchMat = new THREE.MeshBasicMaterial({ color: 0x0b1020 });
      const phoneNotch = new THREE.Mesh(phoneNotchGeo, phoneNotchMat);
      phoneNotch.position.set(2.2, 0.64, 0.052);
      heroGroup.add(phoneNotch);
      const phoneResumeGeo = new THREE.BoxGeometry(0.28, 0.075, 0.01);
      const phoneResumeMat = new THREE.MeshBasicMaterial({ color: 0x86e3d8, transparent: true, opacity: 0.85 });
      const phoneResume = new THREE.Mesh(phoneResumeGeo, phoneResumeMat);
      phoneResume.position.set(2.2, 0.04, 0.052);
      heroGroup.add(phoneResume);
      const phoneUi = new THREE.Group();
      const phoneLineGeo = new THREE.BoxGeometry(0.27, 0.025, 0.008);
      const phoneLineMat = new THREE.MeshBasicMaterial({ color: 0xa8b3e4, transparent: true, opacity: 0.8 });
      for (let i = 0; i < 4; i++) {
        const line = new THREE.Mesh(phoneLineGeo, i === 0 ? uiAccentMat : phoneLineMat);
        line.position.set(2.2, 0.56 - i * 0.13, 0.05);
        phoneUi.add(line);
      }
      phoneUi.position.z = 0;
      heroGroup.add(phoneUi);

      // --- Checkpoint node (floating sphere in center) ---
      const checkpointGeo = new THREE.SphereGeometry(0.14, 16, 16);
      const checkpointMat = new THREE.MeshStandardMaterial({
        color: 0x6366f1,
        emissive: 0x6366f1,
        emissiveIntensity: 1.5,
        metalness: 0.5,
        roughness: 0.3,
      });
      const checkpoint = new THREE.Mesh(checkpointGeo, checkpointMat);
      checkpoint.position.set(0, 0.8, 0);
      heroGroup.add(checkpoint);
      const checkpointRingGeo = new THREE.TorusGeometry(0.28, 0.012, 8, 48);
      const checkpointRingMat = new THREE.MeshBasicMaterial({ color: 0x80eaff, transparent: true, opacity: 0.72 });
      const checkpointRing = new THREE.Mesh(checkpointRingGeo, checkpointRingMat);
      checkpointRing.position.copy(checkpoint.position);
      checkpointRing.rotation.x = Math.PI * 0.35;
      heroGroup.add(checkpointRing);

      // A suspended, compact representation of the page and selected task.
      const contextCards = new THREE.Group();
      const cardGeo = new THREE.BoxGeometry(0.48, 0.32, 0.035);
      const cardMat = new THREE.MeshStandardMaterial({ color: 0x111a35, emissive: 0x1d2b5a, emissiveIntensity: 0.55, metalness: 0.4, roughness: 0.4, transparent: true, opacity: 0.92 });
      const cardLineGeo = new THREE.BoxGeometry(0.29, 0.018, 0.012);
      const cardLineMat = new THREE.MeshBasicMaterial({ color: 0xbac5f4, transparent: true, opacity: 0.76 });
      const cardA = new THREE.Mesh(cardGeo, cardMat);
      cardA.position.set(-0.34, 0.29, 0.12);
      const cardB = new THREE.Mesh(cardGeo, cardMat);
      cardB.position.set(0.34, -0.08, -0.08);
      cardB.rotation.y = -0.16;
      contextCards.add(cardA, cardB);
      for (const [x, y, z] of [[-0.34, 0.32, 0.145], [-0.34, 0.24, 0.145], [0.34, -0.05, -0.055], [0.34, -0.13, -0.055]] as const) {
        const line = new THREE.Mesh(cardLineGeo, cardLineMat);
        line.position.set(x, y, z);
        contextCards.add(line);
      }
      heroGroup.add(contextCards);

      const bridgeCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-2.2, 0.62, -0.5),
        new THREE.Vector3(-1.25, 1.25, -0.18),
        new THREE.Vector3(0, 1.32, -0.06),
        new THREE.Vector3(1.22, 0.84, 0.02),
        new THREE.Vector3(2.2, 0.3, 0.04),
      ]);
      const bridgeGeo = new THREE.TubeGeometry(bridgeCurve, 48, 0.012, 6, false);
      const bridgeMat = new THREE.MeshBasicMaterial({ color: 0x7778ff, transparent: true, opacity: 0.52 });
      heroGroup.add(new THREE.Mesh(bridgeGeo, bridgeMat));

      // --- Sync trail particles ---
      const PARTICLE_COUNT = 60;
      const positions = new Float32Array(PARTICLE_COUNT * 3);
      const particleGeo = new THREE.BufferGeometry();
      particleGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
      const particleMat = new THREE.PointsMaterial({
        color: 0xa5b4fc,
        size: 0.04,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const particles = new THREE.Points(particleGeo, particleMat);
      heroGroup.add(particles);

      // --- Particle state ---
      const particlePhase = Array.from({ length: PARTICLE_COUNT }, (_, i) => i / PARTICLE_COUNT);

      // --- Mouse parallax ---
      let mouseX = 0, mouseY = 0;
      const onMouseMove = (e: MouseEvent) => {
        mouseX = (e.clientX / window.innerWidth - 0.5) * 2;
        mouseY = -(e.clientY / window.innerHeight - 0.5) * 2;
      };
      window.addEventListener("mousemove", onMouseMove);

      // --- Resize ---
      function resize() {
        if (!canvas) return;
        const w = canvas.clientWidth;
        const h = canvas.clientHeight;
        if (!w || !h) return;
        renderer.setSize(w, h, false);
        camera.aspect = w / h;
        // Keep both devices and the checkpoint visible in a portrait hero.
        const portrait = w < h;
        heroGroup.scale.setScalar(portrait ? 0.62 : 1);
        camera.position.z = portrait ? 8.4 : 7;
        camera.updateProjectionMatrix();
      }
      resize();
      const resizeObserver = new ResizeObserver(resize);
      resizeObserver.observe(canvas);

      // --- Animation ---
      let running = true;
      let t = 0;

      function animate() {
        if (!running || disposed) {
          animId = undefined;
          return;
        }
        animId = requestAnimationFrame(animate);
        t += 0.008;

        // Camera parallax
        camera.position.x += (mouseX * 0.5 - camera.position.x) * 0.03;
        camera.position.y += (mouseY * 0.3 + 1.5 - camera.position.y) * 0.03;
        camera.lookAt(0, 0, 0);

        // Checkpoint pulse
        const pulse = 1 + 0.08 * Math.sin(t * 3);
        checkpoint.scale.setScalar(pulse);
        checkpointRing.scale.setScalar(1 + 0.08 * Math.sin(t * 2.3));
        contextCards.position.y = Math.sin(t * 0.7) * 0.035;
        contextCards.rotation.y = Math.sin(t * 0.35) * 0.035;
        checkpointMat.emissiveIntensity = 1.2 + 0.6 * Math.sin(t * 2);

        // Particles travel from laptop → checkpoint → phone
        for (let i = 0; i < PARTICLE_COUNT; i++) {
          particlePhase[i] = (particlePhase[i] + 0.004) % 1;
          const phase = particlePhase[i];

          let x: number, y: number, z: number;
          if (phase < 0.5) {
            // Laptop → checkpoint
            const p = phase * 2;
            const easedP = p < 0.5 ? 2 * p * p : -1 + (4 - 2 * p) * p; // ease in-out
            x = -2.2 + (0 - -2.2) * easedP + 0.1 * Math.sin(p * Math.PI * 2);
            y = 0.62 + (0.8 - 0.62) * easedP;
            z = -0.54 * (1 - easedP);
          } else {
            // Checkpoint → phone
            const p = (phase - 0.5) * 2;
            const easedP = p < 0.5 ? 2 * p * p : -1 + (4 - 2 * p) * p;
            x = 0 + (2.2 - 0) * easedP + 0.1 * Math.sin(p * Math.PI * 2);
            y = 0.8 + (0.3 - 0.8) * easedP;
            z = 0;
          }

          // Deterministic micro-drift avoids flicker while keeping the path alive.
          positions[i * 3] = x + Math.sin(i * 17.13) * 0.018;
          positions[i * 3 + 1] = y + Math.cos(i * 7.91) * 0.014;
          positions[i * 3 + 2] = z + Math.sin(i * 3.7) * 0.012;
        }
        particleGeo.attributes.position.needsUpdate = true;

        // Screen brightness pulse when receiving
        const receiveBrightness = 0.3 + 0.2 * Math.max(0, Math.sin(t * 1.5 - 1));
        phoneScreenMat.opacity = receiveBrightness;

        renderer.render(scene, camera);
      }

      animate();

      // Pause when off-screen
      observer = new IntersectionObserver(([entry]) => {
        running = !!entry?.isIntersecting;
        if (running && !animId) animate();
      });
      if (canvas) observer.observe(canvas);

      // Pause when page hidden
      visibilityHandler = () => {
        running = !document.hidden;
        if (running && !animId) animate();
      };
      document.addEventListener("visibilitychange", visibilityHandler);

      // Handle context loss
      canvas.addEventListener("webglcontextlost", (e) => {
        e.preventDefault();
        running = false;
        setWebglFailed(true);
      });

      // Dispose function
      function dispose() {
        running = false;
        disposed = true;
        if (animId) cancelAnimationFrame(animId);
        window.removeEventListener("mousemove", onMouseMove);
        if (visibilityHandler) document.removeEventListener("visibilitychange", visibilityHandler);
        observer?.disconnect();
        resizeObserver.disconnect();

        // Dispose geometries and materials
        [laptopBodyGeo, keyboardGeo, trackpadGeo, laptopScreenGeo, glowGeo, uiLineGeo, phoneBodyGeo, phoneScreenGeo, phoneNotchGeo, phoneResumeGeo, phoneLineGeo, checkpointGeo, checkpointRingGeo, cardGeo, cardLineGeo, bridgeGeo, particleGeo].forEach((g) => g.dispose());
        [laptopBodyMat, keyboardMat, trackpadMat, laptopScreenMat, glowMat, uiLineMat, uiAccentMat, phoneBodyMat, phoneScreenMat, phoneNotchMat, phoneResumeMat, phoneLineMat, checkpointMat, checkpointRingMat, cardMat, cardLineMat, bridgeMat, particleMat].forEach((m) => m.dispose());
        renderer.dispose();
      }

      // Store dispose in a ref-accessible way
      (canvas as unknown as { _unpauseDispose?: () => void })._unpauseDispose = dispose;
    }).catch(() => {
      setWebglFailed(true);
    });

    return () => {
      disposed = true;
      const disposeFunc = (canvas as unknown as { _unpauseDispose?: () => void })?._unpauseDispose;
      if (disposeFunc) disposeFunc();
      else if (animId) cancelAnimationFrame(animId);
    };
  }, [reducedMotion]);

  if (webglFailed || reducedMotion) {
    return <SceneFallback />;
  }

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      style={{
        position: "absolute",
        inset: 0,
        width: "100%",
        height: "100%",
        display: "block",
        opacity: 0.7,
      }}
    />
  );
}
