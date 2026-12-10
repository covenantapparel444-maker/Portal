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
              <span className="punto-vivo" aria-hidden="true" />Llamada entrante
            </p>
            <h1 className="llamada__titulo entra" style={{ ["--d" as string]: "0.2s" }}>¿Estás listo?</h1>
            <p className="llamada__quien entra" style={{ ["--d" as string]: "0.3s" }}>Número desconocido</p>

            <div className="avatar entra" style={{ ["--d" as string]: "0.45s" }}>
              <span className="avatar__onda" aria-hidden="true" />
              <span className="avatar__onda" aria-hidden="true" style={{ animationDelay: "1.3s" }} />
              <div className="avatar__disco vibra">
                <Logo3D size={132} />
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
            <p className="llamada__estado entra">Llamada terminada · 00:00</p>
            <p className="llamada__titulo entra" style={{ ["--d" as string]: "0.1s" }}>El pacto no espera.</p>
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

// "Desliza para contestar". Se arrastra con el dedo o el mouse; si llega al final, contesta.
// Si se suelta antes, vuelve con un resorte. Un toque (o Enter) también contesta.
function Deslizador({ onContestar }: { onContestar: () => void }) {
  const pista = useRef<HTMLDivElement>(null);
  const perilla = useRef<HTMLButtonElement>(null);
  const estado = useRef({ x0: 0, x: 0, max: 0, arrastre: false, movio: false, hecho: false });

  const pintar = (x: number, anim: boolean) => {
    const p = perilla.current, t = pista.current;
    if (!p || !t) return;
    p.style.transition = anim ? "transform 0.7s var(--ease)" : "none";
    p.style.transform = `translate3d(${x}px,0,0)`;
    const k = estado.current.max ? x / estado.current.max : 0;
    t.style.setProperty("--k", k.toFixed(3));
  };

  const terminar = () => {
    const s = estado.current;
    if (s.hecho) return;
    s.hecho = true;
    pintar(s.max, true);
    try { navigator.vibrate?.(18); } catch {}
    window.setTimeout(onContestar, 260);
  };

  const down = (e: React.PointerEvent<HTMLButtonElement>) => {
    const t = pista.current, p = perilla.current;
    if (!t || !p) return;
    const s = estado.current;
    s.max = t.clientWidth - p.offsetWidth - 12;
    s.x0 = e.clientX - s.x;
    s.arrastre = true;
    s.movio = false;
    p.setPointerCapture(e.pointerId);
  };
  const move = (e: React.PointerEvent<HTMLButtonElement>) => {
    const s = estado.current;
    if (!s.arrastre || s.hecho) return;
    const x = Math.min(s.max, Math.max(0, e.clientX - s.x0));
    if (Math.abs(x - s.x) > 3) s.movio = true;
    s.x = x;
    pintar(x, false);
  };
  const up = () => {
    const s = estado.current;
    if (!s.arrastre) return;
    s.arrastre = false;
    if (s.x >= s.max * 0.82) return terminar();
    if (!s.movio) return terminar(); // un toque contesta
    s.x = 0;
    pintar(0, true);
  };

  return (
    <div className="deslizador" ref={pista}>
      <span className="deslizador__texto" aria-hidden="true">desliza para contestar</span>
      <button
        type="button"
        ref={perilla}
        className="deslizador__perilla"
        aria-label="Contestar"
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); terminar(); } }}
      >
        <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#000" strokeWidth="1.6" strokeLinejoin="round" aria-hidden="true">
          <path d="M5 4l4 1 1 4-2 1c1 2.5 3.5 5 6 6l1-2 4 1 1 4c-8 1-16-7-15-15z" />
        </svg>
      </button>
    </div>
  );
}
