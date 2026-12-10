"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Escena } from "./Experience";
import type { Sonido } from "./useSonido";
import { BotonSonido } from "./Iconos";
import Mesa3D, { type ObjetoMesa } from "./Mesa3D";

type Hoja = "manifiesto" | "caja" | null;

const HOJAS: Record<Exclude<Hoja, null>, { titulo: string; texto: string }> = {
  manifiesto: {
    titulo: "Nada empieza sin un pacto.",
    texto:
      "Antes de la luz, hubo silencio.\nEn la sombra no nos escondimos: construimos.\nHicimos una promesa cuando nadie miraba.\nNo vestimos para ser vistos. Vestimos lo que juramos ser.\n\nWe are the promise.",
  },
  caja: {
    titulo: "Así llega tu pieza.",
    texto:
      "Una bolsa negra sellada con el emblema.\nLa camiseta envuelta, con tu número.\nUna carta con el manifiesto y tu código de Founder, para activarlo en el portal.",
  },
};

export default function Cuarto({ sonido, ir }: { sonido: Sonido; ir: (e: Escena, ancla?: string) => void }) {
  const [hoja, setHoja] = useState<Hoja>(null);
  const [modo, setModo] = useState<"cargando" | "3d" | "lista">("cargando");
  const [activo, setActivo] = useState<ObjetoMesa | null>(null);
  const etiquetas = useRef<Record<ObjetoMesa, HTMLElement | null>>({ manifiesto: null, ofrenda: null, caja: null, pluma: null });

  const objetos: { id: ObjetoMesa; nombre: string; que: string; accion: () => void }[] = [
    { id: "manifiesto", nombre: "El manifiesto", que: "Lo que firmamos y por qué.", accion: () => setHoja("manifiesto") },
    { id: "ofrenda", nombre: "La ofrenda", que: "GENESIS, la primera pieza del pacto.", accion: () => ir("pieza") },
    { id: "caja", nombre: "La caja", que: "Lo que llega a tu puerta.", accion: () => setHoja("caja") },
    { id: "pluma", nombre: "La pluma", que: "Elige tu número y firma.", accion: () => ir("pieza", "registro") },
  ];
  const accion = useRef(objetos);
  accion.current = objetos;

  const elegir = useCallback((o: ObjetoMesa) => accion.current.find((x) => x.id === o)?.accion(), []);
  const listo = useCallback(() => setModo("3d"), []);
  const falla = useCallback(() => setModo("lista"), []);

  // si en 10 s no hay escena (equipo sin WebGL o muy lento), se muestra la lista
  useEffect(() => {
    const id = window.setTimeout(() => setModo((m) => (m === "cargando" ? "lista" : m)), 10000);
    return () => window.clearTimeout(id);
  }, []);

  const h = hoja ? HOJAS[hoja] : null;

  return (
    <section className={`cuarto cuarto--${modo} scene`} aria-label="El cuarto del pacto">
      {modo !== "lista" && (
        <Mesa3D etiquetas={etiquetas} manifiesto={HOJAS.manifiesto.texto} onElegir={elegir} onHover={setActivo} onListo={listo} onFalla={falla} />
      )}

      <div className="barra-top">
        <span className="meta">Capítulo 1: The Call</span>
        <BotonSonido on={sonido.activo} onClick={sonido.alternar} />
      </div>

      <div className="cuarto__mesa">
        <p className="cuarto__pista meta">{modo === "lista" ? "Sobre la mesa" : "Toca un objeto de la mesa"}</p>
        <ul className="etiquetas">
          {objetos.map((o) => (
            <li key={o.id} ref={(n) => { etiquetas.current[o.id] = n; }} className={`etiqueta${activo === o.id ? " etiqueta--activa" : ""}`}>
              <button type="button" onClick={o.accion} onPointerEnter={() => setActivo(o.id)} onPointerLeave={() => setActivo(null)} onFocus={() => setActivo(o.id)} onBlur={() => setActivo(null)}>
                <span className="etiqueta__nombre">{o.nombre}</span>
                <span className="etiqueta__que">{o.que}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>

      <div className="cuarto__pie">
        <button type="button" className="boton boton--claro" onClick={() => ir("pieza")}>Salir a la luz</button>
      </div>

      {h && (
        <div className="hoja" role="dialog" aria-label={h.titulo}>
          <div className="hoja__inner">
            <h2 className="display hoja__titulo">{h.titulo}</h2>
            <p className="hoja__texto">{h.texto}</p>
            <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginTop: 8 }}>
              <button type="button" className="boton boton--claro" onClick={() => ir("pieza")}>Ver GENESIS</button>
              <button type="button" className="boton boton--linea" onClick={() => setHoja(null)}>Volver a la mesa</button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
