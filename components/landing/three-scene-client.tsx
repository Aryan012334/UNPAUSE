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

      // --- Scene & Camera ---
      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
      camera.position.set(0, 1.5, 7);
      camera.lookAt(0, 0, 0);

      // --- Lights ---
      scene.add(new THREE.AmbientLight(0x1a1a2e, 1));
      const pointA = new THREE.PointLight(0x6366f1, 60, 20);
      pointA.position.set(-3, 2, 3);
      scene.add(pointA);
      const pointB = new THREE.PointLight(0x8b5cf6, 40, 20);
      pointB.position.set(3, 1, 2);
      scene.add(pointB);

      // --- Device geometries ---
      // Laptop body
      const laptopBodyGeo = new THREE.BoxGeometry(1.8, 0.08, 1.2);
      const laptopBodyMat = new THREE.MeshStandardMaterial({ color: 0x1e1e2e, metalness: 0.8, roughness: 0.3 });
      const laptopBody = new THREE.Mesh(laptopBodyGeo, laptopBodyMat);
      laptopBody.position.set(-2.2, 0, 0);
      scene.add(laptopBody);

      // Laptop screen
      const laptopScreenGeo = new THREE.BoxGeometry(1.8, 1.1, 0.06);
      const laptopScreenMat = new THREE.MeshStandardMaterial({ color: 0x0d0d14, metalness: 0.3, roughness: 0.5, emissive: 0x1a1a3a, emissiveIntensity: 0.6 });
      const laptopScreen = new THREE.Mesh(laptopScreenGeo, laptopScreenMat);
      laptopScreen.position.set(-2.2, 0.62, -0.57);
      laptopScreen.rotation.x = -Math.PI * 0.08;
      scene.add(laptopScreen);

      // Screen glow plane (emissive)
      const glowGeo = new THREE.PlaneGeometry(1.6, 0.9);
      const glowMat = new THREE.MeshBasicMaterial({ color: 0x3b3fdf, transparent: true, opacity: 0.3 });
      const glow = new THREE.Mesh(glowGeo, glowMat);
      glow.position.set(-2.2, 0.62, -0.54);
      glow.rotation.x = -Math.PI * 0.08;
      scene.add(glow);

      // Phone body
      const phoneBodyGeo = new THREE.BoxGeometry(0.5, 0.95, 0.07);
      const phoneBodyMat = new THREE.MeshStandardMaterial({ color: 0x1e1e2e, metalness: 0.9, roughness: 0.2 });
      const phoneBody = new THREE.Mesh(phoneBodyGeo, phoneBodyMat);
      phoneBody.position.set(2.2, 0.3, 0);
      scene.add(phoneBody);

      // Phone screen
      const phoneScreenGeo = new THREE.PlaneGeometry(0.4, 0.75);
      const phoneScreenMat = new THREE.MeshBasicMaterial({ color: 0x0d0d14, transparent: true, opacity: 0.9 });
      const phoneScreen = new THREE.Mesh(phoneScreenGeo, phoneScreenMat);
      phoneScreen.position.set(2.2, 0.3, 0.041);
      scene.add(phoneScreen);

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
      scene.add(checkpoint);

      // --- Sync trail particles ---
      const PARTICLE_COUNT = 60;
      const positions = new Float32Array(PARTICLE_COUNT * 3);
      const alphas = new Float32Array(PARTICLE_COUNT);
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
      scene.add(particles);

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
        renderer.setSize(w, h, false);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
      }
      resize();
      const resizeObserver = new ResizeObserver(resize);
      resizeObserver.observe(canvas);

      // --- Animation ---
      let running = true;
      let t = 0;

      function animate() {
        if (!running || disposed) return;
        animId = requestAnimationFrame(animate);
        t += 0.008;

        // Camera parallax
        camera.position.x += (mouseX * 0.5 - camera.position.x) * 0.03;
        camera.position.y += (mouseY * 0.3 + 1.5 - camera.position.y) * 0.03;
        camera.lookAt(0, 0, 0);

        // Checkpoint pulse
        const pulse = 1 + 0.08 * Math.sin(t * 3);
        checkpoint.scale.setScalar(pulse);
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

          positions[i * 3] = x + (Math.random() - 0.5) * 0.05;
          positions[i * 3 + 1] = y + (Math.random() - 0.5) * 0.03;
          positions[i * 3 + 2] = z;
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
        [laptopBodyGeo, laptopScreenGeo, glowGeo, phoneBodyGeo, phoneScreenGeo, checkpointGeo, particleGeo].forEach((g) => g.dispose());
        [laptopBodyMat, laptopScreenMat, glowMat, phoneBodyMat, phoneScreenMat, checkpointMat, particleMat].forEach((m) => m.dispose());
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
