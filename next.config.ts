import type { NextConfig } from "next";

// CSP: Next.js necesita scripts/estilos inline. Se cierra todo lo demás:
// sin frames, sin plugins, formularios y <base> solo al propio dominio.
// Las imágenes (escudos, avatares) vienen de varios dominios https.
const isDev = process.env.NODE_ENV !== "production";
const CSP = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' https://challenges.cloudflare.com${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data:",
  "connect-src 'self' https://*.supabase.co wss://*.supabase.co https://challenges.cloudflare.com",
  "frame-src https://challenges.cloudflare.com",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
].join("; ");

const nextConfig: NextConfig = {
  async headers() {
    return [
      {
        source: "/:path*", // Aplica las reglas a todas las páginas y rutas
        headers: [
          {
            key: "X-Frame-Options",
            value: "DENY", // Evita Clickjacking
          },
          {
            key: "X-Content-Type-Options",
            value: "nosniff", // Previene ataques de tipo MIME
          },
          {
            key: "Referrer-Policy",
            value: "strict-origin-when-cross-origin",
          },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
          },
          {
            key: "Content-Security-Policy",
            value: CSP,
          },
          {
            key: "Strict-Transport-Security",
            value: "max-age=31536000; includeSubDomains", // Forzar HTTPS
          },
        ],
      },
    ];
  },
};

export default nextConfig;