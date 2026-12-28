'use client';

import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { supabase } from '@/lib/supabase';
import { Match } from '@/data/mockMatches';
import { Zap, Activity, Lock, RotateCcw } from 'lucide-react';

// Portada "noche de estadio": reflectores que se encienden, césped en
// perspectiva, un boleto de prueba que el visitante puede SELLAR con sello
// animado, y una cinta con los últimos picks reales de la comunidad.
// El boleto de prueba no guarda nada y lo dice; la cinta solo muestra datos
// reales de la base de datos.

const NOISE = new Set(['FC', 'CF', 'AFC', 'CD', 'SC', 'AC', 'AS', 'SD', 'UD', 'RC', 'SL', 'CA']);

function shortTeam(name: string, max = 12): string {
  const clean = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Za-z0-9 ]/g, ' ')
    .split(/\s+/)
    .filter((w) => w && !NOISE.has(w.toUpperCase()))
    .join(' ');
  return (clean || name).slice(0, max).trim();
}

function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReduced(mq.matches);
    const on = () => setReduced(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return reduced;
}

type Choice = 'home' | 'draw' | 'away';

function SealDemo({
  pool,
  onPublish,
}: {
  pool: Match[];
  onPublish: () => void;
}) {
  const [idx, setIdx] = useState(0);
  const [choice, setChoice] = useState<Choice | null>(null);
  const [sealedAt, setSealedAt] = useState<string | null>(null);
  const [burst, setBurst] = useState(0);
  const ticketRef = useRef<HTMLDivElement>(null);

  const m = pool[idx % Math.max(pool.length, 1)];

  const reset = (next: boolean) => {
    setChoice(null);
    setSealedAt(null);
    if (next) setIdx((i) => i + 1);
  };

  if (!m) {
    return (
      <div className="relative rounded-3xl border border-white/10 bg-[#0a0f1c]/85 backdrop-blur p-8 text-center space-y-3 max-w-md ml-auto w-full">
        <p className="text-lg font-black text-white">Sé el primero en sellar un pick</p>
        <p className="text-sm text-slate-400">Cuando haya partidos disponibles podrás elegir uno aquí.</p>
        <button
          onClick={onPublish}
          className="bg-emerald-500 hover:bg-emerald-400 text-black font-black px-5 py-3 rounded-xl text-sm cursor-pointer"
        >
          Publicar un pick
        </button>
      </div>
    );
  }

  const p = m.probs ?? m.probabilities;
  const hasProbs = !!p && Math.round(p.home + p.draw + p.away) >= 98 && m.hasRealStats !== false;
  const homeN = shortTeam(m.homeTeam.name, 16);
  const awayN = shortTeam(m.awayTeam.name, 16);
  const label: Record<Choice, string> = {
    home: `Gana ${homeN}`,
    draw: 'Empate',
    away: `Gana ${awayN}`,
  };
  const when = m.kickoff
    ? new Date(m.kickoff).toLocaleString([], { weekday: 'short', hour: '2-digit', minute: '2-digit' })
    : m.time;
  const sealed = sealedAt !== null;

  const seal = () => {
    if (!choice || sealed) return;
    setSealedAt(
      new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
    );
    setBurst((b) => b + 1);
    try {
      navigator.vibrate?.(30);
    } catch {
      /* sin vibración */
    }
  };

  const options: { key: Choice; sym: string; name: string; prob?: number }[] = [
    { key: 'home', sym: '1', name: 'Local', prob: p?.home },
    { key: 'draw', sym: 'X', name: 'Empate', prob: p?.draw },
    { key: 'away', sym: '2', name: 'Visita', prob: p?.away },
  ];

  return (
    <div className="relative w-full max-w-[400px] mx-auto lg:ml-auto lg:mr-0 hs-float">
      {/* Boleto */}
      <div
        ref={ticketRef}
        key={burst}
        className={`relative text-[#16130c] rounded-[22px] shadow-[0_40px_90px_-20px_rgba(0,0,0,0.9),0_0_60px_-10px_rgba(16,229,138,0.35)] ${
          sealed ? 'hs-thump' : ''
        }`}
        style={{ background: '#f5f0e2' }}
      >
        {/* Cabecera */}
        <div className="flex items-center justify-between gap-2 px-5 pt-4 pb-3">
          <span className="text-[10px] font-black tracking-[0.18em] text-[#16130c]/60">RADARSCORE · BOLETO DE PRUEBA</span>
          <span className="text-[10px] font-bold text-[#16130c]/60 shrink-0">{when}</span>
        </div>

        {/* Equipos */}
        <div className="px-5 pb-3">
          <p className="text-[11px] font-bold text-[#16130c]/55 mb-2.5 truncate">{m.league}</p>
          <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
            <div className="flex flex-col items-center gap-1.5 text-center min-w-0">
              {m.homeTeam.logo ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={m.homeTeam.logo} alt="" className="w-11 h-11 object-contain" />
              ) : (
                <div className="w-11 h-11 rounded-full bg-[#16130c]/10" />
              )}
              <span className="text-[13px] font-black leading-tight line-clamp-2">{homeN}</span>
            </div>
            <span className="text-xs font-black text-[#16130c]/40">VS</span>
            <div className="flex flex-col items-center gap-1.5 text-center min-w-0">
              {m.awayTeam.logo ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={m.awayTeam.logo} alt="" className="w-11 h-11 object-contain" />
              ) : (
                <div className="w-11 h-11 rounded-full bg-[#16130c]/10" />
              )}
              <span className="text-[13px] font-black leading-tight line-clamp-2">{awayN}</span>
            </div>
          </div>
        </div>

        {/* Opciones 1 X 2 */}
        <div className="px-5 pb-4">
          <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Tu pick">
            {options.map((o) => {
              const on = choice === o.key;
              return (
                <button
                  key={o.key}
                  role="radio"
                  aria-checked={on}
                  disabled={sealed}
                  onClick={() => setChoice(o.key)}
                  className={`rounded-xl py-2.5 flex flex-col items-center transition active:scale-95 cursor-pointer disabled:cursor-default border-2 ${
                    on
                      ? 'bg-[#16130c] text-amber-300 border-[#16130c] scale-[1.03]'
                      : 'bg-white/60 text-[#16130c] border-[#16130c]/15 hover:border-[#16130c]/50'
                  }`}
                >
                  <span className="text-xl font-black leading-none">{o.sym}</span>
                  <span className={`text-[10px] font-bold mt-1 ${on ? 'text-amber-200/80' : 'text-[#16130c]/55'}`}>
                    {hasProbs && typeof o.prob === 'number' ? `${Math.round(o.prob)}% modelo` : o.name}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Perforación */}
        <div className="relative h-5">
          <span className="absolute -left-2.5 top-0 w-5 h-5 rounded-full bg-[#06080f]" />
          <span className="absolute -right-2.5 top-0 w-5 h-5 rounded-full bg-[#06080f]" />
          <div className="absolute inset-x-4 top-[10px] border-t-2 border-dashed border-[#16130c]/25" />
        </div>

        {/* Pie */}
        <div className="px-5 pt-3 pb-5 space-y-3">
          {!sealed ? (
            <>
              <button
                onClick={seal}
                disabled={!choice}
                className="w-full rounded-xl py-3.5 font-black text-sm tracking-wide transition active:scale-[0.97] cursor-pointer disabled:cursor-not-allowed disabled:opacity-40 bg-[#e0452b] hover:bg-[#ee5136] text-white shadow-[0_6px_0_0_#9c2b18] active:shadow-[0_2px_0_0_#9c2b18] active:translate-y-1"
              >
                {choice ? `Sellar: ${label[choice]}` : 'Elige 1, X o 2 para sellar'}
              </button>
              <p className="text-[10px] text-center text-[#16130c]/50">
                Boleto de prueba: no se guarda ni cuenta en el ranking.
              </p>
            </>
          ) : (
            <div className="space-y-2.5 hs-rise">
              <p className="text-center text-xs font-bold text-[#16130c]/70">
                Sellado a las <span className="font-black text-[#16130c]">{sealedAt}</span>. Ya no se puede editar.
              </p>
              <button
                onClick={onPublish}
                className="w-full rounded-xl py-3.5 font-black text-sm bg-emerald-500 hover:bg-emerald-400 text-black flex items-center justify-center gap-2 cursor-pointer active:scale-[0.97] transition"
              >
                <Zap className="w-4 h-4 fill-black" /> Publicar de verdad
              </button>
              <button
                onClick={() => reset(true)}
                className="w-full text-[11px] font-bold text-[#16130c]/60 hover:text-[#16130c] flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" /> Probar con otro partido
              </button>
            </div>
          )}

          {/* Código de barras decorativo */}
          <div
            aria-hidden="true"
            className="h-6 opacity-70"
            style={{
              backgroundImage:
                'repeating-linear-gradient(90deg,#16130c 0 2px,transparent 2px 4px,#16130c 4px 5px,transparent 5px 8px,#16130c 8px 11px,transparent 11px 13px)',
            }}
          />
        </div>

        {/* Sello */}
        {sealed && choice && (
          <>
            <div className="hs-stamp absolute left-1/2 top-[46%] pointer-events-none select-none">
              <div className="border-[5px] border-double border-[#e0452b] text-[#e0452b] rounded-xl px-5 py-2 text-center bg-[#f5f0e2]/10 backdrop-blur-[1px]">
                <p className="text-4xl font-black tracking-[0.12em] leading-none">SELLADO</p>
                <p className="text-[11px] font-black tracking-widest mt-1 truncate max-w-[220px]">{label[choice]}</p>
              </div>
            </div>
            {/* Onda y destellos */}
            <span className="hs-ring absolute left-1/2 top-[46%] w-24 h-24 rounded-full border-2 border-[#e0452b]/70 pointer-events-none" />
            {Array.from({ length: 14 }).map((_, i) => {
              const ang = (i / 14) * Math.PI * 2;
              return (
                <span
                  key={i}
                  className="hs-spark absolute left-1/2 top-[46%] w-1.5 h-1.5 rounded-full pointer-events-none"
                  style={
                    {
                      background: i % 2 ? '#fbbf24' : '#10e58a',
                      '--dx': `${Math.cos(ang) * (90 + (i % 3) * 30)}px`,
                      '--dy': `${Math.sin(ang) * (70 + (i % 4) * 22)}px`,
                    } as CSSProperties
                  }
                />
              );
            })}
          </>
        )}
      </div>
    </div>
  );
}

interface TickerTicket {
  id: string;
  match_title: string | null;
  selection: string | null;
  odds: number | null;
  image_url: string | null;
  profiles: { username: string | null } | { username: string | null }[] | null;
}

function PickTicker() {
  const [rows, setRows] = useState<TickerTicket[]>([]);

  useEffect(() => {
    let alive = true;
    const load = async () => {
      const { data } = await supabase
        .from('tickets')
        .select('id, match_title, selection, odds, image_url, profiles(username)')
        .order('created_at', { ascending: false })
        .limit(10);
      if (alive && data) setRows(data as unknown as TickerTicket[]);
    };
    load();
    const poll = setInterval(() => {
      if (!document.hidden) load();
    }, 60000);
    return () => {
      alive = false;
      clearInterval(poll);
    };
  }, []);

  if (rows.length === 0) return null;

  const chip = (t: TickerTicket, k: string) => {
    const parts = (t.match_title || '').split(/\s+vs\.?\s+/i);
    const label = parts.length === 2 ? `${shortTeam(parts[0], 14)} - ${shortTeam(parts[1], 14)}` : shortTeam(t.match_title || 'Partido', 28);
    const prof = Array.isArray(t.profiles) ? t.profiles[0] : t.profiles;
    const sel = t.selection && t.selection !== 'Ver Ticket' ? t.selection : null;
    return (
      <span
        key={k}
        className="inline-flex items-center gap-2.5 rounded-full border border-white/10 bg-white/[0.05] pl-3 pr-3.5 py-1.5 text-xs whitespace-nowrap"
      >
        <span className="font-black text-white">{label}</span>
        {sel && <span className="text-amber-200 font-bold max-w-[140px] truncate">{sel}</span>}
        {t.odds && t.odds > 1 && <span className="font-black text-amber-300">@{t.odds}</span>}
        {t.image_url && <span className="text-[10px] font-bold text-sky-300">con captura</span>}
        <span className="text-slate-500">@{prof?.username || 'tipster'}</span>
      </span>
    );
  };

  return (
    <div className="relative border-y border-white/10 bg-black/45 backdrop-blur-md">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center gap-4 py-2.5">
        <span className="shrink-0 flex items-center gap-2 text-[11px] font-black text-white">
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-70" />
            <span className="relative inline-flex rounded-full h-2 w-2 bg-rose-500" />
          </span>
          Recién sellados
        </span>
        <div className="relative overflow-hidden flex-1 hs-ticker-mask">
          <div className={rows.length >= 3 ? 'hs-ticker flex w-max gap-3' : 'flex gap-3 overflow-x-auto'}>
            {rows.map((t) => chip(t, t.id))}
            {rows.length >= 3 && rows.map((t) => chip(t, `${t.id}-b`))}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function StadiumHero({
  pool,
  totalPicks,
  totalTipsters,
  loggedIn,
  onPublish,
  onMatches,
}: {
  pool: Match[];
  totalPicks: number | null;
  totalTipsters: number | null;
  loggedIn: boolean;
  onPublish: () => void;
  onMatches: () => void;
}) {
  const reduced = useReducedMotion();

  return (
    <section className="relative overflow-hidden bg-[#04060c]">
      {/* Reflectores */}
      <div aria-hidden="true" className="absolute inset-0 pointer-events-none">
        <div className={`hs-beam hs-beam-l ${reduced ? 'hs-beam-on' : ''}`} />
        <div className={`hs-beam hs-beam-r ${reduced ? 'hs-beam-on' : ''}`} />
        <div className="absolute top-3 left-[3%] flex gap-1.5">
          {[0, 1, 2, 3].map((i) => (
            <span key={i} className="w-2 h-2 rounded-full bg-amber-100 shadow-[0_0_14px_5px_rgba(255,240,190,0.75)]" />
          ))}
        </div>
        <div className="absolute top-3 right-[3%] flex gap-1.5">
          {[0, 1, 2, 3].map((i) => (
            <span key={i} className="w-2 h-2 rounded-full bg-amber-100 shadow-[0_0_14px_5px_rgba(255,240,190,0.75)]" />
          ))}
        </div>

        {/* Césped en perspectiva */}
        <div className="absolute inset-x-0 bottom-0 h-[62%] hs-pitch-wrap">
          <div className="hs-pitch absolute inset-x-[-25%] bottom-[-20%] h-[135%]">
            <svg
              className="absolute inset-0 w-full h-full"
              viewBox="0 0 1200 700"
              preserveAspectRatio="none"
              fill="none"
              stroke="rgba(255,255,255,0.55)"
              strokeWidth="3"
            >
              <rect x="60" y="50" width="1080" height="600" />
              <line x1="600" y1="50" x2="600" y2="650" />
              <circle cx="600" cy="350" r="92" />
              <rect x="60" y="205" width="165" height="290" />
              <rect x="975" y="205" width="165" height="290" />
            </svg>
          </div>
        </div>
        <div className="absolute inset-0 bg-gradient-to-b from-[#04060c]/60 via-transparent to-[#04060c]/40" />
      </div>

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-14 pb-14 sm:pt-20 sm:pb-20 grid lg:grid-cols-[1.1fr_0.9fr] gap-12 lg:gap-8 items-center">
        <div className="space-y-6 text-left">
          <h1 className="font-black italic uppercase leading-[0.9] tracking-[-0.035em] text-[2.9rem] sm:text-7xl lg:text-[5.4rem]">
            <span className="block text-white">Sella tu pick</span>
            <span className="block text-white">antes del pitazo.</span>
            <span className="block text-transparent hs-outline">Nadie lo edita.</span>
          </h1>

          <p className="text-base sm:text-lg text-slate-300/90 max-w-lg leading-relaxed">
            Tu pick queda con hora y cuota, sin poder editarse ni borrarse. Sube la captura de tu boleto y escala en el ranking con resultados verificados.
          </p>

          <div className="flex flex-col sm:flex-row gap-3 pt-1">
            <button
              onClick={onPublish}
              className="w-full sm:w-auto bg-emerald-400 hover:bg-emerald-300 text-black font-black px-7 py-4 rounded-2xl transition flex items-center justify-center gap-2.5 text-sm shadow-[0_10px_40px_-8px_rgba(16,229,138,0.7)] active:scale-95 cursor-pointer"
            >
              <Zap className="w-5 h-5 fill-black" />
              <span>{loggedIn ? 'Publicar un pick' : 'Publicar mi primer pick'}</span>
            </button>
            <button
              onClick={onMatches}
              className="w-full sm:w-auto bg-white/[0.06] hover:bg-white/[0.12] text-white border border-white/15 px-7 py-4 rounded-2xl transition font-bold flex items-center justify-center gap-2.5 text-sm active:scale-95 cursor-pointer backdrop-blur"
            >
              <Activity className="w-5 h-5 text-emerald-400" />
              <span>Ver partidos y probabilidades</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-300/80">
            <span className="inline-flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5 text-cyan-300" /> Sellado antes del partido
            </span>
            {totalPicks !== null && totalPicks > 0 && (
              <span>
                <b className="text-white">{totalPicks}</b> picks publicados
              </span>
            )}
            {totalTipsters !== null && totalTipsters > 0 && (
              <span>
                <b className="text-white">{totalTipsters}</b> tipsters
              </span>
            )}
          </div>
        </div>

        <SealDemo pool={pool} onPublish={onPublish} />
      </div>

      <div className="relative z-10">
        <PickTicker />
      </div>
    </section>
  );
}
