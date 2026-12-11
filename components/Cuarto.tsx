"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Escena } from "./Experience";
import type { Sonido } from "./useSonido";
import { BotonSonido } from "./Iconos";
import Mesa3D, { type ObjetoMesa } from "./Mesa3D";

type Hoja = "manifiesto" | "caja" | null;

// Manifiesto "El signo" (brand book v2, opción I). La primera línea es el título.
const MANIFIESTO = [
  "Todo lo que importa es invisible.",
  "Una promesa no tiene forma:",
  "no pesa, no se toca, no se ve.",
  "Por eso se olvida.",
  "",
  "Nosotros quisimos darle un cuerpo.",
  "Un hilo que la sostenga.",
  "Una tela que la recuerde.",
  "Un signo visible",
  "de lo que juraste cuando nadie miraba.",
  "",
  "No somos lo que decimos.",
  "Somos lo que cumplimos.",
  "",
  "Hay quien viste para ser visto.",
  "Nosotros vestimos para no olvidar.",
  "",
  "Visión, para ver lo que todavía no existe.",
  "Lealtad, para no soltar a los tuyos.",
  "Trascendencia, para que dure más que nosotros.",
  "",
  "Nada empieza sin un pacto.",
  "We are the promise.",
].join("\n");

const HOJAS: Record<Exclude<Hoja, null>, { titulo: string; texto: string }> = {
  manifiesto: {
    titulo: MANIFIESTO.split("\n")[0],
    texto: MANIFIESTO.split("\n").slice(1).join("\n"),
  },
  caja: {
    titulo: "Así llega tu pieza.",
    texto:
      "Una bolsa negra sellada con el emblema.\nLa camiseta envuelta, con tu número.\nUna carta con el manifiesto y tu código de Founder, para activarlo en el portal.",
  },
};

export default function Cuarto({ sonido, ir }: { sonido: Sonido; ir: (e: Escena, ancla?: string) => void }) {
  const [hoja, setHoja] = useState<Hoja>(null);
  const [leyendo, setLeyendo] = useState(false);
  const [modo, setModo] = useState<"cargando" | "3d" | "lista">("cargando");
  const [activo, setActivo] = useState<ObjetoMesa | null>(null);
  const etiquetas = useRef<Record<ObjetoMesa, HTMLElement | null>>({ manifiesto: null, ofrenda: null, caja: null, pluma: null });
  const control = useRef<{ enfocar: (o: ObjetoMesa) => void; volver: () => void } | null>(null);
  const [enfoque, setEnfoque] = useState<ObjetoMesa | null>(null);

  const objetos: { id: ObjetoMesa; nombre: string; que: string; accion: () => void }[] = [
    { id: "manifiesto", nombre: "The Manifesto", que: "Lo que firmamos y por qué.", accion: () => (modoRef.current === "3d" ? setLeyendo(true) : setHoja("manifiesto")) },
    { id: "ofrenda", nombre: "The Offering", que: "GENESIS, la primera pieza del pacto.", accion: () => ir("pieza") },
    { id: "caja", nombre: "The Box", que: "Lo que llega a tu puerta.", accion: () => setHoja("caja") },
    { id: "pluma", nombre: "The Pen", que: "Elige tu número y firma.", accion: () => ir("pieza", "registro") },
  ];
  const modoRef = useRef(modo);
  modoRef.current = modo;
  const accion = useRef(objetos);
  accion.current = objetos;

  const elegir = useCallback((o: ObjetoMesa) => accion.current.find((x) => x.id === o)?.accion(), []);
  // Al tocar un objeto (en la escena o su nombre) la cámara se acerca y luego se abre
  const tocar = (o: ObjetoMesa) => {
    setEnfoque(o);
    if (modo === "3d" && control.current) control.current.enfocar(o);
    else elegir(o);
  };
  const cerrarHoja = () => {
    setHoja(null);
    setLeyendo(false);
    setEnfoque(null);
    control.current?.volver();
  };
  const listo = useCallback(() => setModo("3d"), []);
  const falla = useCallback(() => setModo("lista"), []);

  // si en 10 s no hay escena (equipo sin WebGL o muy lento), se muestra la lista
  useEffect(() => {
    const id = window.setTimeout(() => setModo((m) => (m === "cargando" ? "lista" : m)), 10000);
    return () => window.clearTimeout(id);
  }, []);

  useEffect(() => {
    if (!hoja && !leyendo) return;
    const f = (e: KeyboardEvent) => { if (e.key === "Escape") cerrarHoja(); };
    window.addEventListener("keydown", f);
    return () => window.removeEventListener("keydown", f);
  });

  const h = hoja ? HOJAS[hoja] : null;

  return (
    <section className={`cuarto cuarto--${modo} scene`} aria-label="El cuarto del pacto">
      {modo !== "lista" && (
        <Mesa3D etiquetas={etiquetas} control={control} manifiesto={MANIFIESTO} onElegir={elegir} onHover={(o) => setActivo(o)} onListo={listo} onFalla={falla} />
      )}

      <div className="barra-top">
        <span />
        <BotonSonido on={sonido.activo} onClick={sonido.alternar} />
      </div>

      <div className="cuarto__mesa">
        <ul className={`etiquetas${enfoque ? " etiquetas--enfoque" : ""}`}>
          {objetos.map((o) => (
            <li key={o.id} ref={(n) => { etiquetas.current[o.id] = n; }} className={`etiqueta${activo === o.id || enfoque === o.id ? " etiqueta--activa" : ""}`}>
              <button type="button" onClick={() => tocar(o.id)} onPointerEnter={() => setActivo(o.id)} onPointerLeave={() => setActivo(null)} onFocus={() => setActivo(o.id)} onBlur={() => setActivo(null)}>
                <span className="etiqueta__nombre">{o.nombre}</span>
                <span className="etiqueta__que">{o.que}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>


      {leyendo && (
        <div className="lectura" role="dialog" aria-label="Manifiesto">
          {/* el texto está en la hoja 3D; aquí queda también para lectores de pantalla */}
          <p className="sr-only">{MANIFIESTO}</p>
          <div className="lectura__acciones">
            <button type="button" className="boton boton--linea" onClick={cerrarHoja}>Volver a la mesa</button>
            <button type="button" className="boton boton--claro" onClick={() => ir("pieza")}>Ver GENESIS</button>
          </div>
        </div>
      )}

      {h && (
        <div className={`hoja hoja--${hoja}${modo === "3d" ? " hoja--sobre3d" : ""}`} role="dialog" aria-label={h.titulo}>
          <div className="hoja__inner">
            <h2 className="display hoja__titulo">{h.titulo}</h2>
            <p className="hoja__texto">{h.texto}</p>
            <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginTop: 8 }}>
              <button type="button" className="boton boton--claro" onClick={() => ir("pieza")}>Ver GENESIS</button>
              <button type="button" className="boton boton--linea" onClick={cerrarHoja}>Volver a la mesa</button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
