import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { timingSafeEqual } from 'crypto';

// Resolución automática de picks.
//
// Solo resuelve picks de partidos OFICIALES (match_id "fd:<id>") que ya
// terminaron y cuya selección es una de las estándar del formulario. Todo lo
// demás se deja pendiente para el administrador: nunca se adivina.
//
// Acceso:
//  - Programado (GET con "Authorization: Bearer <CRON_SECRET>"): resuelve de
//    verdad solo si AUTO_RESOLVE_ENABLED=true; si no, es vista previa.
//  - Administrador (POST con su sesión, body { dry: boolean }).
//
// Cuando cambia el estado de un ticket, los triggers de la base de datos
// recalculan las estadísticas y crean la notificación: aquí solo se cambia
// el estado.

export const dynamic = 'force-dynamic';
export const maxDuration = 30;

const RESOLVE_AFTER_MS = 100 * 60 * 1000; // mismo margen que el trigger de la BD
const IDS_PER_REQUEST = 25;

type Outcome = 'WIN' | 'LOSS' | 'VOID';

interface ResolvedItem {
  id: string;
  match: string;
  selection: string;
  score: string | null;
  outcome: Outcome;
  applied: boolean;
}

function norm(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

// Evalúa una selección estándar contra el marcador de los 90 minutos.
// Devuelve null si la selección no es una de las que sabemos resolver.
function evaluateSelection(selection: string, home: string, away: string, h: number, a: number): Outcome | null {
  const sel = norm(selection);
  const H = norm(home);
  const A = norm(away);
  const homeWin = h > a;
  const awayWin = a > h;
  const draw = h === a;
  const total = h + a;
  const res = (cond: boolean): Outcome => (cond ? 'WIN' : 'LOSS');

  if (sel === `gana ${H}`) return res(homeWin);
  if (sel === `gana ${A}`) return res(awayWin);
  if (sel === 'empate') return res(draw);
  if (sel === `${H} o empate`) return res(homeWin || draw);
  if (sel === `${A} o empate`) return res(awayWin || draw);

  const dm = sel.match(/^doble oportunidad: (.+) o empate$/);
  if (dm) {
    if (dm[1] === H) return res(homeWin || draw);
    if (dm[1] === A) return res(awayWin || draw);
    return null;
  }

  if (sel === 'mas de 2.5 goles') return res(total >= 3);
  if (sel === 'menos de 2.5 goles') return res(total <= 2);
  if (sel === 'ambos anotan') return res(h > 0 && a > 0);

  return null;
}

function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  if (ab.length !== bb.length) return false;
  return timingSafeEqual(ab, bb);
}

export async function GET(req: Request) {
  return handle(req, 'GET');
}

export async function POST(req: Request) {
  return handle(req, 'POST');
}

