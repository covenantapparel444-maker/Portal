// ============================================================
// CONFIGURACIÓN DEL DROP — todo lo que cambia está aquí.
// Para cambiar la fase sin tocar código, usa la variable de
// entorno NEXT_PUBLIC_DROP_FASE en Vercel: lista | preventa | sellado
// ============================================================

export type Fase = "lista" | "preventa" | "sellado";

const faseEnv = process.env.NEXT_PUBLIC_DROP_FASE as Fase | undefined;

export const DROP = {
  nombre: "GENESIS",
  parte: "THE PACT I",
  fase: (faseEnv && ["lista", "preventa", "sellado"].includes(faseEnv) ? faseEnv : "lista") as Fase,

  // Precio en pesos colombianos. Déjalo en null hasta tener la cotización.
  precio: 120000 as number | null,

  piezas: 50,
  foundersReservadas: 15, // líneas 001 a 015
  minimoParaProducir: 15,

  // Fechas de la preventa ("dd.mm"). Vacías hasta tener la fecha nueva: la web no muestra fechas.
  abre: "",
  cierra: "",
  entrega: "",
  anio: "2026",

  // Número de WhatsApp con indicativo, solo dígitos. Ej: 573001234567
  whatsapp: process.env.NEXT_PUBLIC_WHATSAPP ?? "",
  // Link de pago de la pasarela (Wompi, Bold, Mercado Pago…)
  pasarelaUrl: process.env.NEXT_PUBLIC_PASARELA_URL ?? "",
  pasarelaNombre: process.env.NEXT_PUBLIC_PASARELA_NOMBRE ?? "[PASARELA]",

  // Medidas en cm. Llénalas con la muestra aprobada.
  medidas: {
    S: { pecho: null, largo: null },
    M: { pecho: null, largo: null },
    L: { pecho: null, largo: null },
  } as Record<string, { pecho: number | null; largo: number | null }>,
  tallaMateo: "[TALLA]",

  // Foto real de la mesa del cuarto (desde arriba, con velas). Ej: "/genesis/mesa.webp"
  fotoMesa: null as string | null,

  // Fotos. Mientras src sea null se muestra un espacio reservado con la descripción.
  // Cuando tengas la foto, ponla en public/genesis/ y escribe aquí su ruta.
  lookbook: [
    { src: null as string | null, alt: "Mateo con GENESIS, cuerpo entero", etiqueta: "Mateo, 1,78 m, talla [TALLA]" },
    { src: null as string | null, alt: "GENESIS Crop Top puesto", etiqueta: "Crop top, talla [TALLA]" },
    { src: null as string | null, alt: "Espalda de GENESIS puesta, de cerca", etiqueta: "La espalda" },
  ],
  detallesFotos: [
    { src: null as string | null, alt: "Cuello de rib grueso de cerca", etiqueta: "El cuello" },
    { src: null as string | null, alt: "Etiqueta interior con el número de la pieza", etiqueta: "Tu número" },
    { src: null as string | null, alt: "Emblema estampado en la nuca", etiqueta: "La nuca" },
  ],

  // Videos de las pruebas. Mientras video sea null se muestra un espacio reservado.
  pruebas: [
    { titulo: "La gramera", texto: "El peso real, sin edición.", video: null as string | null },
    { titulo: "Diez lavadas", texto: "Misma talla, mismo negro.", video: null as string | null },
    { titulo: "El cuello", texto: "Se estira y vuelve a su forma.", video: null as string | null },
  ],
  // Las dos prendas del drop. Mientras img sea null se muestra el espacio reservado.
  prendas: [
    { id: "tee", nombre: "Oversized Tee", corte: "Hombro caído, largo corto.", img: "/genesis/genesis-front-cut.webp" as string | null, imgAtras: "/genesis/genesis-back-cut.webp" as string | null },
    { id: "crop", nombre: "Crop Top", corte: "El mismo pacto, en corte crop.", img: null as string | null, imgAtras: null as string | null },
  ],
  gramaje: "280g",
};

export const TALLAS = ["S", "M", "L"] as const;
export const CORTES = [
  { id: "tee", label: "OVERSIZED TEE" },
  { id: "crop", label: "CROP TOP" },
] as const;

export function precioTexto(): string {
  if (DROP.precio == null) return "$[PRECIO]";
  return "$" + new Intl.NumberFormat("es-CO").format(DROP.precio);
}

export function pad3(n: number): string {
  return String(n).padStart(3, "0");
}
