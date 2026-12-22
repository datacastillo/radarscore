'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { Match } from '@/data/mockMatches';
import InfoTooltip from '@/components/InfoTooltip';

interface MatchModalProps {
  match: Match;
  onClose: () => void;
}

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
      const cornersTotal = ai?.corners?.expectedCornersTotal;
      if (
        !ai ||
        ai.xGHome === undefined ||
        ai.xGAway === undefined ||
        !probs ||
        cornersTotal === undefined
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
            cornersTotal,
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

  const corners = match.aiPrediction?.corners;
  const topScores = match.aiPrediction?.topCorrectScores;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in">
      <div className="relative w-full max-w-2xl bg-zinc-950 border border-zinc-800 rounded-2xl p-6 shadow-2xl overflow-y-auto max-h-[90vh]">
        {/* Botón de Cierre */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 text-zinc-400 hover:text-white text-lg font-bold bg-zinc-900 w-8 h-8 rounded-full flex items-center justify-center border border-zinc-800"
        >
          ✕
        </button>

        {/* Encabezado del Partido */}
        <div className="text-center mb-6">
          <span className="text-[10px] font-black tracking-widest text-emerald-400 uppercase bg-emerald-500/10 px-3 py-1 rounded-full border border-emerald-500/20">
            {match.flag} {match.league}
          </span>
          <div className="flex items-center justify-center gap-6 mt-4">
            <div className="text-center w-1/3">
              <div className="w-14 h-14 mx-auto mb-2 rounded-full bg-zinc-900 border border-zinc-800 p-2 flex items-center justify-center">
                {match.homeTeam.logo ? (
                  <img src={match.homeTeam.logo} alt={match.homeTeam.name} className="w-full h-full object-contain" />
                ) : (
                  <span className="font-bold text-xs">L</span>
                )}
              </div>
              <h3 className="font-black text-xs sm:text-sm text-zinc-100 truncate">{match.homeTeam.name}</h3>
            </div>

            <div className="text-center w-1/3">
              <span className="text-xs font-extrabold text-amber-400 bg-amber-500/10 px-2.5 py-1 rounded-md border border-amber-500/20">
                {match.time}
              </span>
              <div className="text-xs text-zinc-500 mt-2 font-mono flex items-center justify-center gap-1">
                <span>Goles esp.: {match.aiPrediction?.xGHome ?? '—'} - {match.aiPrediction?.xGAway ?? '—'}</span>
                <InfoTooltip text="Goles esperados (modelo): estimación de cuántos goles anotaría cada equipo a partir de sus goles a favor y en contra en la temporada y su racha reciente. No es el xG de tiros que publican los proveedores de datos." />
              </div>
            </div>

            <div className="text-center w-1/3">
              <div className="w-14 h-14 mx-auto mb-2 rounded-full bg-zinc-900 border border-zinc-800 p-2 flex items-center justify-center">
                {match.awayTeam.logo ? (
                  <img src={match.awayTeam.logo} alt={match.awayTeam.name} className="w-full h-full object-contain" />
                ) : (
                  <span className="font-bold text-xs">V</span>
                )}
              </div>
              <h3 className="font-black text-xs sm:text-sm text-zinc-100 truncate">{match.awayTeam.name}</h3>
            </div>
          </div>
        </div>

        {/* Banner de Análisis Táctico IA */}
        <div className="bg-gradient-to-r from-emerald-950/50 via-zinc-900 to-amber-950/40 border border-emerald-500/30 rounded-xl p-4 mb-6">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-black text-emerald-400 flex items-center gap-1.5">
              <span>🤖</span> ANÁLISIS TÁCTICO IA
            </span>
            <span className="text-[10px] bg-emerald-500/20 text-emerald-300 font-bold px-2 py-0.5 rounded flex items-center gap-1">
              Índice del modelo: {match.aiPrediction?.confidence !== undefined ? `${match.aiPrediction.confidence}%` : '—'}
              <InfoTooltip text="Qué tan clara es la ventaja de un equipo sobre el otro según el modelo. Un partido muy parejo (33%/33%/34%) da un índice bajo; una ventaja clara lo sube. No es la probabilidad de acertar ni una garantía de resultado." />
            </span>
          </div>

          {isLoggedIn === false ? (
            // Visitante sin sesión: CTA para registrarse en vez de gastar la cuota de IA
            <div className="py-3 text-center space-y-2.5">
              <p className="text-xs text-zinc-300">
                🔒 Inicia sesión gratis para desbloquear el análisis táctico con IA de este partido.
              </p>
              <button
                onClick={() => router.push('/?openAuth=true')}
                className="bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs px-4 py-2 rounded-xl transition cursor-pointer active:scale-95"
              >
                Iniciar sesión
              </button>
            </div>
          ) : loadingAi ? (
            <div className="py-3 text-center text-xs text-zinc-400 animate-pulse">
              Redactando el análisis...
            </div>
          ) : (
            <p className="text-xs text-zinc-200 leading-relaxed font-medium">
              "{aiAnalysis}"
            </p>
          )}

          <p className="mt-2 text-[10px] text-zinc-500">
            Texto redactado por IA a partir de los números del modelo; no aporta información adicional.
          </p>

          <div className="mt-3 pt-2 border-t border-zinc-800/80 flex justify-between items-center text-[11px]">
            <span className="text-zinc-400">Selección del modelo:</span>
            <span className="font-black text-emerald-400">{match.aiPrediction?.recommendation}</span>
          </div>
        </div>

        {/* Métricas Cuantitativas de Córners y Marcadores */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* Córners */}
          <div className="bg-zinc-900/60 border border-zinc-800 rounded-xl p-3.5 text-xs">
            <h4 className="font-extrabold text-amber-400 mb-2 flex items-center gap-1">
              <span>🚩</span> Córners estimados
              <InfoTooltip text="Aproximación del modelo derivada de la fuerza ofensiva y defensiva de cada equipo en goles. No hay datos reales de córners disponibles, así que no es un promedio medido." />
            </h4>
            <div className="space-y-1.5 text-zinc-300">
              <div className="flex justify-between">
                <span>Total Proyectado:</span>
                <span className="font-bold text-white">{corners?.expectedCornersTotal ?? '—'}</span>
              </div>
              <div className="flex justify-between">
                <span>Probabilidad +8.5 Córners:</span>
                <span className="font-bold text-emerald-400">{corners?.over85CornersProb !== undefined ? `${corners.over85CornersProb}%` : '—'}</span>
              </div>
              <div className="flex justify-between">
                <span>Probabilidad +9.5 Córners:</span>
                <span className="font-bold text-emerald-400">{corners?.over95CornersProb !== undefined ? `${corners.over95CornersProb}%` : '—'}</span>
              </div>
            </div>
          </div>

          {/* Marcadores Exactos Probables */}
          <div className="bg-zinc-900/60 border border-zinc-800 rounded-xl p-3.5 text-xs">
            <h4 className="font-extrabold text-emerald-400 mb-2 flex items-center gap-1">
              <span>🎯</span> Marcadores Exactos (Poisson)
              <InfoTooltip text="Usamos el modelo estadístico de Poisson (con un ajuste llamado Dixon-Coles, que corrige la probabilidad de marcadores bajos como 0-0 o 1-0) para calcular qué tan probable es cada resultado exacto." />
            </h4>
            <div className="space-y-1.5 text-zinc-300">
              {topScores && topScores.length > 0 ? (
                topScores.map((sc, i) => (
                  <div key={i} className="flex justify-between items-center">
                    <span className="font-mono bg-zinc-800 px-1.5 py-0.5 rounded text-white font-bold">
                      {sc.homeGoals} - {sc.awayGoals}
                    </span>
                    <span className="text-zinc-400">{sc.probability}% prob.</span>
                  </div>
                ))
              ) : (
                <div className="text-zinc-500">Calculando matriz...</div>
              )}
            </div>
          </div>
        </div>

        {/* CTA: Publicar este análisis en Comunidad */}
        <Link
          href="/comunidad"
          className="mt-5 w-full bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black py-2.5 rounded-xl transition text-xs flex items-center justify-center gap-2 shadow-lg shadow-emerald-500/20"
        >
          <span>🎯 Publicar este pick en Comunidad</span>
        </Link>
      </div>
    </div>
  );
}