async function handle(req: Request, method: 'GET' | 'POST') {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const footballKey = process.env.FOOTBALL_DATA_KEY;

  if (!supabaseUrl || !anonKey || !serviceKey || !footballKey) {
    return NextResponse.json(
      { error: 'Falta configuración del servidor (SUPABASE_SERVICE_ROLE_KEY o FOOTBALL_DATA_KEY).' },
      { status: 500 }
    );
  }

  // ---- Autorización
  const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '').trim();
  if (!token) return NextResponse.json({ error: 'No autorizado.' }, { status: 401 });

  const admin = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false } });

  let source: 'cron' | 'admin' | null = null;
  const cronSecret = process.env.CRON_SECRET;
  if (method === 'GET' && cronSecret && safeEqual(token, cronSecret)) {
    source = 'cron';
  } else if (method === 'POST') {
    const anon = createClient(supabaseUrl, anonKey, { auth: { persistSession: false } });
    const { data } = await anon.auth.getUser(token);
    if (data?.user) {
      const { data: profile } = await admin.from('profiles').select('rol').eq('id', data.user.id).single();
      if (profile?.rol === 'admin') source = 'admin';
    }
  }
  if (!source) return NextResponse.json({ error: 'No autorizado.' }, { status: 401 });

  let dry = true;
  if (source === 'cron') {
    dry = process.env.AUTO_RESOLVE_ENABLED !== 'true';
  } else {
    const body = await req.json().catch(() => ({}));
    dry = body?.dry !== false; // por seguridad, vista previa salvo que pidan explícitamente resolver
  }

  // ---- Picks candidatos: oficiales, pendientes, y con el partido ya terminado
  const cutoff = new Date(Date.now() - RESOLVE_AFTER_MS).toISOString();
  const { data: tickets, error: tErr } = await admin
    .from('tickets')
    .select('id, match_id, match_title, selection, status, created_at')
    .eq('status', 'PENDING')
    .eq('review_status', 'approved')
    .like('match_id', 'fd:%')
    .lte('match_kickoff', cutoff)
    .limit(200);

  if (tErr) return NextResponse.json({ error: 'No se pudieron leer los tickets: ' + tErr.message }, { status: 500 });

  const list = tickets || [];
  const byMatch = new Map<string, typeof list>();
  for (const t of list) {
    const id = String(t.match_id).replace('fd:', '');
    if (!/^\d+$/.test(id)) continue;
    byMatch.set(id, [...(byMatch.get(id) || []), t]);
  }

  // ---- Resultados oficiales (por lotes, para cuidar el límite de la API)
  const matchData = new Map<string, any>();
  const errors: string[] = [];
  const ids = Array.from(byMatch.keys());
  for (let i = 0; i < ids.length; i += IDS_PER_REQUEST) {
    const chunk = ids.slice(i, i + IDS_PER_REQUEST);
    try {
      const res = await fetch(`https://api.football-data.org/v4/matches?ids=${chunk.join(',')}`, {
        headers: { 'X-Auth-Token': footballKey },
        cache: 'no-store',
      });
      if (!res.ok) {
        errors.push(`football-data respondió ${res.status}`);
        continue;
      }
      const json = await res.json();
      for (const m of json.matches || []) matchData.set(String(m.id), m);
    } catch (e: any) {
      errors.push('Error consultando football-data: ' + (e?.message || e));
    }
  }

  const resolved: ResolvedItem[] = [];
  const skipped = { unsupportedSelection: 0, notFinished: 0, noData: 0, afterKickoff: 0 };
  const flagged: { id: string; match: string; selection: string; createdAt: string; officialStart: string | null }[] = [];
  const unmatched: { id: string; selection: string; home: string; away: string }[] = [];
  const now = new Date().toISOString();

  for (const [matchId, group] of byMatch) {
    const m = matchData.get(matchId);
    if (!m) {
      skipped.noData += group.length;
      continue;
    }

    const status = String(m.status || '');
    const home = m.homeTeam?.name || '';
    const away = m.awayTeam?.name || '';
    const matchLabel = `${home} vs ${away}`;

    // Marcador de los 90 minutos (si hubo prórroga, regularTime lo separa).
    const sc = m.score?.regularTime ?? m.score?.fullTime;
    const h = sc?.home;
    const a = sc?.away;

    for (const t of group) {
      let outcome: Outcome | null = null;
      let scoreText: string | null = null;

      if (status === 'POSTPONED' || status === 'CANCELLED') {
        outcome = 'VOID';
      } else if (status === 'FINISHED' && typeof h === 'number' && typeof a === 'number') {
        // La hora de inicio que escribe el usuario no es confiable: se compara
        // la fecha de creación del pick con la hora OFICIAL de la API. Si el
        // pick se creó a partir del inicio (o no se puede comprobar), no se
        // resuelve solo y queda para revisión manual.
        const officialStart = typeof m.utcDate === 'string' ? Date.parse(m.utcDate) : NaN;
        const createdMs = Date.parse(String(t.created_at));
        if (!Number.isFinite(officialStart) || !Number.isFinite(createdMs) || createdMs >= officialStart) {
          skipped.afterKickoff += 1;
          flagged.push({
            id: String(t.id),
            match: matchLabel,
            selection: t.selection,
            createdAt: String(t.created_at),
            officialStart: Number.isFinite(officialStart) ? new Date(officialStart).toISOString() : null,
          });
          continue;
        }
        outcome = evaluateSelection(t.selection, home, away, h, a);
        // Respaldo: nombres tal como quedaron en el título del pick.
        if (!outcome && typeof t.match_title === 'string' && t.match_title.includes(' vs ')) {
          const [th, ta] = t.match_title.split(' vs ');
          outcome = evaluateSelection(t.selection, th, ta, h, a);
        }
        scoreText = `${h}-${a}`;
        if (!outcome) {
          skipped.unsupportedSelection += 1;
          unmatched.push({ id: String(t.id), selection: t.selection, home, away });
          continue;
        }
      } else {
        skipped.notFinished += 1;
        continue;
      }

      let applied = false;
      if (!dry) {
        const base = { status: outcome, resolved_at: now };
        let { error } = await admin
          .from('tickets')
          .update({ ...base, result_score: scoreText, resolution_source: 'auto' })
          .eq('id', t.id)
          .eq('status', 'PENDING');
        if (error && /result_score|resolution_source/.test(error.message)) {
          // Aún no se corrió el SQL de columnas: se resuelve igual, sin guardar el marcador.
          ({ error } = await admin.from('tickets').update(base).eq('id', t.id).eq('status', 'PENDING'));
        }
        if (error) {
          errors.push(`Ticket ${t.id}: ${error.message}`);
          continue;
        }
        applied = true;
      }

      resolved.push({
        id: String(t.id),
        match: matchLabel,
        selection: t.selection,
        score: scoreText,
        outcome,
        applied,
      });
    }
  }

  return NextResponse.json({
    dry,
    source,
    checked: list.length,
    resolved,
    skipped,
    flagged,
    unmatched,
    errors,
  });
}
