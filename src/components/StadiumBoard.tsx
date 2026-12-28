'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';

// Marcador de estadio: muestra los últimos picks REALES sellados por la
// comunidad con letras que giran, como un tablero de estadio. No inventa
// nada: si no hay picks, muestra una invitación a publicar el primero.

const GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';

interface BoardTicket {
  id: string;
  match_title: string | null;
  selection: string | null;
  odds: number | null;
  status: string | null;
  image_url: string | null;
  created_at: string;
  profiles: { username: string | null } | { username: string | null }[] | null;
}

const NOISE = new Set(['FC', 'CF', 'AFC', 'CD', 'SC', 'AC', 'AS', 'SD', 'UD', 'RC', 'SL', 'CA']);

function shortTeam(name: string): string {
  const clean = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/[^A-Z0-9 ]/g, ' ')
    .split(/\s+/)
    .filter((w) => w && !NOISE.has(w))
    .join(' ');
  return (clean || name.toUpperCase()).slice(0, 9).trim();
}

function matchLabel(title: string | null): string {
  if (!title) return 'PARTIDO';
  const parts = title.split(/\s+vs\.?\s+/i);
  if (parts.length === 2) return `${shortTeam(parts[0])}-${shortTeam(parts[1])}`.slice(0, 20);
  return shortTeam(title).slice(0, 20);
}

function oddsLabel(odds: number | null): string {
  if (!odds || odds <= 1) return '';
  return odds >= 10 ? `@${odds.toFixed(1)}` : `@${odds.toFixed(2)}`;
}

function usernameOf(t: BoardTicket): string {
  const p = Array.isArray(t.profiles) ? t.profiles[0] : t.profiles;
  return p?.username || 'tipster';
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

function FlapCell({
  char,
  delay,
  run,
  reduced,
  tone,
}: {
  char: string;
  delay: number;
  run: number;
  reduced: boolean;
  tone: 'amber' | 'light';
}) {
  const [shown, setShown] = useState(reduced || char === ' ' ? char : ' ');
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (reduced || char === ' ') {
      setShown(char);
      return;
    }
    const timers: ReturnType<typeof setTimeout>[] = [];
    const steps = 4 + Math.floor(Math.random() * 3);
    for (let i = 0; i <= steps; i++) {
      timers.push(
        setTimeout(() => {
          setShown(i === steps ? char : GLYPHS[Math.floor(Math.random() * GLYPHS.length)]);
          setTick((n) => n + 1);
        }, delay + i * 55)
      );
    }
    return () => timers.forEach(clearTimeout);
  }, [char, run, delay, reduced]);

  return (
    <span
      className="relative inline-flex items-center justify-center w-[12px] sm:w-[17px] h-[21px] sm:h-[30px] rounded-[3px] bg-[#0b1120] border border-white/[0.06] overflow-hidden"
      aria-hidden="true"
    >
      <span
        key={tick}
        className={`flap-face font-mono font-black text-[12px] sm:text-[17px] leading-none ${
          tone === 'amber' ? 'text-amber-300' : 'text-slate-100'
        }`}
      >
        {shown === ' ' ? '\u00A0' : shown}
      </span>
      <span className="absolute inset-x-0 top-1/2 h-px bg-black/70" />
    </span>
  );
}

function FlapText({
  text,
  width,
  run,
  baseDelay,
  reduced,
  tone,
  align = 'left',
  label,
}: {
  text: string;
  width: number;
  run: number;
  baseDelay: number;
  reduced: boolean;
  tone: 'amber' | 'light';
  align?: 'left' | 'right';
  label: string;
}) {
  const padded = align === 'right' ? text.padStart(width, ' ') : text.padEnd(width, ' ');
  return (
    <span className="inline-flex gap-[2px]" role="text" aria-label={label}>
      {padded
        .slice(0, width)
        .split('')
        .map((c, i) => (
          <FlapCell key={i} char={c} delay={baseDelay + i * 28} run={run} reduced={reduced} tone={tone} />
        ))}
    </span>
  );
}

