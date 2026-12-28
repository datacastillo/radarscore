'use client';

import Link from 'next/link';
import { Match } from '@/data/mockMatches';

// Franja discreta de próximos partidos para la portada. Muestra solo
// partidos reales que aún no empiezan, con las probabilidades del modelo.
// Al tocar uno se abre el análisis; sin sesión, primero se pide iniciar sesión.

const NOISE = new Set(['FC', 'CF', 'AFC', 'CD', 'SC', 'AC', 'AS', 'SD', 'UD', 'RC', 'SL', 'CA']);

function shortTeam(name: string): string {
  const clean = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Za-z0-9 ]/g, ' ')
    .split(/\s+/)
    .filter((w) => w && !NOISE.has(w.toUpperCase()))
    .join(' ');
  return clean || name;
}

function probsOf(m: Match) {
  const p = m.probs ?? m.probabilities;
  if (!p) return null;
  const total = p.home + p.draw + p.away;
  if (total < 98) return null;
  return p;
}

export default function UpcomingMatchesStrip({
  matches,
  onSelect,
  loggedIn,
}: {
  matches: Match[];
  onSelect: (m: Match) => void;
  loggedIn: boolean;
}) {
  if (matches.length === 0) return null;

  return (
    <section className="px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto pt-10 pb-4">
      <div className="flex items-end justify-between gap-4 mb-4">
        <div>
          <h2 className="text-lg sm:text-xl font-black text-white tracking-tight">Próximos partidos</h2>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            Toca uno para ver el análisis completo del modelo.
          </p>
        </div>
        <Link href="/partidos" className="text-xs font-bold text-emerald-300 hover:text-emerald-200 shrink-0">
          Ver todos
        </Link>
      </div>

      <div className="flex gap-3 overflow-x-auto snap-x pb-3 -mx-4 px-4 sm:mx-0 sm:px-0 custom-scrollbar">
        {matches.map((m) => {
          const p = probsOf(m);
          const when = m.kickoff
            ? new Date(m.kickoff).toLocaleString([], { weekday: 'short', hour: '2-digit', minute: '2-digit' })
            : m.time;
          return (
            <button
              key={m.id}
              onClick={() => onSelect(m)}
              className="snap-start shrink-0 w-[240px] text-left rounded-2xl border border-white/10 bg-white/[0.03] hover:bg-white/[0.07] hover:border-emerald-400/40 transition p-4 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300"
              aria-label={`Ver análisis de ${m.homeTeam.name} contra ${m.awayTeam.name}`}
            >
              <div className="flex items-center justify-between gap-2 text-[10px] text-slate-400 mb-3">
                <span className="truncate font-bold">{m.league}</span>
                <span className="shrink-0">{when}</span>
              </div>

              {[
                { t: m.homeTeam, v: p?.home },
                { t: m.awayTeam, v: p?.away },
              ].map((row, i) => (
                <div key={i} className="flex items-center gap-2.5 mb-2 last:mb-0">
                  {row.t.logo ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={row.t.logo} alt="" className="w-6 h-6 object-contain shrink-0" />
                  ) : (
                    <span className="w-6 h-6 rounded-full bg-white/10 shrink-0" />
                  )}
                  <span className="text-sm font-bold text-white truncate flex-1">{shortTeam(row.t.name)}</span>
                  {typeof row.v === 'number' && (
                    <span className="text-sm font-black text-emerald-300 tabular-nums">{Math.round(row.v)}%</span>
                  )}
                </div>
              ))}

              {p && (
                <div className="mt-3" aria-hidden="true">
                  <div className="flex h-1.5 rounded-full overflow-hidden bg-white/5">
                    <span className="bg-emerald-400" style={{ width: `${p.home}%` }} />
                    <span className="bg-slate-500" style={{ width: `${p.draw}%` }} />
                    <span className="bg-sky-400" style={{ width: `${p.away}%` }} />
                  </div>
                  <p className="text-[10px] text-slate-500 mt-1.5">Probabilidad del modelo · empate {Math.round(p.draw)}%</p>
                </div>
              )}
            </button>
          );
        })}
      </div>

      <p className="text-[11px] text-slate-500 mt-1">
        {loggedIn
          ? 'La IA redacta una lectura rápida de cada partido.'
          : 'El análisis completo y la lectura de la IA se desbloquean con una cuenta gratuita.'}
      </p>
    </section>
  );
}
