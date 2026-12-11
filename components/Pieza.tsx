"use client";

import { useEffect, useRef, useState } from "react";
import { DROP, TALLAS, pad3, precioTexto, type Fase } from "@/lib/drop";
import type { Escena } from "./Experience";
import type { Sonido } from "./useSonido";
import TeeViewer from "./TeeViewer";
import Registro from "./Registro";
import Foto from "./Foto";
import Pie from "./Pie";
import { BotonSonido, IconoVolver } from "./Iconos";

const FRASE = "After the darkness, the sacred pact shall rise again.";
const FICHA = [
  { t: "Cuello grueso", d: "Doble costura. Vuelve a su forma." },
  { t: "Serigrafía", d: "Tinta blanca que aguanta las lavadas." },
  { t: "001 a 050", d: "Tu número en la etiqueta. No se reedita." },
  { t: "Un mensaje adentro", d: "Solo lo encuentra quien la usa." },
  { t: "Corte boxy", d: "Hombro caído, largo corto. También en crop." },
];

const quieto = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const limitar = (v: number) => Math.min(1, Math.max(0, v));

// Cuánto se ha recorrido una sección alta (0 al entrar arriba, 1 al salir). Un solo rAF por sección.
function useRecorrido(ref: React.RefObject<HTMLElement | null>, alCambiar: (p: number) => void) {
  const cb = useRef(alCambiar);
  cb.current = alCambiar;
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let raf = 0;
    const medir = () => {
      raf = 0;
      const r = el.getBoundingClientRect();
      const total = r.height - window.innerHeight;
      cb.current(total > 0 ? limitar(-r.top / total) : 0);
    };
    const pedir = () => { if (!raf) raf = requestAnimationFrame(medir); };
    medir();
    window.addEventListener("scroll", pedir, { passive: true });
    window.addEventListener("resize", pedir);
    return () => { window.removeEventListener("scroll", pedir); window.removeEventListener("resize", pedir); cancelAnimationFrame(raf); };
  }, [ref]);
}

export default function Pieza({ fase, sonido, ir }: { fase: Fase; sonido: Sonido; ir: (e: Escena, ancla?: string) => void }) {
  const cta = fase === "lista" ? "Entrar a la lista" : fase === "preventa" ? "Firmar" : "Sealed";
  const [corte, setCorte] = useState<string>("tee");
  const [barra, setBarra] = useState(false);
  const raiz = useRef<HTMLDivElement>(null);

  // Lo que entra en pantalla aparece una sola vez.
  useEffect(() => {
    const el = raiz.current;
    if (!el) return;
    const items = el.querySelectorAll<HTMLElement>("[data-aparece]");
    if (quieto() || !("IntersectionObserver" in window)) { items.forEach((i) => i.classList.add("visto")); return; }
    const io = new IntersectionObserver(
      (entradas) => entradas.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("visto"); io.unobserve(e.target); } }),
      { rootMargin: "0px 0px -12% 0px" }
    );
    items.forEach((i) => io.observe(i));
    return () => io.disconnect();
  }, []);

  // La barra de compra aparece cuando el hero ya salió.
  useEffect(() => {
    const ver = () => setBarra(window.scrollY > window.innerHeight * 0.75);
    ver();
    window.addEventListener("scroll", ver, { passive: true });
    return () => window.removeEventListener("scroll", ver);
  }, []);

  const elegir = (id: string) => {
    setCorte(id);
    document.getElementById("registro")?.scrollIntoView({ behavior: quieto() ? "auto" : "smooth" });
  };

  return (
    <div className="scene venta" ref={raiz}>
      <Hero sonido={sonido} volver={() => ir("cuarto")} />
      <Frase />
      <Prendas elegir={elegir} />
      <Lookbook />
      <Ficha />
      <Pruebas />
      <Registro fase={fase} corte={corte} setCorte={setCorte} />
      <Pie />

      <div className={`barra${barra ? " barra--ver" : ""}`} aria-hidden={!barra}>
        <div className="barra__inner">
          <p className="barra__info">
            <strong>{DROP.nombre}</strong>
            {DROP.precio != null && <span className="num">{precioTexto()}</span>}
          </p>
          <a className="boton boton--claro" href="#registro" tabIndex={barra ? 0 : -1}>{cta}</a>
        </div>
      </div>
    </div>
  );
}

