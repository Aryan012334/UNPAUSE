"use client";

import { useEffect, useRef } from "react";

// A lightweight Three.js illustration for the sign-in brand panel. It is
// decorative only; the copy and sign-in controls remain usable without WebGL.
export function AuthScene() {
  const host = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = host.current;
    if (!element || !window.matchMedia("(min-width: 960px)").matches) return;
    let disposed = false;
    let frame = 0;
    let renderer: import("three").WebGLRenderer | undefined;
    let resizeObserver: ResizeObserver | undefined;
    let stop: (() => void) | undefined;

    void import("three").then((THREE) => {
      if (disposed || !element.isConnected) return;
      try {
        renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: "low-power" });
      } catch {
        return;
      }
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
      renderer.setClearColor(0x000000, 0);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.domElement.setAttribute("aria-hidden", "true");
      element.appendChild(renderer.domElement);

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 40);
      camera.position.set(0, 0, 10.4);
      const sculpture = new THREE.Group();
      sculpture.rotation.set(0.2, -0.28, -0.12);
      sculpture.position.y = 0.16;
      sculpture.scale.setScalar(0.7);
      scene.add(sculpture);

      const violet = new THREE.MeshBasicMaterial({ color: 0xb5a1ff, transparent: true, opacity: 0.78 });
      const cyan = new THREE.MeshBasicMaterial({ color: 0x9bfff0, transparent: true, opacity: 0.9 });
      const soft = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.2 });
      const coreMat = new THREE.MeshStandardMaterial({ color: 0x3e367e, emissive: 0x8777ff, emissiveIntensity: 1.4, metalness: 0.35, roughness: 0.22 });
      const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.43, 2), coreMat);
      sculpture.add(core);
      sculpture.add(new THREE.Mesh(new THREE.SphereGeometry(0.72, 32, 32), new THREE.MeshBasicMaterial({ color: 0x8e7cff, transparent: true, opacity: 0.055 })));

      // Two interrupted orbital paths suggest a pause point reconnecting into
      // forward motion. Their slight tilt gives the mark real depth.
      const orbitA = new THREE.Mesh(new THREE.TorusGeometry(2.12, 0.025, 8, 180, Math.PI * 1.68), violet);
      orbitA.rotation.set(0.22, 0.12, -0.2);
      sculpture.add(orbitA);
      const orbitB = new THREE.Mesh(new THREE.TorusGeometry(2.32, 0.012, 6, 180, Math.PI * 1.72), soft);
      orbitB.rotation.set(1.08, -0.24, 0.52);
      sculpture.add(orbitB);
      const orbitC = new THREE.Mesh(new THREE.TorusGeometry(1.42, 0.012, 6, 140), cyan);
      orbitC.rotation.set(1.05, 0.3, -0.4);
      sculpture.add(orbitC);

      const beads: import("three").Mesh[] = [];
      for (let i = 0; i < 8; i++) {
        const angle = (i / 8) * Math.PI * 2;
        const bead = new THREE.Mesh(new THREE.SphereGeometry(i === 0 ? 0.105 : 0.052, 16, 16), i === 0 ? cyan : violet);
        bead.position.set(Math.cos(angle) * 2.12, Math.sin(angle) * 2.12, 0);
        sculpture.add(bead);
        beads.push(bead);
      }

      const particleCount = 280;
      const positions = new Float32Array(particleCount * 3);
      for (let i = 0; i < particleCount; i++) {
        const radius = 2.8 + Math.random() * 2.5;
        const angle = Math.random() * Math.PI * 2;
        positions[i * 3] = Math.cos(angle) * radius;
        positions[i * 3 + 1] = Math.sin(angle) * radius;
        positions[i * 3 + 2] = (Math.random() - 0.5) * 2.2;
      }
      const particleGeometry = new THREE.BufferGeometry();
      particleGeometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
      const particles = new THREE.Points(particleGeometry, new THREE.PointsMaterial({ color: 0xd9d1ff, size: 0.018, transparent: true, opacity: 0.5, sizeAttenuation: true }));
      scene.add(particles);
      scene.add(new THREE.AmbientLight(0xffffff, 1.1));
      const key = new THREE.PointLight(0xaaa0ff, 18, 12);
      key.position.set(2.6, 2.8, 4);
      scene.add(key);
      const mint = new THREE.PointLight(0x70ffe4, 9, 10);
      mint.position.set(-3, -1.5, 2);
      scene.add(mint);

      const resize = () => {
        const width = element.clientWidth;
        const height = element.clientHeight;
        if (!width || !height || !renderer) return;
        renderer.setSize(width, height, false);
        camera.aspect = width / height;
        camera.position.x = 0;
        camera.updateProjectionMatrix();
        renderer.render(scene, camera);
      };
      resizeObserver = new ResizeObserver(resize);
      resizeObserver.observe(element);
      resize();

      let previous = 0;
      const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const animate = (time: number) => {
        frame = requestAnimationFrame(animate);
        if (time - previous < 33) return;
        previous = time;
        if (!reducedMotion) {
          sculpture.rotation.y += 0.0018;
          sculpture.rotation.z += 0.00035;
          core.rotation.x += 0.002;
          particles.rotation.z -= 0.00025;
          beads.forEach((bead, i) => {
            const pulse = 1 + Math.sin(time * 0.0018 + i) * 0.13;
            bead.scale.setScalar(pulse);
          });
        }
        renderer?.render(scene, camera);
      };
      if (!reducedMotion) frame = requestAnimationFrame(animate);
      stop = () => {
        cancelAnimationFrame(frame);
        resizeObserver?.disconnect();
        scene.traverse((object) => {
          if (object instanceof THREE.Mesh || object instanceof THREE.Points) {
            object.geometry.dispose();
            const materials = Array.isArray(object.material) ? object.material : [object.material];
            materials.forEach((material) => material.dispose());
          }
        });
        renderer?.dispose();
        renderer?.domElement.remove();
      };
    });

    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      stop?.();
    };
  }, []);

  return <div ref={host} className="auth-scene" aria-hidden="true" />;
}
