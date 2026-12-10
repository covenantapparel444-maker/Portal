"use client";

import { useEffect, useRef } from "react";
import type { Mesh, Object3D } from "three";

// carga una imagen (el logo en SVG) para dibujarla en un canvas
const cargarImagen = (src: string) => new Promise<HTMLImageElement | null>((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });

// El cuarto en 3D: una mesa de madera oscura en un cuarto negro, iluminada por una vela.
// Sobre la mesa están los cuatro objetos del pacto. Una segunda luz (la tuya) sigue el cursor;
// en celular recorre la mesa sola y va a donde toques.
// Los nombres de los objetos son botones HTML que siguen la posición de cada objeto en pantalla.

export type ObjetoMesa = "manifiesto" | "ofrenda" | "caja" | "pluma";

type Props = {
  etiquetas: React.RefObject<Record<ObjetoMesa, HTMLElement | null>>;
  manifiesto: string;
  onElegir: (o: ObjetoMesa) => void;
  onHover: (o: ObjetoMesa | null) => void;
  onListo: () => void;
  onFalla: () => void;
  // Cuarto pide enfocar un objeto (la cámara se acerca y luego llama a onElegir) o volver a la mesa
  control: React.RefObject<{ enfocar: (o: ObjetoMesa) => void; volver: () => void } | null>;
};

