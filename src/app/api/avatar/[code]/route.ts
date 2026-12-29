import { NextResponse } from 'next/server';
import { renderAvatar } from '@/lib/avatarKit';
import { AVATAR_CODE_RE } from '@/lib/avatarCatalog';

// Sirve un avatar como imagen SVG. Solo acepta combinaciones del catálogo:
// cualquier otra cosa devuelve 404, así que no hay forma de inyectar contenido.
export async function GET(_req: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  if (!AVATAR_CODE_RE.test(code)) return new NextResponse('No encontrado', { status: 404 });

  const [c, s, b] = code.split('-');
  const svg = renderAvatar(c, s, b);
  if (!svg) return new NextResponse('No encontrado', { status: 404 });

  return new NextResponse(svg, {
    status: 200,
    headers: {
      'Content-Type': 'image/svg+xml; charset=utf-8',
      'Cache-Control': 'public, max-age=31536000, immutable',
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'",
    },
  });
}
