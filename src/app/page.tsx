'use client';

import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import AuthModal from '@/components/AuthModal';
import { supabase } from '@/lib/supabase';
import { fetchRealMatches, isBookable } from '@/services/footballApi';
import { Match } from '@/data/mockMatches';
import StadiumHero from '@/components/StadiumBoard';
import UpcomingMatchesStrip from '@/components/UpcomingMatchesStrip';
import MatchModal from '@/components/MatchModal';
import LandingSections, { TopTipster } from '@/components/LandingSections';
import { BrainCircuit } from 'lucide-react';

export default function DefinitiveHomePage() {
  const [isAuthOpen, setIsAuthOpen] = useState(false);
  const [user, setUser] = useState<any>(null);
  const router = useRouter();

  const [booting, setBooting] = useState(true);
  const [bootProgress, setBootProgress] = useState(0);
  const [bootFade, setBootFade] = useState(false);

  const [upcoming, setUpcoming] = useState<Match[]>([]);
  const [selectedMatch, setSelectedMatch] = useState<Match | null>(null);
  // Partido que quiso abrir un visitante sin sesión: se abre al iniciar sesión.
  const pendingMatch = useRef<Match | null>(null);
  const [topTipsters, setTopTipsters] = useState<TopTipster[]>([]);
  const [totalTipsters, setTotalTipsters] = useState<number | null>(null);
  const [totalPicks, setTotalPicks] = useState<number | null>(null);

  useEffect(() => {
    const checkUserSession = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      setUser(user);
    };
    checkUserSession();

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      setUser(session?.user || null);
      if (event === 'SIGNED_IN') {
        if (pendingMatch.current) {
          setSelectedMatch(pendingMatch.current);
          pendingMatch.current = null;
          setIsAuthOpen(false);
        } else {
          router.push('/comunidad');
        }
      }
    });

    return () => {
      subscription.unsubscribe();
    };
  }, [router]);

  useEffect(() => {
    const progressInterval = setInterval(() => {
      setBootProgress((prev) => {
        if (prev >= 100) {
          clearInterval(progressInterval);
          setTimeout(() => setBootFade(true), 100);
          setTimeout(() => setBooting(false), 500);
          return 100;
        }
        return prev + 20;
      });
    }, 60);

    return () => clearInterval(progressInterval);
  }, []);

  // Datos reales de la portada: próximos partidos, mejores tipsters y conteos.
  useEffect(() => {
    const loadRealData = async () => {
      try {
        const [matchesResult, tipstersResult, tipstersCountResult, picksCountResult] = await Promise.all([
          fetchRealMatches(),
          supabase
            .from('profiles')
            .select('username, avatar_url, win_rate, yield_rate, total_picks')
            .gte('total_picks', 5)
            .order('yield_rate', { ascending: false })
            .limit(3),
          supabase.from('profiles').select('id', { count: 'exact', head: true }),
          supabase.from('tickets').select('id', { count: 'exact', head: true }).eq('review_status', 'approved'),
        ]);

        if (matchesResult && matchesResult.length > 0) {
          setUpcoming(
            matchesResult
              .filter(isBookable)
              .filter((m) => m.hasRealStats)
              .sort((x, y) => String(x.kickoff || '').localeCompare(String(y.kickoff || '')))
              .slice(0, 8)
          );
        }

        if (tipstersResult.data) setTopTipsters(tipstersResult.data as TopTipster[]);
        if (typeof tipstersCountResult.count === 'number') setTotalTipsters(tipstersCountResult.count);
        if (typeof picksCountResult.count === 'number') setTotalPicks(picksCountResult.count);
      } catch (err) {
        console.error('Error al cargar datos reales de la portada:', err);
      }
    };

    loadRealData();
  }, []);

  const handleAuthSuccess = () => {
    setIsAuthOpen(false);
    if (pendingMatch.current) {
      setSelectedMatch(pendingMatch.current);
      pendingMatch.current = null;
      return;
    }
    router.push('/comunidad');
  };

  const publish = () => (user ? router.push('/comunidad') : setIsAuthOpen(true));

  // El análisis del partido es solo para quienes tienen cuenta.
  const requestMatch = (m: Match) => {
    if (user) {
      setSelectedMatch(m);
    } else {
      pendingMatch.current = m;
      setIsAuthOpen(true);
    }
  };

  return (
    <div className="min-h-screen bg-[#07090E] text-white selection:bg-emerald-500 selection:text-black overflow-x-hidden relative font-sans antialiased">

      {booting && (
        <div 
          className={`fixed inset-0 z-[100] bg-[#07090E] flex flex-col items-center justify-center transition-opacity duration-500 ${
            bootFade ? 'opacity-0 pointer-events-none' : 'opacity-100'
          }`}
        >
          <div className="space-y-4 text-center max-w-xs px-4">
            <div className="flex items-center justify-center gap-2.5">
              <div className="w-11 h-11 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shadow-lg shadow-emerald-500/20">
                <BrainCircuit className="w-6 h-6 animate-pulse" />
              </div>
              <span className="font-black text-2xl tracking-tight text-white">
                Radar<span className="text-emerald-400">Score</span>
              </span>
            </div>

            <div className="space-y-2 pt-2">
              <div className="flex justify-between text-[11px] font-mono text-emerald-400 font-bold uppercase tracking-widest">
                <span>Cargando Motor Táctico</span>
                <span>{bootProgress}%</span>
              </div>
              <div className="w-full bg-gray-900/80 h-1.5 rounded-full overflow-hidden border border-gray-800">
                <div 
                  className="bg-gradient-to-r from-emerald-500 via-cyan-400 to-emerald-300 h-full transition-all duration-150 rounded-full"
                  style={{ width: `${bootProgress}%` }}
                />
              </div>
            </div>

            <span className="text-[10px] font-mono text-gray-500 tracking-wider block pt-1">
              PRO 2026 • ENGINE INITIALIZED
            </span>
          </div>
        </div>
      )}

      <style jsx>{`
        .bg-grid-pattern {
          background-image: radial-gradient(rgba(52, 211, 153, 0.12) 1px, transparent 1px);
          background-size: 32px 32px;
        }
      `}</style>

      <div className="fixed inset-0 bg-grid-pattern opacity-50 pointer-events-none -z-10" />
      <div className="fixed top-[-120px] left-1/2 -translate-x-1/2 w-[1000px] h-[550px] bg-emerald-500/15 blur-[160px] rounded-full pointer-events-none -z-10" />
      <div className="fixed top-1/3 -right-40 w-[500px] h-[500px] bg-cyan-500/10 blur-[160px] rounded-full pointer-events-none -z-10" />

      <StadiumHero
        loggedIn={!!user}
        onPublish={publish}
        onMatches={() => router.push('/partidos')}
      />

      <UpcomingMatchesStrip matches={upcoming} onSelect={requestMatch} loggedIn={!!user} />

      <LandingSections
        tipsters={topTipsters}
        totalPicks={totalPicks}
        totalTipsters={totalTipsters}
        loggedIn={!!user}
        onPublish={publish}
      />

      {selectedMatch && <MatchModal match={selectedMatch} onClose={() => setSelectedMatch(null)} />}

      <AuthModal
        isOpen={isAuthOpen}
        onClose={() => setIsAuthOpen(false)}
        onSuccess={handleAuthSuccess}
      />

    </div>
  );
}
