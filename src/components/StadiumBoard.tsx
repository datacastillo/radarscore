'use client';

import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { Zap, Activity, Lock, Flame, Trophy } from 'lucide-react';

// Portada "noche de estadio" con un minijuego de penales.
// El visitante toca una esquina de la portería para patear; el portero se
// lanza a una esquina al azar. Es un juego: no guarda nada ni afecta el
// ranking, y la portada lo dice con claridad en el texto del juego.

const GOAL = { left: 17, top: 13, width: 66, height: 38 };
const zoneX = (c: number) => GOAL.left + (GOAL.width * (c + 0.5)) / 3;
const zoneY = (r: number) => GOAL.top + (GOAL.height * (r + 0.5)) / 2;

const ZONE_NAMES = [
  ['arriba a la izquierda', 'arriba al centro', 'arriba a la derecha'],
  ['abajo a la izquierda', 'abajo al centro', 'abajo a la derecha'],
];

type Phase = 'idle' | 'flying' | 'result';
type Cell = { r: number; c: number };

const BEST_KEY = 'radarscore_penal_record';

function PenaltyGame() {
  const [phase, setPhase] = useState<Phase>('idle');
  const [shot, setShot] = useState<Cell | null>(null);
  const [keeper, setKeeper] = useState<Cell | null>(null);
  const [result, setResult] = useState<'goal' | 'save' | null>(null);
  const [streak, setStreak] = useState(0);
  const [best, setBest] = useState(0);
  const [played, setPlayed] = useState(false);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  useEffect(() => {
    try {
      const v = Number(localStorage.getItem(BEST_KEY) || 0);
      if (Number.isFinite(v)) setBest(v);
    } catch {
      /* sin almacenamiento: el récord solo vive en esta visita */
    }
    const pending = timers.current;
    return () => pending.forEach(clearTimeout);
  }, []);

  const kick = (r: number, c: number) => {
    if (phase !== 'idle') return;
    const k: Cell = { r: Math.random() < 0.5 ? 0 : 1, c: Math.floor(Math.random() * 3) };
    setShot({ r, c });
    setKeeper(k);
    setPhase('flying');
    setPlayed(true);
    try {
      navigator.vibrate?.(15);
    } catch {
      /* sin vibración */
    }

    // El portero se vuelve un poco más listo con la racha.
    const help = Math.min(0.3, streak * 0.05);
    timers.current.push(
      setTimeout(() => {
        const saved = k.c === c && (k.r === r || Math.random() < 0.4 + help);
        setResult(saved ? 'save' : 'goal');
        setPhase('result');
        if (saved) {
          setStreak(0);
        } else {
          setStreak((s) => {
            const n = s + 1;
            setBest((b) => {
              if (n > b) {
                try {
                  localStorage.setItem(BEST_KEY, String(n));
                } catch {
                  /* sin almacenamiento */
                }
                return n;
              }
              return b;
            });
            return n;
          });
        }
      }, 560),
      setTimeout(() => {
        setPhase('idle');
        setShot(null);
        setKeeper(null);
        setResult(null);
      }, 2100)
    );
  };

  const flying = phase !== 'idle';
  const ball: CSSProperties =
    flying && shot
      ? { left: `${zoneX(shot.c)}%`, top: `${zoneY(shot.r)}%`, width: '4.4%' }
      : { left: '50%', top: '87%', width: '11%' };
  const kp: CSSProperties =
    flying && keeper
      ? {
          left: `${zoneX(keeper.c)}%`,
          top: keeper.r === 0 ? '30%' : '40%',
          transform: `translate(-50%, -50%) rotate(${(keeper.c - 1) * 52}deg) scale(${keeper.c === 1 ? 1.15 : 1})`,
        }
      : { left: '50%', top: '40%', transform: 'translate(-50%, -50%) rotate(0deg) scale(1)' };

  const goal = result === 'goal';
  const stands = Array.from({ length: 30 }, (_, i) => ({
    x: (i * 37 + 11) % 97,
    y: (i * 17) % 9,
    d: (i * 0.37) % 3,
  }));

  return (
    <div className="relative w-full">
      <div
        className={`relative aspect-[5/4] sm:aspect-[4/3] w-full rounded-[28px] overflow-hidden border border-white/15 select-none ${
          goal ? 'hs-shake' : ''
        }`}
        style={{
          background: 'linear-gradient(to bottom, #03050a 0%, #06100d 14%, #0b3d24 30%, #0e6a3b 52%, #0a5a33 100%)',
          boxShadow: '0 40px 100px -30px rgba(16,229,138,0.45), inset 0 0 0 1px rgba(255,255,255,0.04)',
        }}
      >
        {/* Gradas con flashes de cámaras */}
        <div aria-hidden="true" className="absolute inset-x-0 top-0 h-[6%]">
          {stands.map((s, i) => (
            <span
              key={i}
              className="hs-flash-dot absolute w-[3px] h-[3px] rounded-full bg-white"
              style={{ left: `${s.x}%`, top: `${s.y * 10 + 6}%`, animationDelay: `${s.d}s` }}
            />
          ))}
        </div>

        {/* Valla publicitaria */}
        <div
          aria-hidden="true"
          className="absolute inset-x-0 flex items-center overflow-hidden bg-[#0b1326] border-y border-white/10"
          style={{ top: '6%', height: '5%' }}
        >
          <div className="hs-board flex w-max whitespace-nowrap text-[9px] sm:text-[11px] font-black tracking-[0.25em] text-emerald-300/80">
            {Array.from({ length: 10 }).map((_, i) => (
              <span key={i} className="px-4">
                RADARSCORE · SELLA TU PICK · NADIE LO EDITA ·
              </span>
            ))}
          </div>
        </div>

        {/* Césped con franjas y líneas */}
        <div
          aria-hidden="true"
          className="absolute inset-x-0"
          style={{
            top: '51%',
            bottom: 0,
            background: 'repeating-linear-gradient(0deg, #0e7a44 0 9%, #0a6a3a 9% 18%)',
            opacity: 0.75,
          }}
        />
        <svg
          aria-hidden="true"
          className="absolute inset-x-0 w-full"
          style={{ top: '51%', height: '49%' }}
          viewBox="0 0 100 49"
          preserveAspectRatio="none"
          fill="none"
          stroke="rgba(255,255,255,0.6)"
          strokeWidth="0.5"
        >
          <line x1="0" y1="0" x2="100" y2="0" />
          <polygon points="33,0 67,0 86,34 14,34" />
          <polygon points="41,0 59,0 64,11 36,11" />
          <path d="M 35 34 Q 50 44 65 34" />
        </svg>
        <span aria-hidden="true" className="absolute w-[1.4%] h-[1.4%] rounded-full bg-white/80" style={{ left: '50%', top: '80%', transform: 'translate(-50%,-50%)' }} />

        {/* Portería: red + zonas */}
        <div
          className="absolute"
          style={{ left: `${GOAL.left}%`, top: `${GOAL.top}%`, width: `${GOAL.width}%`, height: `${GOAL.height}%` }}
        >
          <div
            aria-hidden="true"
            className={`absolute inset-0 border-[4px] sm:border-[6px] border-b-0 border-slate-100 rounded-t-md shadow-[0_0_30px_rgba(255,255,255,0.25)] ${
              goal ? 'hs-net' : ''
            }`}
            style={{
              backgroundColor: 'rgba(255,255,255,0.05)',
              backgroundImage:
                'repeating-linear-gradient(45deg, rgba(255,255,255,0.22) 0 1px, transparent 1px 10px), repeating-linear-gradient(-45deg, rgba(255,255,255,0.22) 0 1px, transparent 1px 10px)',
            }}
          />
          <div className="absolute inset-0 grid grid-cols-3 grid-rows-2">
            {[0, 1].map((r) =>
              [0, 1, 2].map((c) => (
                <button
                  key={`${r}-${c}`}
                  onClick={() => kick(r, c)}
                  disabled={phase !== 'idle'}
                  aria-label={`Patear ${ZONE_NAMES[r][c]}`}
                  className={`group relative cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300 rounded-sm disabled:cursor-default ${
                    !played ? 'hs-zone-hint' : ''
                  }`}
                >
                  <span className="absolute inset-[6%] rounded-lg border-2 border-emerald-300/0 bg-emerald-300/0 group-hover:border-emerald-300/80 group-hover:bg-emerald-300/15 group-focus-visible:border-emerald-300/80 transition" />
                  <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-3 h-3 rounded-full bg-emerald-300/0 group-hover:bg-emerald-300 transition" />
                </button>
              ))
            )}
          </div>
        </div>

        {/* Portero */}
        <svg
          aria-hidden="true"
          viewBox="0 0 100 130"
          className="hs-keeper absolute pointer-events-none"
          style={{ width: '14%', ...kp }}
        >
          <line x1="35" y1="92" x2="30" y2="125" stroke="#0f172a" strokeWidth="11" strokeLinecap="round" />
          <line x1="65" y1="92" x2="70" y2="125" stroke="#0f172a" strokeWidth="11" strokeLinecap="round" />
          <rect x="27" y="36" width="46" height="60" rx="12" fill="#f59e0b" />
          <rect x="27" y="82" width="46" height="18" rx="6" fill="#0f172a" />
          <line x1="30" y1="44" x2="6" y2="22" stroke="#f59e0b" strokeWidth="11" strokeLinecap="round" />
          <line x1="70" y1="44" x2="94" y2="22" stroke="#f59e0b" strokeWidth="11" strokeLinecap="round" />
          <circle cx="5" cy="19" r="8" fill="#f8fafc" />
          <circle cx="95" cy="19" r="8" fill="#f8fafc" />
          <circle cx="50" cy="20" r="13" fill="#f2c9a0" />
          <path d="M37 18 Q50 4 63 18 Q50 12 37 18Z" fill="#1e293b" />
        </svg>

        {/* Balón */}
        <div
          key={phase === 'idle' ? 'idle' : 'fly'}
          aria-hidden="true"
          className={`hs-ball absolute aspect-square rounded-full pointer-events-none ${flying ? 'is-fly' : 'hs-ball-in'}`}
          style={{
            ...ball,
            transform: 'translate(-50%, -50%)',
            background:
              'radial-gradient(circle at 34% 30%, #ffffff 0 38%, #e5e7eb 62%, #9ca3af 100%)',
            boxShadow: '0 6px 14px rgba(0,0,0,0.55)',
          }}
        >
          <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[34%] h-[34%] bg-slate-800 [clip-path:polygon(50%_0,100%_38%,82%_100%,18%_100%,0_38%)]" />
        </div>

        {/* Sello: el tiro queda sellado */}
        {result && shot && (
          <span
            aria-hidden="true"
            className="hs-minstamp absolute pointer-events-none rounded-md border-2 border-[#e0452b] bg-[#f5f0e2] px-2 py-0.5 text-[10px] sm:text-xs font-black tracking-[0.2em] text-[#e0452b]"
            style={{ left: `${zoneX(shot.c)}%`, top: `${zoneY(shot.r) + 11}%` }}
          >
            SELLADO
          </span>
        )}

        {/* Destellos al marcar */}
        {goal && shot && (
          <>
            <span
              className="hs-ring absolute w-16 h-16 rounded-full border-2 border-emerald-300 pointer-events-none"
              style={{ left: `${zoneX(shot.c)}%`, top: `${zoneY(shot.r)}%` }}
            />
            {Array.from({ length: 22 }).map((_, i) => {
              const a = (i / 22) * Math.PI * 2;
              return (
                <span
                  key={i}
                  className="hs-spark absolute w-1.5 h-1.5 rounded-full pointer-events-none"
                  style={
                    {
                      left: `${zoneX(shot.c)}%`,
                      top: `${zoneY(shot.r)}%`,
                      background: ['#10e58a', '#fbbf24', '#ffffff'][i % 3],
                      '--dx': `${Math.cos(a) * (70 + (i % 4) * 28)}px`,
                      '--dy': `${Math.sin(a) * (55 + (i % 3) * 26)}px`,
                    } as CSSProperties
                  }
                />
              );
            })}
            <div className="hs-whiteflash absolute inset-0 bg-white pointer-events-none" />
          </>
        )}

        {/* Resultado */}
        {result && (
          <div className="absolute inset-x-0 top-[24%] flex flex-col items-center pointer-events-none hs-pop" aria-hidden="true">
            <span
              className={`font-black italic uppercase tracking-tight leading-none text-4xl sm:text-6xl ${
                goal ? 'text-white' : 'text-amber-300'
              }`}
              style={{ textShadow: goal ? '0 0 30px rgba(16,229,138,0.9), 0 4px 0 #047857' : '0 0 24px rgba(251,191,36,0.7), 0 4px 0 #92400e' }}
            >
              {goal ? '¡Goool!' : '¡Atajó!'}
            </span>
            {goal && streak >= 2 && (
              <span className="mt-1.5 text-xs sm:text-sm font-black text-emerald-200 flex items-center gap-1">
                <Flame className="w-4 h-4 text-amber-400" /> Racha de {streak}
              </span>
            )}
          </div>
        )}
        <p className="sr-only" aria-live="polite">
          {result ? (goal ? `Gol. Racha de ${streak}.` : 'El portero la atajó.') : ''}
        </p>

        {/* Indicación inicial */}
        {phase === 'idle' && !played && (
          <div className="absolute left-1/2 top-[57%] -translate-x-1/2 pointer-events-none">
            <span className="inline-block rounded-full bg-black/55 backdrop-blur px-3.5 py-1.5 text-[11px] sm:text-xs font-bold text-white border border-white/15">
              Toca una esquina para patear
            </span>
          </div>
        )}

        {/* Marcadores */}
        <div className="absolute left-3 bottom-3 flex items-center gap-2 rounded-xl bg-black/55 backdrop-blur px-3 py-2 border border-white/10">
          <Flame className={`w-5 h-5 ${streak > 0 ? 'text-amber-400' : 'text-slate-500'}`} />
          <div className="leading-none">
            <p className="text-[9px] font-bold text-slate-400">RACHA</p>
            <p className="text-xl font-black text-white tabular-nums">{streak}</p>
          </div>
        </div>
        <div className="absolute right-3 bottom-3 flex items-center gap-2 rounded-xl bg-black/55 backdrop-blur px-3 py-2 border border-white/10">
          <Trophy className="w-5 h-5 text-emerald-300" />
          <div className="leading-none">
            <p className="text-[9px] font-bold text-slate-400">TU RÉCORD</p>
            <p className="text-xl font-black text-white tabular-nums">{best}</p>
          </div>
        </div>
      </div>
      <p className="mt-2.5 text-center text-[11px] text-slate-500">
        Mientras decides tu pick, patea un penal. Es solo un juego: no se guarda ni cuenta en el ranking.
      </p>
    </div>
  );
}

