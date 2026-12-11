"use client";

import { useEffect, useRef, useState } from "react";
import type { Escena } from "./Experience";
import type { Sonido } from "./useSonido";
import { IconoSonido } from "./Iconos";
import Logo3D from "./Logo3D";

// La llamada: una pantalla de llamada entrante de verdad.
// Arriba la hora local, en el centro quien llama (el logo en cromo) y abajo
// "desliza para contestar", como en un celular bloqueado. Un toque en el botón también contesta.
export default function Llamada({ sonido, ir }: { sonido: Sonido; ir: (e: Escena, ancla?: string) => void }) {
  const [colgado, setColgado] = useState(false);
  const hora = useHora();

  const contestar = () => ir("cuarto");
  const colgar = () => {
    sonido.timbre(false);
    setColgado(true);
  };
  const devolver = () => {
    setColgado(false);
    sonido.timbre(true);
  };

  return (
    <section className={`llamada scene${colgado ? " llamada--fin" : ""}`} aria-label="Llamada entrante">
      <div className="llamada__fondo" aria-hidden="true" />

      <div className="barra-top llamada__top">
        <img className="marca-logo" src="/genesis/sakram-logo-blanco.svg" alt="SAKRAM" width={34} height={33} />
        <span className="llamada__hora" suppressHydrationWarning>{hora}</span>
      </div>

      {!colgado ? (
        <>
          <div className="llamada__centro">
            <p className="llamada__estado entra" style={{ ["--d" as string]: "0.1s" }}>
              <span className="punto-vivo" aria-hidden="true" />Incoming call
            </p>
            <h1 className="llamada__titulo entra" style={{ ["--d" as string]: "0.2s" }}>Are you ready?</h1>
            <p className="llamada__quien entra" style={{ ["--d" as string]: "0.3s" }}>Unknown caller</p>

            <div className="avatar entra" style={{ ["--d" as string]: "0.45s" }}>
              <span className="avatar__onda" aria-hidden="true" />
              <span className="avatar__onda" aria-hidden="true" style={{ animationDelay: "1.3s" }} />
              <div className="avatar__disco vibra">
                <Logo3D size={132} fijo />
              </div>
            </div>
          </div>

          <div className="llamada__acciones entra" style={{ ["--d" as string]: "0.6s" }}>
            <div className="acciones-mini">
              <button type="button" className="mini" onClick={sonido.alternar} aria-pressed={!sonido.activo}>
                <span className="mini__icono"><IconoSonido on={sonido.activo} /></span>
                {sonido.activo ? "Silenciar" : "Activar sonido"}
              </button>
              <button type="button" className="mini mini--colgar" onClick={colgar}>
                <span className="mini__icono">
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" aria-hidden="true">
                    <path d="M3 15c5-4 13-4 18 0l-2 3-4-1v-2c-2-.6-4-.6-6 0v2l-4 1z" />
                  </svg>
                </span>
                Colgar
              </button>
            </div>
            <Deslizador onContestar={contestar} />
          </div>
        </>
      ) : (
        <>
          <div className="llamada__centro">
            <p className="llamada__estado entra">Call ended · 00:00</p>
            <p className="llamada__titulo entra" style={{ ["--d" as string]: "0.1s" }}>The pact won’t wait.</p>
          </div>
          <div className="llamada__acciones entra" style={{ ["--d" as string]: "0.25s" }}>
            <button type="button" className="boton boton--linea" onClick={devolver}>Devolver la llamada</button>
          </div>
        </>
      )}
    </section>
  );
}

// Hora local en formato de 24 h, como la barra de estado de un celular.
function useHora() {
  const [hora, setHora] = useState("");
  useEffect(() => {
    const f = () => setHora(new Date().toLocaleTimeString("es-CO", { hour: "2-digit", minute: "2-digit", hour12: false }));
    f();
    const id = window.setInterval(f, 15000);
    return () => window.clearInterval(id);
  }, []);
  return hora;
}

