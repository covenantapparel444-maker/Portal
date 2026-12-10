import type { Metadata, Viewport } from "next";
// Fuentes dentro del proyecto (no dependen de Google Fonts al compilar).
import "@fontsource-variable/archivo/wdth.css";
import "@fontsource-variable/archivo/wdth-italic.css";
import "@fontsource/metal-mania/400.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "GENESIS — THE PACT I · SAKRAM",
  description: "After the darkness, the sacred pact shall rise again. 50 piezas numeradas. Preventa del 30.11 al 06.12.",
  openGraph: {
    title: "GENESIS — THE PACT I",
    description: "After the darkness, the sacred pact shall rise again.",
    images: ["/genesis/genesis-back.webp"],
  },
};

export const viewport: Viewport = {
  themeColor: "#000000",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <body>{children}</body>
    </html>
  );
}