export default function StadiumHero({
  loggedIn,
  onPublish,
  onMatches,
}: {
  loggedIn: boolean;
  onPublish: () => void;
  onMatches: () => void;
}) {
  return (
    <section className="relative overflow-hidden bg-[#04060c]">
      {/* Reflectores */}
      <div aria-hidden="true" className="absolute inset-0 pointer-events-none">
        <div className="hs-beam hs-beam-l" />
        <div className="hs-beam hs-beam-r" />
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
        <div className="absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-[#04060c]" />
      </div>

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-14 pb-16 sm:pt-20 sm:pb-24 grid lg:grid-cols-[0.92fr_1.08fr] gap-10 lg:gap-12 items-center">
        <div className="space-y-6 text-left">
          <h1 className="font-black italic uppercase leading-[0.92] tracking-[-0.035em] text-[2.6rem] sm:text-6xl lg:text-[3.6rem] xl:text-[4.2rem]">
            <span className="block text-white">Presumir es fácil.</span>
            <span className="block text-transparent hs-outline">Probarlo, no.</span>
          </h1>

          <p className="text-base sm:text-lg text-slate-300/90 max-w-lg leading-relaxed">
            RadarScore es donde los tipsters sellan su pick antes del partido, con hora y cuota. Nadie lo edita ni lo borra, y el ranking se arma solo con resultados verificados. Así se ve quién sabe de verdad.
          </p>

          <div className="flex flex-col sm:flex-row gap-3 pt-1">
            <button
              onClick={onPublish}
              className="w-full sm:w-auto bg-emerald-400 hover:bg-emerald-300 text-black font-black px-7 py-4 rounded-2xl transition flex items-center justify-center gap-2.5 text-sm whitespace-nowrap shadow-[0_10px_40px_-8px_rgba(16,229,138,0.7)] active:scale-95 cursor-pointer"
            >
              <Zap className="w-5 h-5 fill-black" />
              <span>{loggedIn ? 'Publicar un pick' : 'Publicar mi pick'}</span>
            </button>
            <button
              onClick={onMatches}
              className="w-full sm:w-auto bg-white/[0.06] hover:bg-white/[0.12] text-white border border-white/15 px-7 py-4 rounded-2xl transition font-bold flex items-center justify-center gap-2.5 text-sm whitespace-nowrap active:scale-95 cursor-pointer backdrop-blur"
            >
              <Activity className="w-5 h-5 text-emerald-400" />
              <span>Ver partidos</span>
            </button>
          </div>

          <p className="inline-flex items-center gap-1.5 text-xs text-slate-300/80">
            <Lock className="w-3.5 h-3.5 text-cyan-300" /> Cada pick se sella antes del partido
          </p>
        </div>

        <PenaltyGame />
      </div>
    </section>
  );
}
