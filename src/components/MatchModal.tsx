'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { Match } from '@/data/mockMatches';
import InfoTooltip from '@/components/InfoTooltip';

interface MatchModalProps {
  match: Match;
  onClose: () => void;
}


type Outcome = 'home' | 'draw' | 'away';

// Cuenta de 0 al valor al abrir la tarjeta. Respeta "reducir movimiento".
function useCountUp(target: number, ms = 800) {
  const [value, setValue] = useState(0);
  useEffect(() => {
    if (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setValue(target);
      return;
    }
    let raf = 0;
    const t0 = performance.now();
    const tick = (t: number) => {
      const p = Math.min(1, (t - t0) / ms);
      setValue(target * (1 - Math.pow(1 - p, 3)));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, ms]);
  return value;
}

function Pct({ value, className }: { value: number; className?: string }) {
  const v = useCountUp(value);
  return (
    <span className={className}>
      {Math.round(v)}
      <span className="text-[0.45em] font-bold opacity-70 ml-0.5">%</span>
    </span>
  );
}

const OUTCOME_STYLE: Record<Outcome, { text: string; bar: string; ring: string }> = {
  home: { text: 'text-emerald-400', bar: 'bg-emerald-400', ring: 'ring-emerald-400/60' },
  draw: { text: 'text-slate-300', bar: 'bg-slate-400', ring: 'ring-slate-300/60' },
  away: { text: 'text-amber-400', bar: 'bg-amber-400', ring: 'ring-amber-400/60' },
};

export default function MatchModal({ match, onClose }: MatchModalProps) {
  const router = useRouter();
  const [aiAnalysis, setAiAnalysis] = useState<string | null>(null);
  const [loadingAi, setLoadingAi] = useState<boolean>(true);
  const [isLoggedIn, setIsLoggedIn] = useState<boolean | null>(null); // null = aún verificando

  // Llamada a la API de análisis IA al abrir el Modal — SOLO si hay sesión activa
  useEffect(() => {
    async function fetchAnalysis() {
      setLoadingAi(true);

      const { data: { session } } = await supabase.auth.getSession();

      if (!session) {
        setIsLoggedIn(false);
        setLoadingAi(false);
        return;
      }

      setIsLoggedIn(true);

      // Solo se pide análisis con los números REALES del modelo; si falta
      // alguno no se inventan valores por defecto.
      const ai = match.aiPrediction;
      const probs = match.probs;
      if (
        !ai ||
        ai.xGHome === undefined ||
        ai.xGAway === undefined ||
        !probs
      ) {
        setAiAnalysis('No hay datos suficientes del modelo para redactar el análisis de este partido.');
        setLoadingAi(false);
        return;
      }

      try {
        const res = await fetch('/api/analyze', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${session.access_token}`,
          },
          body: JSON.stringify({
            homeTeam: match.homeTeam.name,
            awayTeam: match.awayTeam.name,
            league: match.league,
            xGHome: ai.xGHome,
            xGAway: ai.xGAway,
            homeWinProb: probs.home,
            drawProb: probs.draw,
            awayWinProb: probs.away,
            recommendedPick: ai.recommendation,
          }),
        });

        if (res.status === 401) {
          // La sesión expiró justo entre el check y la llamada
          setIsLoggedIn(false);
          return;
        }

        if (!res.ok) {
          setAiAnalysis('No se pudo generar el análisis en este momento.');
          return;
        }

        const data = await res.json();
        setAiAnalysis(data.analysis);
      } catch (error) {
        console.error('Error obteniendo análisis de IA:', error);
        setAiAnalysis('Análisis cuantitativo respaldado por la matriz de probabilidad Dixon-Coles.');
      } finally {
        setLoadingAi(false);
      }
    }

    fetchAnalysis();
  }, [match]);

  const ai = match.aiPrediction;
  const topScores = ai?.topCorrectScores;
  const probs = match.probs;
  const hasProbs = !!probs && (probs.home + probs.draw + probs.away) > 0;

  const [shown, setShown] = useState(false);
  const [myRead, setMyRead] = useState<Outcome | null>(null);

  useEffect(() => {
    const id = setTimeout(() => setShown(true), 60);
    return () => clearTimeout(id);
  }, []);

  // Cerrar con Escape
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const topOutcome: Outcome | null = useMemo(() => {
    if (!probs) return null;
    if (probs.home >= probs.draw && probs.home >= probs.away) return 'home';
    if (probs.away >= probs.draw) return 'away';
    return 'draw';
  }, [probs]);

  const rec = ai?.recommendation ?? '';
  const noPick = rec.startsWith('Sin selección');
  const isDouble = rec.startsWith('Doble');
  const verdict = noPick
    ? { label: 'Sin ventaja clara', note: 'Ninguna opción supera el umbral del modelo.' }
    : rec.startsWith('Doble')
    ? { label: 'Cobertura con empate', note: 'El favorito es claro, pero el empate pesa.' }
    : { label: 'Ventaja del modelo', note: 'Una opción supera el umbral del modelo.' };

  const columns: { key: Outcome; label: string; value: number }[] = probs
    ? [
        { key: 'home', label: match.homeTeam.name, value: probs.home },
        { key: 'draw', label: 'Empate', value: probs.draw },
        { key: 'away', label: match.awayTeam.name, value: probs.away },
      ]
    : [];

  const xgH = ai?.xGHome;
  const xgA = ai?.xGAway;
  const xgScale = 3.4; // tope del modelo
  const hasXg = xgH !== undefined && xgA !== undefined;

  const doubles = probs
    ? [
        { label: 'Local o empate', value: probs.home + probs.draw, isPick: isDouble && rec.includes(match.homeTeam.name) },
        { label: 'Visita o empate', value: probs.away + probs.draw, isPick: isDouble && rec.includes(match.awayTeam.name) },
        { label: 'Local o visita', value: probs.home + probs.away, isPick: false },
      ]
    : [];

  const maxScore = topScores && topScores.length > 0 ? Math.max(...topScores.map(s => s.probability)) : 0;

  const readNote =
    myRead && topOutcome
      ? myRead === topOutcome
        ? 'Tu lectura coincide con el resultado más probable del modelo.'
        : `Vas contra el modelo: le da ${probs![myRead]}% a tu lectura y ${probs![topOutcome]}% a la suya.`
      : 'Toca un tramo para marcar tu lectura. Solo la ves tú.';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-sm animate-fade-in"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`${match.homeTeam.name} contra ${match.awayTeam.name}`}
    >
      <div
        className="relative w-full max-w-xl bg-[#080b10] border border-zinc-800/90 rounded-2xl shadow-2xl overflow-y-auto custom-scrollbar max-h-[92vh]"
        onClick={e => e.stopPropagation()}
      >
        <button
          onClick={onClose}
          aria-label="Cerrar"
          className="absolute top-3 right-3 z-10 text-zinc-400 hover:text-white bg-zinc-900 w-8 h-8 rounded-full flex items-center justify-center border border-zinc-800 focus-visible:outline-2 focus-visible:outline-emerald-400"
        >
          ✕
        </button>

        {/* Partido */}
        <header className="px-5 pt-5 pb-4">
          <div className="flex items-center justify-between gap-3 pr-10">
            <span className="text-[11px] font-bold text-emerald-400">
              {match.flag} {match.league}
            </span>
            <span className="text-[11px] font-bold text-amber-300 bg-amber-500/10 px-2 py-0.5 rounded-md border border-amber-500/20">
              {match.time}
            </span>
          </div>

          <div className="mt-4 grid grid-cols-[1fr_auto_1fr] items-center gap-3">
            <div className="flex flex-col items-center text-center gap-1.5 min-w-0">
              <div className="w-14 h-14 rounded-full bg-zinc-900 border border-zinc-800 p-2 flex items-center justify-center">
                {match.homeTeam.logo ? (
                  <img src={match.homeTeam.logo} alt="" className="w-full h-full object-contain" />
                ) : (
                  <span className="font-bold text-xs">L</span>
                )}
              </div>
              <h3 className="font-black text-sm text-zinc-100 leading-tight">{match.homeTeam.name}</h3>
            </div>
            <span className="text-zinc-600 font-black text-sm">vs</span>
            <div className="flex flex-col items-center text-center gap-1.5 min-w-0">
              <div className="w-14 h-14 rounded-full bg-zinc-900 border border-zinc-800 p-2 flex items-center justify-center">
                {match.awayTeam.logo ? (
                  <img src={match.awayTeam.logo} alt="" className="w-full h-full object-contain" />
                ) : (
                  <span className="font-bold text-xs">V</span>
                )}
              </div>
              <h3 className="font-black text-sm text-zinc-100 leading-tight">{match.awayTeam.name}</h3>
            </div>
          </div>
        </header>

        {/* Marcador de probabilidades: el centro de la tarjeta */}
        <section className="px-5 pb-5">
          <div className="rounded-2xl border border-zinc-800 bg-gradient-to-b from-zinc-900/80 to-zinc-950 p-4">
            {hasProbs ? (
              <>
                <div className="grid grid-cols-3 gap-2">
                  {columns.map(c => {
                    const st = OUTCOME_STYLE[c.key];
                    const selected = myRead === c.key;
                    return (
                      <button
                        key={c.key}
                        type="button"
                        aria-pressed={selected}
                        aria-label={`Marcar tu lectura: ${c.label}, ${c.value}%`}
                        onClick={() => setMyRead(selected ? null : c.key)}
                        className={`rounded-xl px-1 py-2 text-center transition focus-visible:outline-2 focus-visible:outline-emerald-400 cursor-pointer ${
                          selected ? `bg-zinc-800/80 ring-2 ${st.ring}` : 'hover:bg-zinc-800/40'
                        }`}
                      >
                        <Pct value={c.value} className={`block font-mono tabular-nums text-3xl sm:text-4xl font-black leading-none ${st.text}`} />
                        <span className="mt-1.5 block text-[11px] font-semibold text-zinc-400 truncate">{c.label}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="mt-3 flex gap-[3px] h-3 rounded-full overflow-hidden bg-zinc-900">
                  {columns.map(c => (
                    <div
                      key={c.key}
                      className={`${OUTCOME_STYLE[c.key].bar} h-full transition-[width] duration-700 ease-out motion-reduce:transition-none ${
                        myRead && myRead !== c.key ? 'opacity-35' : ''
                      }`}
                      style={{ width: shown ? `${c.value}%` : '0%' }}
                    />
                  ))}
                </div>

                <p className="mt-3 text-[11px] text-zinc-400 min-h-[1.5rem]" aria-live="polite">{readNote}</p>
              </>
            ) : (
              <p className="text-xs text-zinc-400 text-center py-4">Sin probabilidades del modelo para este partido.</p>
            )}

            {/* Veredicto del modelo */}
            <div className="mt-3 pt-3 border-t border-zinc-800/80 flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] text-zinc-500">Selección del modelo</p>
                <p className={`text-sm font-black ${noPick ? 'text-zinc-300' : 'text-emerald-400'}`}>
                  {noPick ? verdict.label : rec}
                </p>
                <p className="text-[11px] text-zinc-500 mt-0.5">{verdict.note}</p>
              </div>
              <span className="shrink-0 inline-flex items-center gap-1 text-[11px] font-bold text-emerald-300 bg-emerald-500/10 px-2 py-1 rounded-lg border border-emerald-500/20">
                Favorito {ai?.confidence !== undefined ? `${ai.confidence}%` : '—'}
                <InfoTooltip text="Probabilidad que el modelo asigna al resultado más probable (local, empate o visita). En una prueba con 3,142 partidos pasados de 8 ligas, cuando el modelo daba entre 55% y 65%, el favorito ganó entre 61% y 67% de las veces. No es una garantía de resultado." />
              </span>
            </div>
          </div>
        </section>

        {/* Goles esperados */}
        {hasXg && (
          <section className="px-5 pb-5">
            <div className="flex items-center gap-1 text-xs font-bold text-zinc-300 mb-2">
              Goles esperados
              <InfoTooltip text="Estimación del modelo de cuántos goles anotaría cada equipo, a partir de sus goles a favor y en contra en la temporada y su racha reciente. No es el xG de tiros que publican los proveedores de datos." />
            </div>
            <div className="grid grid-cols-[2.5rem_1fr_2.5rem] items-center gap-2">
              <span className="font-mono tabular-nums text-sm font-black text-emerald-400 text-right">{xgH!.toFixed(2)}</span>
              <div className="grid grid-cols-2 gap-[3px] h-2.5">
                <div className="bg-zinc-800/80 rounded-l-full overflow-hidden flex justify-end">
                  <div
                    className="bg-emerald-400 h-full transition-[width] duration-700 ease-out motion-reduce:transition-none"
                    style={{ width: shown ? `${Math.min(100, (xgH! / xgScale) * 100)}%` : '0%' }}
                  />
                </div>
                <div className="bg-zinc-800/80 rounded-r-full overflow-hidden">
                  <div
                    className="bg-amber-400 h-full transition-[width] duration-700 ease-out motion-reduce:transition-none"
                    style={{ width: shown ? `${Math.min(100, (xgA! / xgScale) * 100)}%` : '0%' }}
                  />
                </div>
              </div>
              <span className="font-mono tabular-nums text-sm font-black text-amber-400">{xgA!.toFixed(2)}</span>
            </div>
          </section>
        )}

        {/* Forma reciente: últimos resultados reales de cada equipo */}
        {((match.homeTeam.last5?.length ?? 0) > 0 || (match.awayTeam.last5?.length ?? 0) > 0) && (
          <section className="px-5 pb-5">
            <div className="flex items-center gap-1 text-xs font-bold text-zinc-300 mb-2">
              Últimos partidos
              <InfoTooltip text="Resultados reales de los últimos partidos de cada equipo en las competiciones que seguimos (de más reciente a más antiguo). V = victoria, E = empate, D = derrota. Es información de contexto: el modelo de probabilidades no usa estos partidos." />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {[match.homeTeam, match.awayTeam].map((t, idx) => (
                <div key={idx} className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-3">
                  <p className="text-[11px] font-bold text-zinc-300 mb-2 truncate">{t.name}</p>
                  {(t.last5?.length ?? 0) > 0 ? (
                    <ul className="space-y-1">
                      {t.last5!.map((x, i) => (
                        <li key={i} className="flex items-center gap-2 text-[11px]">
                          <span
                            className={`w-4 h-4 rounded flex items-center justify-center text-[9px] font-black ${
                              x.r === 'V'
                                ? 'bg-emerald-500/20 text-emerald-400'
                                : x.r === 'E'
                                ? 'bg-amber-500/20 text-amber-400'
                                : 'bg-rose-500/20 text-rose-400'
                            }`}
                          >
                            {x.r}
                          </span>
                          <span className="font-mono tabular-nums text-zinc-200">{x.score}</span>
                          <span className="text-zinc-500 truncate">{x.home ? 'vs' : '@'} {x.opp}</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-[11px] text-zinc-600">Sin datos recientes.</p>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Doble oportunidad */}
        {hasProbs && (
          <section className="px-5 pb-5">
            <div className="text-xs font-bold text-zinc-300 mb-2">Doble oportunidad</div>
            <div className="grid grid-cols-3 gap-2">
              {doubles.map(d => {
                const isPick = d.isPick;
                return (
                  <div
                    key={d.label}
                    className={`rounded-xl border px-2 py-2 text-center ${
                      isPick ? 'border-emerald-500/50 bg-emerald-500/10' : 'border-zinc-800 bg-zinc-900/50'
                    }`}
                  >
                    <div className={`font-mono tabular-nums text-lg font-black ${isPick ? 'text-emerald-300' : 'text-zinc-200'}`}>
                      {d.value}%
                    </div>
                    <div className="text-[10px] text-zinc-500 leading-tight mt-0.5">{d.label}</div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Marcadores probables */}
        <section className="px-5 pb-5">
          <div className="flex items-center gap-1 text-xs font-bold text-zinc-300 mb-2">
            Marcadores más probables
            <InfoTooltip text="Probabilidad de cada marcador según el modelo de Poisson con ajuste Dixon-Coles. Los marcadores exactos son siempre improbables (rara vez pasan de 12%) y su acierto no se ha medido por separado." />
          </div>
          {topScores && topScores.length > 0 ? (
            <ul className="space-y-1.5">
              {topScores.map((sc, i) => (
                <li key={i} className="grid grid-cols-[3.25rem_1fr_3rem] items-center gap-2">
                  <span className="font-mono tabular-nums text-sm font-black text-white bg-zinc-800 rounded-md px-1.5 py-0.5 text-center">
                    {sc.homeGoals}–{sc.awayGoals}
                  </span>
                  <div className="h-2 rounded-full bg-zinc-900 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-[width] duration-700 ease-out motion-reduce:transition-none ${i === 0 ? 'bg-emerald-400' : 'bg-zinc-500'}`}
                      style={{ width: shown && maxScore > 0 ? `${(sc.probability / maxScore) * 100}%` : '0%' }}
                    />
                  </div>
                  <span className="font-mono tabular-nums text-xs text-zinc-400 text-right">{Number(sc.probability).toFixed(1)}%</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-xs text-zinc-500">Sin marcadores calculados para este partido.</p>
          )}
        </section>

        {/* Lectura rápida (IA) */}
        <section className="px-5 pb-5">
          <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-3.5">
            <div className="text-xs font-bold text-emerald-300 mb-1.5">Lectura rápida (IA)</div>
            {isLoggedIn === false ? (
              <div className="py-1.5 space-y-2.5">
                <p className="text-xs text-zinc-300">Inicia sesión gratis para leer el análisis redactado por IA de este partido.</p>
                <button
                  onClick={() => router.push('/?openAuth=true')}
                  className="bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs px-4 py-2 rounded-xl transition cursor-pointer active:scale-95 focus-visible:outline-2 focus-visible:outline-white"
                >
                  Iniciar sesión
                </button>
              </div>
            ) : loadingAi ? (
              <div className="space-y-1.5 animate-pulse" aria-label="Redactando el análisis">
                <div className="h-2.5 rounded bg-zinc-800 w-full" />
                <div className="h-2.5 rounded bg-zinc-800 w-11/12" />
                <div className="h-2.5 rounded bg-zinc-800 w-8/12" />
              </div>
            ) : (
              <p className="text-xs text-zinc-200 leading-relaxed">{aiAnalysis}</p>
            )}
            <p className="mt-2 text-[10px] text-zinc-500">
              Redactado por IA a partir de los números del modelo; no aporta información adicional.
            </p>
          </div>
          <p className="mt-3 text-[10px] text-zinc-600 leading-relaxed">
            Referencia: en 3,142 partidos pasados de 8 ligas, cuando el modelo daba al favorito entre 55% y 65%, el favorito ganó entre 61% y 67% de las veces. Es una estimación, no una garantía.
          </p>
        </section>

        {/* CTA */}
        <div className="px-5 pb-5">
          <Link
            href="/comunidad"
            className="w-full bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black py-3 rounded-xl transition text-sm flex items-center justify-center gap-2 shadow-lg shadow-emerald-500/20 focus-visible:outline-2 focus-visible:outline-white"
          >
            Publicar este pick en Comunidad
          </Link>
        </div>
      </div>
    </div>
  );
}
