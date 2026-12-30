// Catálogo de avatares de RadarScore: personajes originales × estilos × fondos.
// Este archivo es liviano (solo listas y utilidades) y se usa en cliente y servidor.
// El dibujo vive en avatarKit.ts y se sirve desde /api/avatar/[código].

export const CHARACTERS = [
  { id: 'leo', name: 'Leo' },
  { id: 'ana', name: 'Ana' },
  { id: 'max', name: 'Max' },
  { id: 'sofi', name: 'Sofi' },
  { id: 'beto', name: 'Beto' },
  { id: 'lupe', name: 'Lupe' },
  { id: 'tito', name: 'Tito' },
  { id: 'yaz', name: 'Yaz' },
] as const;

export const STYLES = [
  { id: 'hincha', name: 'Hincha' },
  { id: 'jugador', name: 'Jugador' },
  { id: 'portero', name: 'Portero' },
  { id: 'arbitro', name: 'Árbitro' },
  { id: 'narrador', name: 'Narrador' },
  { id: 'luchador', name: 'Luchador' },
  { id: 'superheroe', name: 'Superhéroe' },
  { id: 'var', name: 'VAR' },
  { id: 'astronauta', name: 'Astronauta' },
  { id: 'detective', name: 'Detective' },
  { id: 'vaquero', name: 'Vaquero' },
  { id: 'campeon', name: 'Campeón' },
  { id: 'analista', name: 'Analista' },
  { id: 'retro', name: 'Retro 90' },
  { id: 'entrenador', name: 'Entrenador' },
] as const;

export const SPECIALS = [
  { id: 'relampago', name: 'Relámpago', group: 'Héroes' },
  { id: 'fenix', name: 'Fénix', group: 'Héroes' },
  { id: 'guardian', name: 'Guardián', group: 'Héroes' },
  { id: 'caos', name: 'Doctor Caos', group: 'Villanos' },
  { id: 'vampiro', name: 'Vampiro', group: 'Villanos' },
  { id: 'calavera', name: 'Calavera', group: 'Villanos' },
  { id: 'zombi', name: 'Zombi', group: 'Villanos' },
  { id: 'pirata', name: 'Pirata', group: 'Fantasía' },
  { id: 'ninja', name: 'Ninja', group: 'Fantasía' },
  { id: 'mago', name: 'Mago', group: 'Fantasía' },
  { id: 'robot', name: 'Robot', group: 'Fantasía' },
  { id: 'alien', name: 'Alien', group: 'Fantasía' },
  { id: 'perro', name: 'Perro', group: 'Mascotas' },
  { id: 'gato', name: 'Gato', group: 'Mascotas' },
  { id: 'panda', name: 'Panda', group: 'Mascotas' },
  { id: 'zorro', name: 'Zorro', group: 'Mascotas' },
  { id: 'buho', name: 'Búho', group: 'Mascotas' },
  { id: 'toro', name: 'Toro', group: 'Mascotas' },
  { id: 'tiburon', name: 'Tiburón', group: 'Mascotas' },
  { id: 'gorila', name: 'Gorila', group: 'Mascotas' },
  { id: 'chef', name: 'Chef', group: 'Oficios' },
  { id: 'doctor', name: 'Doctor', group: 'Oficios' },
  { id: 'bombero', name: 'Bombero', group: 'Oficios' },
  { id: 'mecanico', name: 'Mecánico', group: 'Oficios' },
  { id: 'piloto', name: 'Piloto', group: 'Oficios' },
  { id: 'mariachi', name: 'Mariachi', group: 'Oficios' },
  { id: 'dj', name: 'DJ', group: 'Oficios' },
] as const;

// Estilo especial que marca a los personajes únicos: /api/avatar/<único>-unico-<fondo>
export const UNIQUE_STYLE = 'unico';

export const BACKGROUNDS = [
  { id: 'noche', name: 'Noche de estadio' },
  { id: 'neon', name: 'Neón' },
  { id: 'atardecer', name: 'Atardecer' },
  { id: 'cesped', name: 'Césped' },
  { id: 'hielo', name: 'Hielo' },
  { id: 'oro', name: 'Oro' },
] as const;

export const AVATAR_PATH = '/api/avatar/';
export const AVATAR_CODE_RE = /^[a-z0-9]+-[a-z0-9]+-[a-z0-9]+$/;

export function avatarUrl(character: string, style: string, background: string) {
  return `${AVATAR_PATH}${character}-${style}-${background}`;
}

export function isValidParts(c: string, s: string, b: string) {
  if (!BACKGROUNDS.some((x) => x.id === b)) return false;
  if (s === UNIQUE_STYLE) return SPECIALS.some((x) => x.id === c);
  return CHARACTERS.some((x) => x.id === c) && STYLES.some((x) => x.id === s);
}

// Lee una URL de avatar propia y devuelve sus partes (o null si no es nuestra / no es válida).
export function parseAvatarUrl(url: string | null | undefined) {
  if (!url || !url.startsWith(AVATAR_PATH)) return null;
  const code = url.slice(AVATAR_PATH.length);
  if (!AVATAR_CODE_RE.test(code)) return null;
  const [c, s, b] = code.split('-');
  return isValidParts(c, s, b) ? { character: c, style: s, background: b } : null;
}

function hash(str: string) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

// Avatar por defecto, siempre el mismo para el mismo usuario.
export function defaultAvatarUrl(seed: string | null | undefined) {
  const h = hash(seed || 'radarscore');
  return avatarUrl(
    CHARACTERS[h % CHARACTERS.length].id,
    STYLES[(h >>> 3) % STYLES.length].id,
    BACKGROUNDS[(h >>> 7) % BACKGROUNDS.length].id
  );
}

// Lo que se pone en <img src>: el avatar guardado, o uno por defecto si no hay.
export function avatarSrc(url: string | null | undefined, seed?: string | null) {
  // Solo se muestran avatares del catálogo propio. Cualquier otra URL (por
  // ejemplo la foto o la inicial que manda Google) se reemplaza por uno por defecto.
  return parseAvatarUrl(url) ? (url as string) : defaultAvatarUrl(seed);
}