// "Desliza para contestar", como en un celular bloqueado.
// Se arrastra desde cualquier punto de la barra, con el dedo o el mouse. Al pasar el 70 % contesta;
// si se suelta antes, la perilla vuelve con un resorte. Un toque solo hace que la perilla
// "salte" para mostrar que se desliza. Con el teclado, Enter o espacio contestan.
function Deslizador({ onContestar }: { onContestar: () => void }) {
  const pista = useRef<HTMLDivElement>(null);
  const perilla = useRef<HTMLButtonElement>(null);
  const s = useRef({ id: -1, x0: 0, x: 0, max: 1, inicio: 0, hecho: false, raf: 0 });

  const pintar = (x: number, transicion = "none") => {
    const p = perilla.current, t = pista.current;
    if (!p || !t) return;
    p.style.transition = transicion;
    p.style.transform = `translate3d(${x}px,0,0)`;
    t.style.setProperty("--k", (x / s.current.max).toFixed(3));
  };

  const contestar = () => {
    const e = s.current;
    if (e.hecho) return;
    e.hecho = true;
    pintar(e.max, "transform 0.35s cubic-bezier(0.16, 1, 0.3, 1)");
    pista.current?.classList.add("deslizador--hecho");
    try { navigator.vibrate?.(20); } catch {}
    window.setTimeout(onContestar, 320);
  };

  useEffect(() => {
    const t = pista.current, p = perilla.current;
    if (!t || !p) return;
    const e = s.current;
    const medir = () => { e.max = Math.max(1, t.clientWidth - p.offsetWidth - 12); };
    medir();
    window.addEventListener("resize", medir);

    const down = (ev: PointerEvent) => {
      if (e.hecho || e.id !== -1 || (ev.pointerType === "mouse" && ev.button !== 0)) return;
      ev.preventDefault();
      medir();
      e.id = ev.pointerId;
      e.inicio = ev.clientX;
      e.x0 = ev.clientX - e.x;
      t.setPointerCapture(ev.pointerId);
      t.classList.add("deslizador--arrastre");
    };
    const move = (ev: PointerEvent) => {
      if (ev.pointerId !== e.id || e.hecho) return;
      e.x = Math.min(e.max, Math.max(0, ev.clientX - e.x0));
      cancelAnimationFrame(e.raf);
      e.raf = requestAnimationFrame(() => pintar(e.x));
      if (e.x >= e.max * 0.98) soltar(ev);
    };
    const soltar = (ev: PointerEvent) => {
      if (ev.pointerId !== e.id) return;
      e.id = -1;
      t.classList.remove("deslizador--arrastre");
      try { t.releasePointerCapture(ev.pointerId); } catch {}
      if (e.hecho) return;
      if (e.x >= e.max * 0.7) return contestar();
      const toque = Math.abs(ev.clientX - e.inicio) < 6;
      e.x = 0;
      if (toque) {
        // pista de que se desliza: la perilla avanza un poco y vuelve
        pintar(e.max * 0.22, "transform 0.28s cubic-bezier(0.16, 1, 0.3, 1)");
        window.setTimeout(() => { if (!e.hecho && e.id === -1) pintar(0, "transform 0.7s cubic-bezier(0.34, 1.56, 0.64, 1)"); }, 280);
      } else {
        pintar(0, "transform 0.6s cubic-bezier(0.34, 1.56, 0.64, 1)");
      }
    };
    t.addEventListener("pointerdown", down);
    t.addEventListener("pointermove", move);
    t.addEventListener("pointerup", soltar);
    t.addEventListener("pointercancel", soltar);
    return () => {
      window.removeEventListener("resize", medir);
      t.removeEventListener("pointerdown", down);
      t.removeEventListener("pointermove", move);
      t.removeEventListener("pointerup", soltar);
      t.removeEventListener("pointercancel", soltar);
      cancelAnimationFrame(e.raf);
    };
  }, []);

  return (
    <div className="deslizador" ref={pista}>
      <span className="deslizador__texto" aria-hidden="true">desliza para contestar</span>
      <button
        type="button"
        ref={perilla}
        className="deslizador__perilla"
        aria-label="Contestar"
        onKeyDown={(ev) => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); contestar(); } }}
      >
        <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#000" strokeWidth="1.6" strokeLinejoin="round" aria-hidden="true">
          <path d="M5 4l4 1 1 4-2 1c1 2.5 3.5 5 6 6l1-2 4 1 1 4c-8 1-16-7-15-15z" />
        </svg>
      </button>
    </div>
  );
}