const STATUS_CHIP: Record<string, { label: string; cls: string }> = {
  PENDING: { label: 'Sellado', cls: 'text-amber-300 border-amber-400/30 bg-amber-400/10' },
  WIN: { label: 'Ganado', cls: 'text-emerald-300 border-emerald-400/30 bg-emerald-400/10' },
  WON: { label: 'Ganado', cls: 'text-emerald-300 border-emerald-400/30 bg-emerald-400/10' },
  LOSS: { label: 'Perdido', cls: 'text-rose-300 border-rose-400/30 bg-rose-400/10' },
  LOST: { label: 'Perdido', cls: 'text-rose-300 border-rose-400/30 bg-rose-400/10' },
  VOID: { label: 'Nulo', cls: 'text-slate-300 border-slate-400/30 bg-slate-400/10' },
};

export default function StadiumBoard({ onPublish }: { onPublish: () => void }) {
  const reduced = useReducedMotion();
  const [tickets, setTickets] = useState<BoardTicket[] | null>(null);
  const [runs, setRuns] = useState<number[]>([0, 0, 0, 0, 0]);
  const [focus, setFocus] = useState(0);
  const topId = useRef<string | null>(null);

  useEffect(() => {
    let alive = true;
    const load = async () => {
      const { data } = await supabase
        .from('tickets')
        .select('id, match_title, selection, odds, status, image_url, created_at, profiles(username)')
        .order('created_at', { ascending: false })
        .limit(5);
      if (!alive || !data) return;
      const list = data as unknown as BoardTicket[];
      setTickets(list);
      if (topId.current && list[0] && list[0].id !== topId.current) {
        // Llegó un pick nuevo: se vuelve a girar todo el tablero.
        setRuns((r) => r.map((n) => n + 1));
        setFocus(0);
      }
      topId.current = list[0]?.id ?? null;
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

  // Cada pocos segundos el resaltado pasa a la siguiente fila y esa fila gira.
  useEffect(() => {
    if (reduced || !tickets || tickets.length < 2) return;
    const id = setInterval(() => {
      if (document.hidden) return;
      setFocus((f) => {
        const next = (f + 1) % tickets.length;
        setRuns((r) => r.map((n, i) => (i === next ? n + 1 : n)));
        return next;
      });
    }, 6500);
    return () => clearInterval(id);
  }, [reduced, tickets]);

  return (
    <div className="relative rounded-3xl border border-white/10 bg-[#0a0f1c]/90 backdrop-blur-sm shadow-[0_30px_80px_-30px_rgba(16,185,129,0.35)] overflow-hidden">
      <div className="flex items-center justify-between gap-3 px-4 sm:px-5 py-3 border-b border-white/[0.07]">
        <div className="flex items-center gap-2.5">
          <span className="relative flex h-2.5 w-2.5">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-60" />
            <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-400" />
          </span>
          <h2 className="text-sm font-extrabold text-white tracking-tight">Últimos picks sellados</h2>
        </div>
        <span className="text-[11px] text-slate-400">Se actualiza solo</span>
      </div>

      <div className="p-3 sm:p-4 space-y-2.5">
        {tickets === null && (
          <div className="space-y-2.5" aria-hidden="true">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-[74px] sm:h-[88px] rounded-2xl bg-white/[0.03] animate-pulse" />
            ))}
          </div>
        )}

        {tickets !== null && tickets.length === 0 && (
          <div className="px-4 py-10 text-center space-y-3">
            <p className="text-sm font-bold text-white">Aún no hay picks publicados.</p>
            <p className="text-xs text-slate-400 max-w-xs mx-auto">
              El primero que se selle aparecerá aquí, con su hora y su cuota.
            </p>
            <button
              onClick={onPublish}
              className="mt-1 bg-emerald-500 hover:bg-emerald-400 text-black font-black px-5 py-2.5 rounded-xl text-xs cursor-pointer transition"
            >
              Publicar el primer pick
            </button>
          </div>
        )}

        {tickets?.map((t, i) => {
          const active = i === focus;
          const chip = STATUS_CHIP[(t.status || 'PENDING').toUpperCase()] || STATUS_CHIP.PENDING;
          const time = new Date(t.created_at).toLocaleString([], {
            day: '2-digit',
            month: 'short',
            hour: '2-digit',
            minute: '2-digit',
          });
          const odds = oddsLabel(t.odds);
          return (
            <div
              key={t.id}
              className={`rounded-2xl px-3 sm:px-4 py-3 border transition-colors duration-500 ${
                active ? 'border-amber-400/40 bg-amber-400/[0.05]' : 'border-white/[0.06] bg-white/[0.02]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <FlapText
                  text={matchLabel(t.match_title)}
                  width={20}
                  run={runs[i] ?? 0}
                  baseDelay={i * 140}
                  reduced={reduced}
                  tone="light"
                  label={t.match_title || 'Partido'}
                />
                {odds && (
                  <FlapText
                    text={odds}
                    width={5}
                    run={runs[i] ?? 0}
                    baseDelay={i * 140 + 500}
                    reduced={reduced}
                    tone="amber"
                    align="right"
                    label={`Cuota ${odds.replace('@', '')}`}
                  />
                )}
              </div>
              <div className="mt-2 flex items-center justify-between gap-3 text-[11px] sm:text-xs">
                <span className="truncate text-slate-200">
                  {t.selection && t.selection !== 'Ver Ticket' ? (
                    <>
                      <span className="text-slate-500">Pick: </span>
                      <span className="font-bold text-amber-200">{t.selection}</span>
                    </>
                  ) : (
                    <span className="text-slate-500">Boleto adjunto</span>
                  )}
                </span>
                <span className="flex items-center gap-1.5 shrink-0">
                  {t.image_url && (
                    <span className="px-1.5 py-0.5 rounded border border-sky-400/30 bg-sky-400/10 text-sky-300 font-bold text-[10px]">
                      Con captura
                    </span>
                  )}
                  <span className={`px-1.5 py-0.5 rounded border font-bold text-[10px] ${chip.cls}`}>{chip.label}</span>
                </span>
              </div>
              <p className="mt-1 text-[10px] sm:text-[11px] text-slate-500">
                @{usernameOf(t)} · {time}
              </p>
            </div>
          );
        })}
      </div>

      {tickets !== null && tickets.length > 0 && (
        <div className="px-4 sm:px-5 py-3 border-t border-white/[0.07] flex items-center justify-between gap-3">
          <p className="text-[11px] text-slate-400">Cada pick se sella antes del partido y no se puede editar.</p>
          <Link href="/comunidad" className="text-[11px] font-bold text-emerald-300 hover:text-emerald-200 shrink-0">
            Ver todos los picks
          </Link>
        </div>
      )}
    </div>
  );
}

// Líneas de campo muy tenues para el fondo de la portada.
// 'sport' queda preparado para cambiar a campo de fútbol americano más adelante.
export function FieldLines({ sport = 'futbol' }: { sport?: 'futbol' }) {
  if (sport !== 'futbol') return null;
  return (
    <svg
      aria-hidden="true"
      className="absolute inset-0 w-full h-full text-emerald-300 opacity-[0.07] pointer-events-none"
      viewBox="0 0 1200 700"
      preserveAspectRatio="xMidYMid slice"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
    >
      <rect x="60" y="50" width="1080" height="600" rx="6" />
      <line x1="600" y1="50" x2="600" y2="650" />
      <circle cx="600" cy="350" r="92" />
      <circle cx="600" cy="350" r="4" fill="currentColor" />
      <rect x="60" y="205" width="165" height="290" />
      <rect x="60" y="275" width="55" height="150" />
      <rect x="975" y="205" width="165" height="290" />
      <rect x="1085" y="275" width="55" height="150" />
      <path d="M225 305 A 92 92 0 0 1 225 395" />
      <path d="M975 305 A 92 92 0 0 0 975 395" />
    </svg>
  );
}
