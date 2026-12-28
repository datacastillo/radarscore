'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';
import { Lock, Camera, ShieldCheck, Cpu, Bell, Trophy, Zap, Target, ArrowRight } from 'lucide-react';

// Secciones de la portada debajo del hero. Todo lo numérico viene de la base
// de datos real; si no hay datos suficientes, se muestra una invitación en
// lugar de cifras que se vean pobres o inventadas.

export interface TopTipster {
  username: string;
  avatar_url: string | null;
  win_rate: number | null;
  yield_rate: number | null;
  total_picks: number | null;
}

const fmt = (n: number | null | undefined) => (typeof n === 'number' ? Math.round(n * 10) / 10 : 0);

function Heading({ children, sub }: { children: ReactNode; sub?: string }) {
  return (
    <div className="max-w-2xl">
      <h2 className="font-black italic uppercase tracking-[-0.03em] leading-[0.95] text-white text-3xl sm:text-5xl">
        {children}
      </h2>
      {sub && <p className="mt-4 text-sm sm:text-base text-slate-400 leading-relaxed">{sub}</p>}
    </div>
  );
}

export default function LandingSections({
  tipsters,
  totalPicks,
  totalTipsters,
  loggedIn,
  onPublish,
}: {
  tipsters: TopTipster[];
  totalPicks: number | null;
  totalTipsters: number | null;
  loggedIn: boolean;
  onPublish: () => void;
}) {
  const showStats = (totalPicks ?? 0) >= 25 && (totalTipsters ?? 0) >= 10;

  // Podio: el 1.º al centro en pantallas anchas.
  const ranked = tipsters.map((t, i) => ({ ...t, rank: i + 1 }));
  const podium = ranked.length === 3 ? [ranked[1], ranked[0], ranked[2]] : ranked;

  return (
    <>
      {/* CÓMO FUNCIONA */}
      <section className="px-4 sm:px-6 lg:px-8 max-w-6xl mx-auto py-20 sm:py-28">
        <Heading sub="Tres pasos. Sin trucos: lo que sellas es lo que cuenta.">
          Así se juega
          <span className="block text-transparent hs-outline">en RadarScore</span>
        </Heading>

        <div className="relative mt-12 grid md:grid-cols-3 gap-5">
          <div
            aria-hidden="true"
            className="hidden md:block absolute left-[17%] right-[17%] top-[3.4rem] border-t-2 border-dashed border-emerald-400/30"
          />
          {[
            {
              n: '1',
              icon: Target,
              title: 'Elige el partido',
              text: 'Revisa la cartelera y las probabilidades del modelo. Es gratis con una cuenta.',
            },
            {
              n: '2',
              icon: Lock,
              title: 'Sella tu pick',
              text: 'Antes del pitazo, con tu cuota, tu monto y la captura de tu boleto. Después ya no se edita ni se borra.',
            },
            {
              n: '3',
              icon: Trophy,
              title: 'Sube en el ranking',
              text: 'Al terminar el partido se verifica el resultado y tu yield y tu win rate se actualizan solos.',
            },
          ].map((s) => (
            <div
              key={s.n}
              className="relative rounded-3xl border border-white/10 bg-[#0a0f1c]/80 p-6 sm:p-7 backdrop-blur-sm"
            >
              <div className="flex items-start justify-between">
                <span className="hs-outline text-transparent text-7xl font-black italic leading-none">{s.n}</span>
                <span className="w-11 h-11 rounded-2xl bg-emerald-400/10 border border-emerald-400/25 flex items-center justify-center text-emerald-300">
                  <s.icon className="w-5 h-5" />
                </span>
              </div>
              <h3 className="mt-5 text-xl font-black text-white">{s.title}</h3>
              <p className="mt-2 text-sm text-slate-400 leading-relaxed">{s.text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* MEJORES TIPSTERS */}
      <section className="relative px-4 sm:px-6 lg:px-8 py-20 sm:py-28 overflow-hidden border-y border-white/[0.06] bg-gradient-to-b from-[#05080f] to-[#07110d]">
        <div aria-hidden="true" className="absolute left-1/2 -translate-x-1/2 -top-24 w-[700px] h-[320px] rounded-full bg-amber-300/10 blur-[110px] pointer-events-none" />
        <div className="relative max-w-6xl mx-auto">
          <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-5">
            <Heading sub="Ranking con picks ya resueltos. Se necesitan al menos 5 para clasificar.">
              Los que ya
              <span className="block text-transparent hs-outline">lo probaron</span>
            </Heading>
            <Link
              href="/ranking"
              className="shrink-0 inline-flex items-center gap-2 rounded-2xl border border-white/15 bg-white/[0.06] hover:bg-white/[0.12] px-5 py-3 text-sm font-bold text-white transition"
            >
              Ver ranking completo <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          {podium.length > 0 ? (
            <div className="mt-12 grid sm:grid-cols-3 gap-5 sm:items-end">
              {podium.map((t) => {
                const first = t.rank === 1;
                return (
                  <Link
                    key={t.username}
                    href={`/perfil/${t.username}`}
                    className={`group relative rounded-3xl border p-6 text-center transition hover:-translate-y-1 ${
                      first
                        ? 'sm:pt-10 sm:pb-9 border-amber-300/50 bg-gradient-to-b from-amber-300/[0.12] to-[#0a0f1c] shadow-[0_30px_80px_-30px_rgba(251,191,36,0.55)]'
                        : 'border-white/10 bg-[#0a0f1c]/80'
                    }`}
                  >
                    <div className="absolute -top-4 left-1/2 -translate-x-1/2">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-black ${
                          first ? 'bg-amber-300 text-black' : 'bg-slate-700 text-white'
                        }`}
                      >
                        {first && <Trophy className="w-3.5 h-3.5" />} #{t.rank}
                      </span>
                    </div>

                    {t.avatar_url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={t.avatar_url}
                        alt=""
                        className={`mx-auto rounded-full object-cover border-2 ${
                          first ? 'w-20 h-20 border-amber-300' : 'w-16 h-16 border-white/20'
                        }`}
                      />
                    ) : (
                      <div
                        className={`mx-auto rounded-full flex items-center justify-center font-black text-white bg-emerald-600/40 border-2 ${
                          first ? 'w-20 h-20 text-3xl border-amber-300' : 'w-16 h-16 text-2xl border-white/20'
                        }`}
                      >
                        {t.username.charAt(0).toUpperCase()}
                      </div>
                    )}

                    <p className="mt-4 text-base font-black text-white truncate">@{t.username}</p>

                    <p
                      className={`mt-3 font-black italic tabular-nums leading-none ${
                        (t.yield_rate ?? 0) >= 0 ? 'text-emerald-300' : 'text-rose-300'
                      } ${first ? 'text-5xl' : 'text-4xl'}`}
                    >
                      {(t.yield_rate ?? 0) > 0 ? '+' : ''}
                      {fmt(t.yield_rate)}%
                    </p>
                    <p className="text-[11px] text-slate-400 mt-1">Yield</p>

                    <div className="mt-4 flex items-center justify-center gap-5 text-xs text-slate-300">
                      <span>
                        <b className="text-white">{fmt(t.win_rate)}%</b> acierto
                      </span>
                      <span>
                        <b className="text-white">{t.total_picks ?? 0}</b> picks
                      </span>
                    </div>
                  </Link>
                );
              })}
            </div>
          ) : (
            <div className="mt-12 rounded-3xl border border-dashed border-white/15 bg-white/[0.02] p-10 text-center space-y-4">
              <p className="text-xl font-black text-white">El ranking arranca con tus primeros 5 picks resueltos.</p>
              <p className="text-sm text-slate-400 max-w-md mx-auto">
                Todavía nadie ha completado los picks necesarios. El primer lugar está libre.
              </p>
              <button
                onClick={onPublish}
                className="inline-flex items-center gap-2 bg-emerald-400 hover:bg-emerald-300 text-black font-black px-6 py-3 rounded-2xl text-sm cursor-pointer transition active:scale-95"
              >
                <Zap className="w-4 h-4 fill-black" /> Publicar mi primer pick
              </button>
            </div>
          )}

          {showStats && (
            <div className="mt-12 flex flex-wrap justify-center gap-x-12 gap-y-4 text-center">
              <div>
                <p className="text-4xl font-black italic text-white tabular-nums">{totalTipsters}</p>
                <p className="text-xs text-slate-400">tipsters registrados</p>
              </div>
              <div>
                <p className="text-4xl font-black italic text-white tabular-nums">{totalPicks}</p>
                <p className="text-xs text-slate-400">picks publicados</p>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* POR QUÉ CONFIAR */}
      <section className="px-4 sm:px-6 lg:px-8 max-w-6xl mx-auto py-20 sm:py-28">
        <Heading sub="Un ranking solo vale si nadie puede maquillarlo. Por eso está hecho así.">
          Por qué se puede
          <span className="block text-transparent hs-outline">creer en él</span>
        </Heading>

        <div className="mt-12 grid lg:grid-cols-3 gap-5">
          {/* Principal */}
          <div className="relative lg:col-span-2 rounded-3xl border border-emerald-400/30 bg-gradient-to-br from-emerald-400/[0.10] via-[#0a0f1c] to-[#0a0f1c] p-7 sm:p-9 overflow-hidden">
            <div
              aria-hidden="true"
              className="absolute -right-6 -top-4 rotate-[10deg] rounded-xl border-[5px] border-double border-[#e0452b]/60 px-5 py-2 text-3xl sm:text-4xl font-black tracking-[0.12em] text-[#e0452b]/60 select-none"
            >
              SELLADO
            </div>
            <span className="w-12 h-12 rounded-2xl bg-emerald-400/15 border border-emerald-400/30 flex items-center justify-center text-emerald-300">
              <Lock className="w-6 h-6" />
            </span>
            <h3 className="mt-6 text-2xl sm:text-3xl font-black text-white max-w-md leading-tight">
              Tu historial no se puede maquillar.
            </h3>
            <p className="mt-3 text-sm sm:text-base text-slate-300 max-w-lg leading-relaxed">
              Cada pick se publica antes del partido, con su hora y su cuota. No existe un botón para editarlo ni para borrarlo; solo la moderación retira picks reportados por spam o por capturas falsas.
            </p>
          </div>

          <div className="rounded-3xl border border-white/10 bg-[#0a0f1c]/80 p-7">
            <span className="w-11 h-11 rounded-2xl bg-sky-400/10 border border-sky-400/25 flex items-center justify-center text-sky-300">
              <Camera className="w-5 h-5" />
            </span>
            <h3 className="mt-5 text-lg font-black text-white">La captura de tu boleto</h3>
            <p className="mt-2 text-sm text-slate-400 leading-relaxed">
              Sube la foto de tu apuesta y queda a la vista de todos, junto a tu pick. La prueba va pegada al resultado.
            </p>
          </div>

          <div className="rounded-3xl border border-white/10 bg-[#0a0f1c]/80 p-7">
            <span className="w-11 h-11 rounded-2xl bg-emerald-400/10 border border-emerald-400/25 flex items-center justify-center text-emerald-300">
              <ShieldCheck className="w-5 h-5" />
            </span>
            <h3 className="mt-5 text-lg font-black text-white">Resultados verificados</h3>
            <p className="mt-2 text-sm text-slate-400 leading-relaxed">
              Los picks se resuelven con el marcador oficial. Tu yield y tu win rate salen de ahí, no de lo que tú digas.
            </p>
          </div>

          <div className="rounded-3xl border border-white/10 bg-[#0a0f1c]/80 p-7">
            <span className="w-11 h-11 rounded-2xl bg-cyan-400/10 border border-cyan-400/25 flex items-center justify-center text-cyan-300">
              <Cpu className="w-5 h-5" />
            </span>
            <h3 className="mt-5 text-lg font-black text-white">Un modelo con números</h3>
            <p className="mt-2 text-sm text-slate-400 leading-relaxed">
              Probabilidades con Poisson y Dixon-Coles para cada partido. Son estimaciones, no promesas, y no incluyen lesiones ni alineaciones.
            </p>
          </div>

          <div className="rounded-3xl border border-white/10 bg-[#0a0f1c]/80 p-7">
            <span className="w-11 h-11 rounded-2xl bg-amber-400/10 border border-amber-400/25 flex items-center justify-center text-amber-300">
              <Bell className="w-5 h-5" />
            </span>
            <h3 className="mt-5 text-lg font-black text-white">Aviso cuando se resuelve</h3>
            <p className="mt-2 text-sm text-slate-400 leading-relaxed">
              Cuando se resuelve uno de tus picks te llega una notificación, con celebración incluida si ganaste.
            </p>
          </div>
        </div>
      </section>

      {/* CIERRE */}
      <section className="px-4 sm:px-6 lg:px-8 max-w-6xl mx-auto pb-20 sm:pb-28">
        <div className="relative overflow-hidden rounded-[32px] border border-white/10 bg-[#050810] px-6 py-16 sm:py-24 text-center">
          <div aria-hidden="true" className="absolute inset-0 pointer-events-none">
            <div className="hs-beam hs-beam-l" />
            <div className="hs-beam hs-beam-r" />
            <div className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-emerald-500/20 to-transparent" />
          </div>
          <div className="relative space-y-6">
            <h2 className="font-black italic uppercase tracking-[-0.035em] leading-[0.92] text-white text-4xl sm:text-6xl">
              Tu primer pick,
              <span className="block text-transparent hs-outline">sellado hoy.</span>
            </h2>
            <p className="text-sm sm:text-base text-slate-300 max-w-md mx-auto">
              Es gratis. Con la captura de tu boleto y un resultado que nadie puede cambiar.
            </p>
            <div className="flex flex-col sm:flex-row gap-3 justify-center pt-2">
              <button
                onClick={onPublish}
                className="bg-emerald-400 hover:bg-emerald-300 text-black font-black px-8 py-4 rounded-2xl text-sm flex items-center justify-center gap-2.5 shadow-[0_10px_40px_-8px_rgba(16,229,138,0.7)] active:scale-95 transition cursor-pointer"
              >
                <Zap className="w-5 h-5 fill-black" />
                {loggedIn ? 'Publicar un pick' : 'Crear mi cuenta gratis'}
              </button>
              <Link
                href="/ranking"
                className="bg-white/[0.06] hover:bg-white/[0.12] text-white border border-white/15 px-8 py-4 rounded-2xl text-sm font-bold transition flex items-center justify-center"
              >
                Ver el ranking
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* PIE */}
      <footer className="border-t border-white/[0.08] py-10 px-4 text-center text-xs text-slate-500 space-y-4">
        <div className="flex items-center justify-center gap-2 font-black text-sm text-white">
          <span>Radar</span>
          <span className="text-emerald-400">Score</span>
        </div>
        <nav className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-slate-400">
          <Link href="/comunidad" className="hover:text-white">Comunidad</Link>
          <Link href="/partidos" className="hover:text-white">Partidos</Link>
          <Link href="/ranking" className="hover:text-white">Ranking</Link>
          <Link href="/privacidad" className="hover:text-white">Privacidad</Link>
          <Link href="/terminos" className="hover:text-white">Términos</Link>
        </nav>
        <p>© 2026 RadarScore</p>
        <p className="text-[10px] text-slate-600 max-w-md mx-auto">
          Solo para mayores de 18 años. Juega con responsabilidad: las decisiones finales son tuyas y las probabilidades del modelo son estimaciones, no garantías.
        </p>
      </footer>
    </>
  );
}