export default function Mesa3D({ etiquetas, manifiesto, onElegir, onHover, onListo, onFalla, control }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const cb = useRef({ onElegir, onHover, onListo, onFalla });
  cb.current = { onElegir, onHover, onListo, onFalla };

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    let dispose = () => {};
    let cancelled = false;

    (async () => {
      const THREE = await import("three");
      if (cancelled) return;

      let renderer: InstanceType<typeof THREE.WebGLRenderer>;
      try {
        renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
      } catch {
        cb.current.onFalla();
        return;
      }
      const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
      const tactil = !matchMedia("(hover: hover)").matches;
      renderer.setPixelRatio(Math.min(devicePixelRatio, tactil ? 1.75 : 2));
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.3;
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      renderer.setClearColor(0x000000, 1);
      el.appendChild(renderer.domElement);
      const cv = renderer.domElement;

      const scene = new THREE.Scene();
      scene.fog = new THREE.Fog(0x000000, 6.5, 13);
      const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 60);

      // entorno tenue para que el cromo y el barniz tengan algo que reflejar
      const estudio = new THREE.Scene();
      estudio.background = new THREE.Color(0x000000);
      const tira = (w: number, h: number, x: number, y: number, z: number, c: number[]) => {
        const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c[0], c[1], c[2]), side: THREE.DoubleSide }));
        m.position.set(x, y, z); m.lookAt(0, 0, 0); estudio.add(m);
      };
      tira(6, 1.2, 0, 6, 0, [2.2, 1.6, 1.0]);
      tira(1, 6, -6, 2, 2, [1.2, 0.9, 0.6]);
      tira(1, 6, 6, 2, -2, [0.6, 0.5, 0.4]);
      tira(4, 4, 0, 3, 7, [0.5, 0.4, 0.3]);
      const pmrem = new THREE.PMREMGenerator(renderer);
      const envTex = pmrem.fromScene(estudio, 0.04).texture;
      scene.environment = envTex;
      scene.environmentIntensity = 0.4;

      const desechables: { dispose: () => void }[] = [];
      const guardar = <T extends { dispose: () => void }>(x: T) => { desechables.push(x); return x; };

      // ---------- la mesa: madera oscura con veta, hecha en un canvas ----------
      const veta = document.createElement("canvas");
      veta.width = 1024; veta.height = 1024;
      {
        const g = veta.getContext("2d")!;
        g.fillStyle = "#1a110b"; g.fillRect(0, 0, 1024, 1024);
        for (let i = 0; i < 260; i++) {
          const y0 = Math.random() * 1024, a = 2 + Math.random() * 10, f = 0.002 + Math.random() * 0.006, ph = Math.random() * 6;
          g.strokeStyle = `rgba(${Math.random() < 0.5 ? "60,38,22" : "8,5,3"},${0.12 + Math.random() * 0.3})`;
          g.lineWidth = 0.6 + Math.random() * 2.4;
          g.beginPath();
          for (let x = 0; x <= 1024; x += 8) g.lineTo(x, y0 + Math.sin(x * f + ph) * a + Math.sin(x * f * 3.1) * a * 0.3);
          g.stroke();
        }
        for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(0,0,0,${Math.random() * 0.12})`; g.fillRect(Math.random() * 1024, Math.random() * 1024, 2, 1); }
      }
      const vetaTex = guardar(new THREE.CanvasTexture(veta));
      vetaTex.colorSpace = THREE.SRGBColorSpace;
      vetaTex.wrapS = vetaTex.wrapT = THREE.RepeatWrapping;
      vetaTex.repeat.set(2, 1.4);
      vetaTex.anisotropy = 8;
      const mesa = new THREE.Mesh(
        guardar(new THREE.BoxGeometry(14, 0.3, 9)),
        guardar(new THREE.MeshPhysicalMaterial({ map: vetaTex, roughness: 0.55, clearcoat: 0.35, clearcoatRoughness: 0.4 }))
      );
      mesa.position.y = -0.15;
      mesa.receiveShadow = true;
      scene.add(mesa);

      // ---------- objetos ----------
      const objetos: Record<ObjetoMesa, InstanceType<typeof THREE.Group>> = {
        manifiesto: new THREE.Group(), ofrenda: new THREE.Group(), caja: new THREE.Group(), pluma: new THREE.Group(),
      };
      const sombra = (o: Object3D) => o.traverse((m) => { if ((m as Mesh).isMesh) { (m as Mesh).castShadow = !m.userData.sinSombra; (m as Mesh).receiveShadow = true; } });

      const logo = await cargarImagen("/genesis/sakram-logo-blanco.svg");
      if (cancelled) { renderer.dispose(); cv.remove(); return; }

      // El manifiesto: una hoja con el texto real, un poco curvada, con el sello rojo encima
      {
        const c = document.createElement("canvas");
        c.width = 1440; c.height = 2000;
        const g = c.getContext("2d")!;
        const grad = g.createRadialGradient(720, 960, 240, 720, 1000, 1440);
        grad.addColorStop(0, "#efe9dc"); grad.addColorStop(1, "#c4baa6");
        g.fillStyle = grad; g.fillRect(0, 0, 1440, 2000);
        for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(90,70,40,${Math.random() * 0.05})`; g.fillRect(Math.random() * 1440, Math.random() * 2000, 3, 3); }
        g.fillStyle = "#1a1612";
        g.textAlign = "center";
        const lineas = manifiesto.split("\n");
        g.font = "700 74px Georgia, 'Times New Roman', serif";
        g.fillText(lineas[0] ?? "", 720, 230, 1300);
        g.font = "54px Georgia, 'Times New Roman', serif";
        let y = 370;
        lineas.slice(1).forEach((l) => { if (l) g.fillText(l, 720, y, 1300); y += l ? 76 : 36; });
        g.strokeStyle = "rgba(28,24,20,0.6)"; g.lineWidth = 3;
        g.beginPath(); g.moveTo(440, 1890); g.lineTo(1000, 1890); g.stroke();
        const t = guardar(new THREE.CanvasTexture(c));
        t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
        const geo = guardar(new THREE.PlaneGeometry(1.15, 1.6, 24, 24));
        const p = geo.attributes.position;
        for (let i = 0; i < p.count; i++) {
          const x = p.getX(i), yy = p.getY(i);
          p.setZ(i, Math.pow(Math.abs(x) / 0.575, 3) * 0.035 + Math.pow(Math.max(0, yy - 0.6) / 0.2, 2) * 0.03);
        }
        geo.computeVertexNormals();
        const hoja = new THREE.Mesh(geo, guardar(new THREE.MeshStandardMaterial({ map: t, roughness: 0.92, side: THREE.DoubleSide })));
        hoja.rotation.x = -Math.PI / 2;
        hoja.position.y = 0.004;
        const sello = new THREE.Mesh(
          guardar(new THREE.CylinderGeometry(0.12, 0.13, 0.035, 40)),
          guardar(new THREE.MeshPhysicalMaterial({ color: 0x420505, roughness: 0.55, clearcoat: 0.15, clearcoatRoughness: 0.5 }))
        );
        sello.position.set(0.4, 0.02, 0.68);
        objetos.manifiesto.add(hoja, sello);
        if (logo) {
          // el logo 2D en relieve sobre la cera del sello
          const bc = document.createElement("canvas");
          bc.width = bc.height = 256;
          const bg = bc.getContext("2d")!;
          bg.fillStyle = "#000"; bg.fillRect(0, 0, 256, 256);
          bg.filter = "blur(1.5px)";
          bg.drawImage(logo, 52, 52, 152, 152 * (1415 / 1440));
          const relieve = guardar(new THREE.CanvasTexture(bc));
          const cara = new THREE.Mesh(
            guardar(new THREE.CircleGeometry(0.1, 48)),
            guardar(new THREE.MeshPhysicalMaterial({ color: 0x420505, roughness: 0.5, clearcoat: 0.2, clearcoatRoughness: 0.4, bumpMap: relieve, bumpScale: 4 }))
          );
          cara.rotation.x = -Math.PI / 2;
          cara.position.set(sello.position.x, sello.position.y + 0.0185, sello.position.z);
          cara.userData.sinSombra = true;
          objetos.manifiesto.add(cara);
        }
        objetos.manifiesto.rotation.y = 0.12;
        objetos.manifiesto.userData.giro = 0.12;
      }

      // La ofrenda: GENESIS, la foto real de la camiseta, extendida sobre la mesa
      {
        const t = await new THREE.TextureLoader().loadAsync("/genesis/genesis-front-cut.webp").catch(() => null);
        if (cancelled) { renderer.dispose(); cv.remove(); return; }
        if (t) {
          guardar(t);
          t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
          // Volumen de tela: la silueta de la foto se convierte en un relieve suave (más alto en el
          // centro, que baja hasta la mesa en los bordes), con pliegues y arrugas.
          const N = 96;
          const mc = document.createElement("canvas");
          mc.width = mc.height = N;
          const mg = mc.getContext("2d", { willReadFrequently: true })!;
          mg.filter = "blur(4px)";
          mg.drawImage(t.image as CanvasImageSource, 0, 0, N, N);
          const alfa = mg.getImageData(0, 0, N, N).data;
          const muestra = (u: number, v: number) => {
            const x = Math.min(N - 1, Math.max(0, u * (N - 1))), y = Math.min(N - 1, Math.max(0, (1 - v) * (N - 1)));
            const x0 = Math.floor(x), y0 = Math.floor(y), x1 = Math.min(N - 1, x0 + 1), y1 = Math.min(N - 1, y0 + 1), fx = x - x0, fy = y - y0;
            const A = (xx: number, yy: number) => alfa[(yy * N + xx) * 4 + 3] / 255;
            return (A(x0, y0) * (1 - fx) + A(x1, y0) * fx) * (1 - fy) + (A(x0, y1) * (1 - fx) + A(x1, y1) * fx) * fy;
          };
          const geo = guardar(new THREE.PlaneGeometry(1.9, 1.9, 150, 150));
          const p = geo.attributes.position, uv = geo.attributes.uv;
          for (let i = 0; i < p.count; i++) {
            const u = uv.getX(i), v = uv.getY(i);
            const b = Math.max(0, muestra(u, v) - 0.42) / 0.58;
            const cuerpo = Math.pow(b, 0.6) * 0.055;
            const pliegues = b * (0.014 * Math.sin(u * 10.5 + v * 3.2) + 0.009 * Math.sin(v * 15.0 - u * 4.0) + 0.006 * Math.sin((u + v) * 31.0));
            const arruga = b * 0.012 * Math.exp(-Math.pow((v - 0.36 - 0.05 * Math.sin(u * 8)) * 18, 2)); // una arruga cruzando abajo
            p.setZ(i, cuerpo + pliegues + arruga);
          }
          geo.computeVertexNormals();
          // textura fina de algodón para el relieve
          const tc = document.createElement("canvas");
          tc.width = tc.height = 256;
          const tg = tc.getContext("2d")!;
          tg.fillStyle = "#808080"; tg.fillRect(0, 0, 256, 256);
          for (let y = 0; y < 256; y += 2) { tg.fillStyle = `rgba(255,255,255,${0.05 + Math.random() * 0.05})`; tg.fillRect(0, y, 256, 1); }
          for (let x = 0; x < 256; x += 2) { tg.fillStyle = `rgba(0,0,0,${0.04 + Math.random() * 0.05})`; tg.fillRect(x, 0, 1, 256); }
          for (let i = 0; i < 3000; i++) { tg.fillStyle = `rgba(${Math.random() < 0.5 ? "0,0,0" : "255,255,255"},${Math.random() * 0.12})`; tg.fillRect(Math.random() * 256, Math.random() * 256, 1, 1); }
          const tejido = guardar(new THREE.CanvasTexture(tc));
          tejido.wrapS = tejido.wrapT = THREE.RepeatWrapping;
          tejido.repeat.set(10, 10);
          const tela = guardar(new THREE.MeshPhysicalMaterial({
            map: t, alphaTest: 0.5, roughness: 0.96, side: THREE.DoubleSide,
            sheen: 0.8, sheenRoughness: 0.7, sheenColor: new THREE.Color(0x5a5a5a),
            bumpMap: tejido, bumpScale: 0.35,
          }));
          const tee = new THREE.Mesh(geo, tela);
          tee.rotation.x = -Math.PI / 2;
          tee.position.y = 0.002;
          tee.castShadow = true;
          tee.receiveShadow = true;
          tee.customDepthMaterial = guardar(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: t, alphaTest: 0.5 }));
          tee.customDistanceMaterial = guardar(new THREE.MeshDistanceMaterial({ map: t, alphaTest: 0.5 }));
          objetos.ofrenda.add(tee);
        }
        objetos.ofrenda.rotation.y = -0.18;
      }

      // La caja: negra, mate, con el logo en cromo encima
      const cromo = guardar(new THREE.MeshPhysicalMaterial({ color: 0xf2f2f0, metalness: 1, roughness: 0.18, clearcoat: 0.4 }));
      const tapaGiro = new THREE.Group();
      {
        const negro = guardar(new THREE.MeshPhysicalMaterial({ color: 0x0b0b0b, roughness: 0.62, clearcoat: 0.15, clearcoatRoughness: 0.6 }));
        const interior = guardar(new THREE.MeshStandardMaterial({ color: 0x161616, roughness: 0.9 }));
        const W = 1.25, H = 0.34, D = 0.95, g = 0.03;
        const pared = (w: number, h: number, d: number, x: number, y: number, z: number) => {
          const m = new THREE.Mesh(guardar(new THREE.BoxGeometry(w, h, d)), [negro, negro, interior, negro, negro, negro]);
          m.position.set(x, y, z); objetos.caja.add(m); return m;
        };
        pared(W, g, D, 0, g / 2, 0);
        pared(W, H, g, 0, H / 2, D / 2 - g / 2);
        pared(W, H, g, 0, H / 2, -D / 2 + g / 2);
        pared(g, H, D - 2 * g, W / 2 - g / 2, H / 2, 0);
        pared(g, H, D - 2 * g, -W / 2 + g / 2, H / 2, 0);
        // la tapa gira desde el borde de atrás
        tapaGiro.position.set(0, 0.46, -0.495);
        const tapa = new THREE.Mesh(guardar(new THREE.BoxGeometry(1.29, 0.12, 0.99)), negro);
        tapa.position.set(0, -0.06, 0.495);
        tapaGiro.add(tapa);
        objetos.caja.add(tapaGiro);
        objetos.caja.rotation.y = -0.22;

        if (logo) {
          // logo 2D estampado en la tapa (como hot stamping plateado)
          const lc = document.createElement("canvas");
          lc.width = lc.height = 512;
          const lg = lc.getContext("2d")!;
          lg.fillStyle = "#000"; lg.fillRect(0, 0, 512, 512);
          lg.drawImage(logo, 36, 36, 440, 440 * (1415 / 1440));
          const mascara = guardar(new THREE.CanvasTexture(lc));
          const sello2d = new THREE.Mesh(
            guardar(new THREE.PlaneGeometry(0.5, 0.5)),
            guardar(new THREE.MeshPhysicalMaterial({ color: 0xd9d9d4, metalness: 0.9, roughness: 0.28, alphaMap: mascara, alphaTest: 0.5, transparent: false }))
          );
          sello2d.rotation.x = -Math.PI / 2;
          sello2d.userData.sinSombra = true;
          sello2d.position.set(0, 0.0015, 0.495);
          tapaGiro.add(sello2d);

          // adentro: papel de seda negro y la carta con el logo
          const seda = guardar(new THREE.PlaneGeometry(W - 2 * g, D - 2 * g, 40, 30));
          const sp = seda.attributes.position;
          for (let i = 0; i < sp.count; i++) {
            const x = sp.getX(i), y = sp.getY(i);
            sp.setZ(i, 0.01 * Math.sin(x * 13 + y * 5) + 0.008 * Math.sin(y * 19 - x * 7) + 0.006 * Math.sin((x - y) * 31));
          }
          seda.computeVertexNormals();
          const papelSeda = new THREE.Mesh(seda, guardar(new THREE.MeshPhysicalMaterial({ color: 0x0d0d0d, roughness: 0.45, sheen: 0.6, sheenColor: new THREE.Color(0x333333) })));
          papelSeda.rotation.x = -Math.PI / 2;
          papelSeda.position.y = 0.24;
          const cc = document.createElement("canvas");
          cc.width = 900; cc.height = 600;
          const cg = cc.getContext("2d")!;
          cg.fillStyle = "#ebe5d7"; cg.fillRect(0, 0, 900, 600);
          for (let i = 0; i < 2500; i++) { cg.fillStyle = `rgba(90,70,40,${Math.random() * 0.05})`; cg.fillRect(Math.random() * 900, Math.random() * 600, 2, 2); }
          const lt = document.createElement("canvas");
          lt.width = lt.height = 260;
          const ltg = lt.getContext("2d")!;
          ltg.drawImage(logo, 0, 0, 260, 260 * (1415 / 1440));
          ltg.globalCompositeOperation = "source-in";
          ltg.fillStyle = "#1a1612"; ltg.fillRect(0, 0, 260, 260);
          cg.drawImage(lt, 320, 90, 260, 260);
          cg.fillStyle = "#1a1612"; cg.textAlign = "center";
          cg.font = "italic 44px Georgia, 'Times New Roman', serif";
          cg.fillText("We are the promise.", 450, 450);
          cg.font = "26px Georgia, 'Times New Roman', serif";
          cg.fillText("N.º ___ / 050", 450, 510);
          const cartaTex = guardar(new THREE.CanvasTexture(cc));
          cartaTex.colorSpace = THREE.SRGBColorSpace; cartaTex.anisotropy = 8;
          const carta = new THREE.Mesh(guardar(new THREE.PlaneGeometry(0.66, 0.44)), guardar(new THREE.MeshStandardMaterial({ map: cartaTex, roughness: 0.9 })));
          carta.rotation.set(-Math.PI / 2, 0, 0.12);
          carta.position.set(0.05, 0.262, 0.04);
          objetos.caja.add(papelSeda, carta);
        }
      }

      // La pluma: estilográfica negra con punta de metal, junto a un tintero
      {
        const laca = guardar(new THREE.MeshPhysicalMaterial({ color: 0x080808, roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.08 }));
        const pluma = new THREE.Group();
        const cuerpo = new THREE.Mesh(guardar(new THREE.CylinderGeometry(0.045, 0.04, 1.05, 32)), laca);
        const capuchon = new THREE.Mesh(guardar(new THREE.CylinderGeometry(0.05, 0.05, 0.08, 32)), cromo);
        capuchon.position.y = 0.2;
        const cono = new THREE.Mesh(guardar(new THREE.ConeGeometry(0.04, 0.2, 32)), cromo);
        cono.position.y = -0.62; cono.rotation.x = Math.PI;
        const tope = new THREE.Mesh(guardar(new THREE.SphereGeometry(0.045, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2)), laca);
        tope.position.y = 0.525;
        pluma.add(cuerpo, capuchon, cono, tope);
        pluma.rotation.set(Math.PI / 2, 0, 0.9);
        pluma.position.set(-0.05, 0.045, 0.05);
        const vidrio = guardar(new THREE.MeshPhysicalMaterial({ color: 0x111111, roughness: 0.05, metalness: 0, clearcoat: 1, transmission: 0, opacity: 1 }));
        const tintero = new THREE.Mesh(guardar(new THREE.CylinderGeometry(0.2, 0.22, 0.26, 40)), vidrio);
        tintero.position.set(0.48, 0.13, -0.32);
        const tapa = new THREE.Mesh(guardar(new THREE.CylinderGeometry(0.09, 0.09, 0.08, 32)), cromo);
        tapa.position.set(0.48, 0.3, -0.32);
        objetos.pluma.add(pluma, tintero, tapa);
      }

      Object.values(objetos).forEach((o) => { sombra(o); scene.add(o); });
      // los objetos de cartón y papel no proyectan sombras raras sobre sí mismos
      objetos.manifiesto.traverse((m) => { if ((m as Mesh).isMesh) (m as Mesh).receiveShadow = false; });

      // ---------- la vela ----------
      const vela = new THREE.Group();
      const cera = new THREE.Mesh(guardar(new THREE.CylinderGeometry(0.13, 0.14, 0.55, 40)), guardar(new THREE.MeshPhysicalMaterial({ color: 0xe9dfcb, roughness: 0.55, sheen: 0.4, emissive: 0x2a1708, emissiveIntensity: 0.6 })));
      cera.position.y = 0.275;
      const platillo = new THREE.Mesh(guardar(new THREE.CylinderGeometry(0.26, 0.28, 0.03, 40)), cromo);
      platillo.position.y = 0.015;
      const mecha = new THREE.Mesh(guardar(new THREE.CylinderGeometry(0.006, 0.006, 0.05, 6)), guardar(new THREE.MeshBasicMaterial({ color: 0x111111 })));
      mecha.position.y = 0.575;
      vela.add(cera, platillo, mecha);
      sombra(vela);
      cera.castShadow = false;
      // llama: un brillo aditivo en un sprite
      const brillo = document.createElement("canvas");
      brillo.width = brillo.height = 128;
      {
        const g = brillo.getContext("2d")!;
        const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
        r.addColorStop(0, "rgba(255,240,210,1)"); r.addColorStop(0.18, "rgba(255,190,110,0.85)"); r.addColorStop(0.45, "rgba(255,120,40,0.25)"); r.addColorStop(1, "rgba(255,90,20,0)");
        g.fillStyle = r; g.fillRect(0, 0, 128, 128);
      }
      const brilloTex = guardar(new THREE.CanvasTexture(brillo));
      const llama = new THREE.Sprite(guardar(new THREE.SpriteMaterial({ map: brilloTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })));
      llama.scale.set(0.11, 0.24, 1);
      llama.position.y = 0.67;
      const halo = new THREE.Sprite(guardar(new THREE.SpriteMaterial({ map: brilloTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.35 })));
      halo.scale.set(0.9, 0.9, 1);
      halo.position.y = 0.66;
      vela.add(llama, halo);
      scene.add(vela);

      const luzVela = new THREE.PointLight(0xffa457, 0, 10, 2);
      luzVela.position.set(0, 0.78, 0);
      luzVela.castShadow = true;
      luzVela.shadow.mapSize.set(tactil ? 512 : 1024, tactil ? 512 : 1024);
      luzVela.shadow.radius = 6;
      luzVela.shadow.bias = -0.002;
      luzVela.shadow.camera.near = 0.05;
      scene.add(luzVela);

      // tu luz: sigue el cursor sobre la mesa
      const luzMano = new THREE.PointLight(0xffd2a0, 0, 5.5, 2);
      luzMano.position.set(-1, 1.3, 0.5);
      scene.add(luzMano);
      const luzRelleno = new THREE.HemisphereLight(0x5a4430, 0x000000, 0.25);
      scene.add(luzRelleno);

      // polvo suspendido en la luz
      const N = tactil ? 180 : 320;
      const pos = new Float32Array(N * 3), fase = new Float32Array(N);
      for (let i = 0; i < N; i++) { pos[i * 3] = (Math.random() - 0.5) * 6; pos[i * 3 + 1] = Math.random() * 2.4; pos[i * 3 + 2] = (Math.random() - 0.5) * 4.5; fase[i] = Math.random() * 6.28; }
      const polvoGeo = guardar(new THREE.BufferGeometry());
      polvoGeo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
      const polvo = new THREE.Points(polvoGeo, guardar(new THREE.PointsMaterial({ map: brilloTex, size: 0.035, color: 0xffd9a8, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending })));
      scene.add(polvo);

      // ---------- distribución según la pantalla ----------
      const ancla: Record<ObjetoMesa, InstanceType<typeof THREE.Vector3>> = {
        manifiesto: new THREE.Vector3(), ofrenda: new THREE.Vector3(), caja: new THREE.Vector3(), pluma: new THREE.Vector3(),
      };
      const fondo: Record<ObjetoMesa, number> = { manifiesto: 1.3, ofrenda: 1.08, caja: 0.95, pluma: 0.85 };
      const altura: Record<ObjetoMesa, number> = { manifiesto: 0.05, ofrenda: 0.05, caja: 0.46, pluma: 0.3 };
      const centro = new THREE.Vector3(0, 0, 0.1);
      const objetivo = centro.clone();
      const ELEV = Math.asin(0.86), ELEV0 = 0.42, AZ0 = -0.55;
      let dist = 7;
      const colocar = (vertical: boolean) => {
        const L: Record<ObjetoMesa, [number, number]> = vertical
          ? { manifiesto: [-0.72, -1.55], ofrenda: [0.68, -1.45], caja: [-0.7, 1.35], pluma: [0.72, 1.45] }
          : { manifiesto: [-1.75, -0.8], ofrenda: [1.75, -0.8], caja: [-1.6, 1.2], pluma: [1.65, 1.2] };
        const esc = vertical ? 0.76 : 0.8;
        (Object.keys(L) as ObjetoMesa[]).forEach((k) => {
          objetos[k].position.set(L[k][0], 0, L[k][1]);
          objetos[k].scale.setScalar(k === "ofrenda" ? esc * 0.95 : esc);
          ancla[k].set(L[k][0], altura[k] * esc, L[k][1] - fondo[k] * esc);
        });
      };

      const fit = () => {
        const w = el.clientWidth || 1, h = el.clientHeight || 1;
        renderer.setSize(w, h, false);
        camera.aspect = w / h;
        const vertical = w / h < 0.9;
        colocar(vertical);
        // distancia para que quepa el rectángulo de la mesa con los objetos
        const halfW = vertical ? 1.35 : 2.7, halfH = vertical ? 2.35 : 2.1;
        const v = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
        dist = Math.max(halfH / v * 0.92, halfW / (v * camera.aspect)) + 0.6;
        const niebla = scene.fog as InstanceType<typeof THREE.Fog>;
        niebla.near = dist + 0.5; niebla.far = dist + 7;
        camera.updateProjectionMatrix();
      };
      const ro = new ResizeObserver(fit); ro.observe(el); fit();

      // ---------- interacción ----------
      const ray = new THREE.Raycaster();
      const ndc = new THREE.Vector2(9, 9);
      const plano = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
      const punto = new THREE.Vector3();
      const manoObj = new THREE.Vector3(-1, 1.3, 0.5);
      let ultimoToque = -1e9;
      let hover: ObjetoMesa | null = null;
      const parallax = { x: 0, y: 0, tx: 0, ty: 0 };

      const tocado = (cx: number, cy: number): ObjetoMesa | null => {
        const r = cv.getBoundingClientRect();
        ndc.set(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
        ray.setFromCamera(ndc, camera);
        if (ray.ray.intersectPlane(plano, punto)) manoObj.set(punto.x, 1.25, punto.z);
        for (const k of Object.keys(objetos) as ObjetoMesa[]) {
          if (ray.intersectObject(objetos[k], true).length) return k;
        }
        return null;
      };
      const setHover = (k: ObjetoMesa | null) => {
        if (k === hover) return;
        hover = k;
        cv.style.cursor = k ? "pointer" : "";
        cb.current.onHover(k);
      };
      const mover = (e: PointerEvent) => {
        const r = cv.getBoundingClientRect();
        parallax.tx = ((e.clientX - r.left) / r.width - 0.5);
        parallax.ty = ((e.clientY - r.top) / r.height - 0.5);
        const k = tocado(e.clientX, e.clientY);
        if (e.pointerType === "mouse" && !foco.meta) setHover(k);
        else ultimoToque = performance.now();
      };
      // enfoque: la cámara se acerca al objeto elegido y después se abre lo que corresponde
      const foco = { k: null as ObjetoMesa | null, a: 0, meta: 0, aviso: 0 };
      const enfocar = (k: ObjetoMesa) => {
        if (foco.k && foco.meta === 1) return;
        foco.k = k; foco.meta = 1; foco.aviso = performance.now() + (reduce ? 0 : 900);
        setHover(null);
      };
      const volver = () => { foco.meta = 0; foco.aviso = 0; };
      control.current = { enfocar, volver };
      // solo cuenta como toque si empezó y terminó sobre la escena, casi en el mismo punto
      let bajada: { x: number; y: number; id: number } | null = null;
      const presionar = (e: PointerEvent) => { bajada = { x: e.clientX, y: e.clientY, id: e.pointerId }; };
      const clic = (e: PointerEvent) => {
        ultimoToque = performance.now();
        const b = bajada; bajada = null;
        if (!b || b.id !== e.pointerId || Math.hypot(e.clientX - b.x, e.clientY - b.y) > 10) return;
        const k = tocado(e.clientX, e.clientY);
        if (k) enfocar(k);
      };
      const salir = () => { setHover(null); parallax.tx = parallax.ty = 0; };
      cv.addEventListener("pointermove", mover);
      cv.addEventListener("pointerdown", presionar);
      cv.addEventListener("pointerup", clic);
      cv.addEventListener("pointerleave", salir);

      // ---------- bucle ----------
      let visible = true;
      const io = new IntersectionObserver(([en]) => { visible = en.isIntersecting; }); io.observe(el);
      const v3 = new THREE.Vector3();
      const levante: Record<ObjetoMesa, number> = { manifiesto: 0, ofrenda: 0, caja: 0, pluma: 0 };
      let raf = 0, t0 = performance.now(), t = 0, intro = reduce ? 1 : 0, avisado = false, inicio = -1;
      const expo = (x: number) => (x >= 1 ? 1 : 1 - Math.pow(2, -10 * x));
      const posBase = new THREE.Vector3(), posFoco = new THREE.Vector3(), miraFoco = new THREE.Vector3();
      let abre = 0, lee = 0;

      const frame = (now: number) => {
        raf = requestAnimationFrame(frame);
        if (!visible || document.hidden) { t0 = now; return; }
        const dt = Math.min(50, now - t0) / 1000; t0 = now; t += dt;
        if (inicio < 0) inicio = now;
        if (!reduce) intro = Math.min(1, (now - inicio) / 3400);
        const e = expo(intro);
        const luz = expo(Math.min(1, Math.max(0, (now - inicio - 350) / 1600)));

        // cámara: entra desde un ángulo bajo, gira y sube hasta mirar la mesa desde arriba;
        // luego respira despacio y sigue un poco al cursor. Al elegir un objeto se acerca a él.
        parallax.x += (parallax.tx - parallax.x) * Math.min(1, dt * 2.5);
        parallax.y += (parallax.ty - parallax.y) * Math.min(1, dt * 2.5);
        foco.a += (foco.meta - foco.a) * Math.min(1, dt * (foco.meta ? 3.2 : 2.6));
        if (foco.aviso && now >= foco.aviso && foco.k) { foco.aviso = 0; cb.current.onElegir(foco.k); }
        const fa = foco.a * foco.a * (3 - 2 * foco.a);
        // pose normal
        const elev = ELEV0 + (ELEV - ELEV0) * e;
        const az = AZ0 * (1 - e) + (reduce ? 0 : Math.sin(t * 0.21) * 0.02);
        const d = dist * (1 + (1 - e) * 0.35) * (1 + (reduce ? 0 : Math.sin(t * 0.33) * 0.008));
        posBase.set(Math.sin(az) * Math.cos(elev) * d, Math.sin(elev) * d, Math.cos(az) * Math.cos(elev) * d).add(centro);
        posBase.x += parallax.x * 0.45;
        posBase.z += parallax.y * 0.25;
        // pose de enfoque
        if (foco.k) {
          const o = objetos[foco.k].position, vertical = camera.aspect < 0.9, esc = objetos[foco.k].scale.x;
          const v = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
          let fe = ELEV + 0.12, fd = dist * 0.45;
          miraFoco.set(o.x, 0, o.z);
          if (foco.k === "manifiesto") {
            // la hoja llena la pantalla, vista desde arriba, para leerla
            const hw = (1.15 * esc) / 2, hh = (1.6 * esc) / 2;
            fe = 1.42;
            fd = Math.max(hh / v, hw / (v * camera.aspect)) * (vertical ? 1.24 : 1.14) + 0.35;
            miraFoco.set(o.x, 0.35, o.z + hh * (vertical ? 0.16 : 0.05));
          } else if (foco.k === "caja") {
            fe = 1.08; fd = dist * (vertical ? 0.5 : 0.42);
            miraFoco.set(o.x, 0.2, o.z + (vertical ? 0.42 : 0.12));
          }
          posFoco.set(0, Math.sin(fe) * fd, Math.cos(fe) * fd).add(miraFoco);
          camera.position.lerpVectors(posBase, posFoco, fa);
          objetivo.lerpVectors(centro, miraFoco, fa);
        } else {
          camera.position.copy(posBase);
          objetivo.copy(centro);
        }
        camera.lookAt(objetivo);

        // la caja se abre cuando la cámara ya está cerca; la hoja sube hacia ti para leerla
        abre += ((foco.k === "caja" && foco.meta && foco.a > 0.45 ? 1 : 0) - abre) * Math.min(1, dt * (abre < 0.5 ? 2.4 : 3));
        const ab = abre * abre * (3 - 2 * abre);
        tapaGiro.rotation.x = -1.95 * ab;
        tapaGiro.position.y = 0.46 + Math.sin(ab * Math.PI) * 0.02;
        lee += ((foco.k === "manifiesto" && foco.meta ? 1 : 0) - lee) * Math.min(1, dt * 3);
        const le = lee * lee * (3 - 2 * lee);

        // la vela se enciende y titila
        const titila = reduce ? 1 : 1 + Math.sin(t * 11) * 0.05 + Math.sin(t * 23.3) * 0.04 + (Math.random() - 0.5) * 0.08;
        luzVela.intensity = 24 * luz * titila;
        llama.scale.set(0.11 * (0.9 + titila * 0.1) * Math.min(1, luz * 3), 0.24 * titila * Math.min(1, luz * 2), 1);
        llama.position.x = reduce ? 0 : Math.sin(t * 3.1) * 0.006;
        (halo.material as InstanceType<typeof THREE.SpriteMaterial>).opacity = 0.32 * luz * titila;

        // tu luz
        if (tactil && now - ultimoToque > 2600 && !reduce) {
          const k = (t * 0.11) % 1, vertical = camera.aspect < 0.9;
          manoObj.set(Math.sin(k * Math.PI * 2) * (vertical ? 0.9 : 2.0), 1.25, Math.sin(k * Math.PI * 4) * (vertical ? 1.5 : 0.9));
        }
        if (foco.k && foco.meta) {
          const o = objetos[foco.k].position;
          manoObj.set(o.x + 0.2, foco.k === "manifiesto" ? 1.9 : 1.5, o.z + 0.5);
        }
        luzMano.position.lerp(manoObj, Math.min(1, dt * 4));
        luzMano.intensity = 9 * luz * (1 + le * 0.8 + ab * 0.3);

        // objetos: el que tiene el cursor encima se levanta un poco
        (Object.keys(objetos) as ObjetoMesa[]).forEach((k) => {
          const meta = hover === k || (foco.k === k && foco.meta) ? 1 : 0;
          levante[k] += (meta - levante[k]) * Math.min(1, dt * 7);
          const lv = levante[k] * levante[k] * (3 - 2 * levante[k]);
          const sube = k === "manifiesto" ? le * 0.3 : 0;
          objetos[k].position.y = lv * (k === "caja" ? 0.03 : 0.08) * (1 - (k === "manifiesto" ? le : 0)) + sube;
          objetos[k].rotation.z = lv * 0.035 * (1 - (k === "manifiesto" ? le : 0)) * (k === "caja" ? 0.3 : 1);
          if (k === "manifiesto") objetos[k].rotation.y = (objetos[k].userData.giro as number) * (1 - le);
          // etiqueta HTML sobre el objeto
          const lab = etiquetas.current?.[k];
          if (lab) {
            v3.copy(ancla[k]); v3.y += lv * 0.08; v3.project(camera);
            const x = (v3.x * 0.5 + 0.5) * el.clientWidth, y = (-v3.y * 0.5 + 0.5) * el.clientHeight;
            lab.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
          }
        });

        // polvo
        if (!reduce) {
          const a = polvoGeo.attributes.position as InstanceType<typeof THREE.BufferAttribute>;
          for (let i = 0; i < N; i++) {
            let y = a.getY(i) + dt * 0.04;
            if (y > 2.4) y = 0;
            a.setY(i, y);
            a.setX(i, a.getX(i) + Math.sin(t * 0.3 + fase[i]) * dt * 0.02);
          }
          a.needsUpdate = true;
        }

        renderer.render(scene, camera);
        if (!avisado) { avisado = true; cb.current.onListo(); }
      };
      raf = requestAnimationFrame(frame);

      dispose = () => {
        cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); control.current = null;
        cv.removeEventListener("pointermove", mover);
        cv.removeEventListener("pointerup", clic);
        cv.removeEventListener("pointerdown", presionar);
        cv.removeEventListener("pointerleave", salir);
        desechables.forEach((x) => x.dispose());
        envTex.dispose(); pmrem.dispose(); renderer.dispose(); cv.remove();
      };
    })().catch(() => cb.current.onFalla());

    return () => { cancelled = true; dispose(); };
  }, [etiquetas, manifiesto, control]);

  return <div ref={host} className="mesa3d" aria-hidden="true" />;
}