/* ---------- 1 · Hero: la pieza flota delante de su nombre, con luz de vela ---------- */
function Hero({ sonido, volver }: { sonido: Sonido; volver: () => void }) {
  const ref = useRef<HTMLElement>(null);

  // El cursor inclina la escena (en celular se mece sola) y el scroll la aleja.
  useEffect(() => {
    const el = ref.current;
    if (!el || quieto()) return;
    let mx = 0, my = 0, x = 0, y = 0, raf = 0;
    const fino = window.matchMedia("(pointer: fine)").matches;
    const mover = (e: PointerEvent) => {
      mx = (e.clientX / window.innerWidth) * 2 - 1;
      my = (e.clientY / window.innerHeight) * 2 - 1;
    };
    const bucle = (t: number) => {
      if (!fino) { mx = Math.sin(t / 2600) * 0.35; my = Math.cos(t / 3400) * 0.25; }
      x += (mx - x) * 0.06;
      y += (my - y) * 0.06;
      const sp = limitar(window.scrollY / window.innerHeight);
      el.style.setProperty("--mx", x.toFixed(4));
      el.style.setProperty("--my", y.toFixed(4));
      el.style.setProperty("--sp", sp.toFixed(4));
      raf = requestAnimationFrame(bucle);
    };
    window.addEventListener("pointermove", mover, { passive: true });
    raf = requestAnimationFrame(bucle);
    return () => { window.removeEventListener("pointermove", mover); cancelAnimationFrame(raf); };
  }, []);

  return (
    <section className="h" ref={ref} aria-label="GENESIS">
      <div className="h__luz" aria-hidden="true" />
      <header className="h__top">
        <button type="button" className="icono-btn" onClick={volver} aria-label="Volver al cuarto"><IconoVolver /></button>
        <img className="h__logo" src="/genesis/sakram-logo-blanco.svg" alt="SAKRAM" width={36} height={36} />
        <BotonSonido on={sonido.activo} onClick={sonido.alternar} />
      </header>

      <div className="h__escena">
        <h1 className="h__titulo display" aria-label={DROP.nombre}>
          {DROP.nombre.split("").map((l, i) => (
            <span key={i} style={{ ["--i" as string]: i }} aria-hidden="true">{l}</span>
          ))}
        </h1>
        <div className="h__tee"><TeeViewer /></div>
      </div>

      <div className="h__pie">
        <p className="h__parte"><span className="meta">{DROP.parte}</span><br />{DROP.piezas} piezas numeradas</p>
        <span className="h__scroll meta" aria-hidden="true">Scroll</span>
        <p className="h__precio num">{precioTexto()}<br /><span className="meta">001 — {pad3(DROP.piezas)}</span></p>
      </div>
    </section>
  );
}

/* ---------- 2 · La frase se enciende palabra por palabra con el scroll ---------- */
function Frase() {
  const ref = useRef<HTMLElement>(null);
  const palabras = FRASE.split(" ");
  const [p, setP] = useState(0);
  useRecorrido(ref, setP);
  const encendidas = quieto() ? palabras.length : Math.round(limitar(p * 1.25) * palabras.length);

  return (
    <section className="frase" ref={ref} aria-label={FRASE}>
      <div className="frase__fijo">
        <p className="frase__texto display" aria-hidden="true">
          {palabras.map((w, i) => (
            <span key={i} className={i < encendidas ? "on" : undefined}>{w} </span>
          ))}
        </p>
        <p className="frase__sub" style={{ opacity: limitar((p - 0.7) * 4) }}>
          {DROP.piezas} piezas. Cada una con su número. No se reedita.
        </p>
      </div>
    </section>
  );
}

