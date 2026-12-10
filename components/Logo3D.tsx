"use client";

import { useEffect, useRef } from "react";
import type { Mesh, Object3D } from "three";

// Logo SAKRAM en 3D (cromo). Solo, se queda de frente y da una vuelta completa, sin fin.
// Al arrastrarlo con el mouse o el dedo gira con la mano; al soltarlo vuelve al frente y sigue su ciclo.
// fijo: se queda de frente, sin girar ni arrastrarse (solo el brillo de la luz se mueve).
export default function Logo3D({ size = 96, fijo = false }: { size?: number; fijo?: boolean }) {
  const host = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    let dispose = () => {};
    let cancelled = false;

    (async () => {
      const THREE = await import("three");
      const { GLTFLoader } = await import("three/examples/jsm/loaders/GLTFLoader.js");
      const { MeshoptDecoder } = await import("three/examples/jsm/libs/meshopt_decoder.module.js");
      if (cancelled) return;

      const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
      const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
      renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.05;
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      el.appendChild(renderer.domElement);

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 100);

      // estudio negro con tiras de luz, para que el cromo se lea como plata pulida
      const studio = new THREE.Scene();
      studio.background = new THREE.Color(0x000000);
      const strip = (w: number, h: number, d: number, x: number, y: number, z: number, k: number, rz = 0) => {
        const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: new THREE.Color(k, k, k) }));
        m.position.set(x, y, z); m.rotation.z = rz; studio.add(m);
      };
      strip(0.6, 9, 0.6, -5, 1, 3, 6);
      strip(0.35, 9, 0.35, 5.5, 0, 1, 3.2);
      strip(12, 0.4, 0.4, 0, 6, -2, 2.2);
      strip(4, 0.25, 0.25, 2, -5, 4, 1.4, 0.4);
      strip(1.2, 1.2, 0.2, -2, 2.5, 7, 4);
      strip(0.2, 6, 0.2, 0, 0, -8, 1.2);
      [[-4, 0.08], [-2.5, 0.18], [-1, 0.4], [0.5, 0.8], [2, 1.5], [3.5, 2.6], [5, 3.6]].forEach(([y, k]) => strip(14, 1.5, 0.2, -1, y, 9, k));
      const pmrem = new THREE.PMREMGenerator(renderer);
      scene.environment = pmrem.fromScene(studio, 0.02).texture;

      const chrome = new THREE.MeshPhysicalMaterial({ color: 0xf2f2f0, metalness: 1, roughness: 0.16, clearcoat: 0.4, clearcoatRoughness: 0.05 });
      const pivot = new THREE.Group();
      scene.add(pivot);
      let ready = false;

      const loader = new GLTFLoader();
      loader.setMeshoptDecoder(MeshoptDecoder);
      loader.load("/genesis/sakram-logo.glb", (g) => {
        if (cancelled) return;
        g.scene.traverse((o: Object3D) => { if ((o as Mesh).isMesh) (o as Mesh).material = chrome; });
        const box = new THREE.Box3().setFromObject(g.scene);
        const s = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
        g.scene.position.sub(c);
        const wrap = new THREE.Group(); wrap.add(g.scene); wrap.scale.setScalar(3.6 / Math.max(s.x, s.y));
        pivot.add(wrap);
        ready = true;
      });

      // movimiento
      const TURN = Math.PI * 2, HOLD = 4.2, SPIN = 2.6;
      let base = 0, cycle = 0, rotY = 0, rotX = 0, offY = 0, intro = 0;
      let dragging = false, pid: number | null = null, lastX = 0, lastY = 0;
      const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
      const idle = () => (reduce || fijo || cycle < HOLD ? 0 : ease(Math.min(1, (cycle - HOLD) / SPIN)) * TURN);
      const cv = renderer.domElement;
      const down = (e: PointerEvent) => {
        if (dragging || (e.pointerType === "mouse" && e.button !== 0)) return;
        dragging = true; pid = e.pointerId; lastX = e.clientX; lastY = e.clientY;
        try { cv.setPointerCapture(pid); } catch {}
        el.classList.add("grab");
      };
      const move = (e: PointerEvent) => {
        if (!dragging || e.pointerId !== pid) return;
        rotY += (e.clientX - lastX) * 0.011;
        rotX = Math.max(-0.55, Math.min(0.55, rotX + (e.clientY - lastY) * 0.006));
        lastX = e.clientX; lastY = e.clientY;
      };
      const end = () => {
        if (!dragging) return;
        dragging = false; pid = null; el.classList.remove("grab");
        base = Math.round(rotY / TURN) * TURN; offY = rotY - base; cycle = 0;
      };
      const up = (e: PointerEvent) => { if (e.pointerId !== pid) return; try { cv.releasePointerCapture(e.pointerId); } catch {} end(); };
      const lost = (e: PointerEvent) => { if (e.pointerId === pid) end(); };
      const stopMenu = (e: Event) => e.preventDefault();
      if (!fijo) cv.addEventListener("pointerdown", down);
      cv.addEventListener("pointermove", move);
      cv.addEventListener("pointerup", up);
      cv.addEventListener("pointercancel", up);
      cv.addEventListener("lostpointercapture", lost);
      cv.addEventListener("contextmenu", stopMenu);
      cv.addEventListener("webglcontextlost", stopMenu);

      const fit = () => {
        const w = el.clientWidth || size, h = el.clientHeight || size;
        renderer.setSize(w, h, false);
        camera.aspect = w / h;
        const v = 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
        camera.position.set(0, 0, 3.6 / (0.92 * v) / Math.min(1, w / h));
        camera.updateProjectionMatrix();
      };
      const ro = new ResizeObserver(fit); ro.observe(el); fit();
      let visible = true;
      const io = new IntersectionObserver(([en]) => { visible = en.isIntersecting; }); io.observe(el);

      let raf = 0, t0 = performance.now();
      const frame = (now: number) => {
        raf = requestAnimationFrame(frame);
        if (!visible || document.hidden) { t0 = now; return; }
        const dt = Math.min(50, now - t0) / 16.67; t0 = now;
        if (!dragging) {
          cycle += dt / 60;
          if (cycle >= HOLD + SPIN) { cycle -= HOLD + SPIN; base += TURN; }
          offY *= Math.pow(0.9, dt); if (Math.abs(offY) < 1e-4) offY = 0;
          rotY = base + idle() + offY;
          rotX *= Math.pow(0.9, dt);
        }
        if (ready) intro = Math.min(1, intro + 0.02 * dt);
        pivot.rotation.set(rotX, rotY, 0);
        pivot.scale.setScalar(0.001 + (1 - Math.pow(1 - intro, 3)));
        scene.environmentRotation.y = reduce ? 0 : Math.sin(now / 4000) * 0.6;
        renderer.render(scene, camera);
      };
      raf = requestAnimationFrame(frame);

      dispose = () => {
        cancelAnimationFrame(raf); ro.disconnect(); io.disconnect();
        cv.removeEventListener("pointerdown", down); cv.removeEventListener("pointermove", move);
        cv.removeEventListener("pointerup", up); cv.removeEventListener("pointercancel", up);
        cv.removeEventListener("lostpointercapture", lost); cv.removeEventListener("contextmenu", stopMenu);
        cv.removeEventListener("webglcontextlost", stopMenu);
        pmrem.dispose(); renderer.dispose(); cv.remove();
      };
    })();

    return () => { cancelled = true; dispose(); };
  }, [size, fijo]);

  return <div ref={host} className={`logo3d${fijo ? " logo3d--fijo" : ""}`} style={{ ["--s" as string]: `${size}px` }} role="img" aria-label="Logo SAKRAM" />;
}
