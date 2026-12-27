import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import Navbar from "@/components/Navbar";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "RadarScore | Comunidad de Tipsters con Historial Público & IA",
  description: "Pronósticos de fútbol con estadística real y análisis de IA, picks que no se pueden editar ni borrar y ranking de tipsters.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="es"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased dark overflow-x-hidden`}
    >
      <body className="min-h-full flex flex-col bg-[#0B0E14] text-white selection:bg-emerald-500 selection:text-black font-sans overflow-x-hidden max-w-full w-full">
        
        {/* Navbar Global (Header Superior + Bottom Bar Móvil) */}
        <Navbar />

        {/* Contenido Dinámico con espacio para Bottom Nav en Celulares */}
        <main className="flex-1 w-full relative pb-16 md:pb-0 overflow-x-hidden">
          {children}
        </main>

        {/* Disclaimer global de juego responsable — visible en TODA la app,
            no solo en el landing. pb-20 en móvil para no quedar tapado por
            la barra de navegación inferior. */}
        <footer className="border-t border-gray-800/60 py-3 px-4 text-center pb-20 md:pb-3">
          <p className="text-[10px] text-gray-600">
            Juega con responsabilidad (+18). Las decisiones finales son responsabilidad del usuario.
          </p>
          <p className="text-[10px] text-gray-600 mt-1">
            Football data provided by the Football-Data.org API
          </p>
        </footer>

      </body>
    </html>
  );
}