/* ---------- 3 · Las dos prendas ---------- */
function Prendas({ elegir }: { elegir: (id: string) => void }) {
  return (
    <section className="prendas" aria-labelledby="prendas-t">
      <div className="prendas__cabeza" data-aparece>
        <h2 id="prendas-t" className="display">Two pieces.</h2>
        <p className="meta">Tallas {TALLAS.join(" · ")} · {precioTexto()}</p>
      </div>
      <div className="prendas__grid">
        {DROP.prendas.map((pr, i) => (
          <article key={pr.id} className={`prenda${pr.img ? "" : " prenda--vacia"}`} data-aparece style={{ ["--d" as string]: `${i * 0.12}s` }}>
            <div className="prenda__marco">
              <span className="prenda__idx num" aria-hidden="true">0{i + 1}</span>
              {pr.img ? (
                <>
                  {/* primero la espalda (la frase del regreso); al pasar el cursor, el frente */}
                  <img className="prenda__img" src={pr.imgAtras ?? pr.img} alt={`${pr.nombre} GENESIS`} loading="lazy" />
                  {pr.imgAtras && <img className="prenda__img prenda__img--atras" src={pr.img} alt="" loading="lazy" />}
                </>
              ) : (
                <div className="prenda__pendiente" role="img" aria-label={`Espacio para el mockup de ${pr.nombre}`}>
                  <img src="/genesis/sakram-logo-blanco.svg" alt="" />
                  <span className="meta">Mockup en camino</span>
                </div>
              )}
            </div>
            <div className="prenda__info">
              <div>
                <h3>{pr.nombre}</h3>
                <p>{pr.corte}</p>
              </div>
              <button type="button" className="boton boton--linea" onClick={() => elegir(pr.id)}>Elegir</button>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

/* ---------- 4 · Lookbook: el scroll vertical lo mueve de lado ---------- */
function Lookbook() {
  const ref = useRef<HTMLElement>(null);
  const pista = useRef<HTMLDivElement>(null);
  useRecorrido(ref, (p) => {
    const el = pista.current;
    if (!el || quieto()) return;
    const max = el.scrollWidth - window.innerWidth;
    el.style.transform = `translate3d(${(-p * Math.max(0, max)).toFixed(1)}px,0,0)`;
  });

  return (
    <section className="look" ref={ref} aria-labelledby="look-t">
      <div className="look__fijo">
        <div className="look__pista" ref={pista}>
          <div className="look__intro">
            <p className="meta">Pronto, las fotos reales</p>
            <h2 id="look-t" className="display">The<br />Lookbook.</h2>
          </div>
          {DROP.lookbook.map((f, i) => (
            <div key={i} className="look__cuadro">
              <Foto src={f.src} alt={f.alt} etiqueta={`0${i + 1} · ${f.etiqueta.replace(/,?\s*talla \[TALLA\]/i, "")}`} ratio="3 / 4" />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ---------- 5 · Ficha: el gramaje en grande, el resto en filas ---------- */
function Ficha() {
  return (
    <section className="ficha" aria-labelledby="ficha-t">
      <div className="ficha__peso" data-aparece>
        <h2 id="ficha-t" className="meta">Why this one.</h2>
        <p className="ficha__num display num">{DROP.gramaje}</p>
        <p className="ficha__nota">Algodón peinado y preencogido. Cae pesado.</p>
      </div>
      <ol className="ficha__lista">
        {FICHA.map((d, i) => (
          <li key={d.t} data-aparece style={{ ["--d" as string]: `${i * 0.06}s` }}>
            <span className="num meta">0{i + 1}</span>
            <strong>{d.t}</strong>
            <span>{d.d}</span>
          </li>
        ))}
      </ol>
      <div className="ficha__fotos">
        {DROP.detallesFotos.map((f, i) => (
          <div key={f.alt} data-aparece style={{ ["--d" as string]: `${i * 0.1}s` }}>
            <Foto src={f.src} alt={f.alt} etiqueta={f.etiqueta} ratio="1 / 1" />
          </div>
        ))}
      </div>
    </section>
  );
}

/* ---------- 6 · Pruebas en video ---------- */
function Pruebas() {
  return (
    <section className="pruebas2" aria-labelledby="pruebas-t">
      <h2 id="pruebas-t" className="display" data-aparece>We don’t tell you.<br /><em>We show you.</em></h2>
      <div className="pruebas2__grid">
        {DROP.pruebas.map((p, i) => (
          <div key={p.titulo} data-aparece style={{ ["--d" as string]: `${i * 0.1}s` }}>
            <Foto src={p.video} alt={p.titulo} etiqueta={`${p.titulo}. ${p.texto}`} ratio="9 / 16" video />
          </div>
        ))}
      </div>
    </section>
  );
}
