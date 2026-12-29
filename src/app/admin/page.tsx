'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import InfoTooltip from '@/components/InfoTooltip';
import { 
  ShieldAlert, 
  CheckCircle2, 
  XCircle, 
  MinusCircle,
  Search, 
  Loader2, 
  RefreshCw,
  Rocket,
  Image as ImageIcon,
  ExternalLink,
  X,
  AlertTriangle
} from 'lucide-react';
import { avatarSrc } from '@/lib/avatarCatalog';

interface TicketAdmin {
  id: string;
  user_id: string;
  match_title: string;
  league: string;
  selection: string;
  odds: number;
  stake: number;
  potential_payout?: number;
  comment?: string;
  image_url?: string;
  is_dreamer?: boolean;
  status: string;
  created_at: string;
  match_id?: string | null;
  match_kickoff?: string | null;
  profiles?: {
    username: string;
    full_name: string;
    avatar_url: string;
  };
}

const PAGE_SIZE = 20;
const RESOLVE_AFTER_MS = 100 * 60 * 1000; // mismo margen que el trigger de la base de datos

// La hora de inicio la escribe el usuario: sirve de pista, no de prueba.
// La resolución automática sí compara contra la hora oficial del partido.
function kickoffInfo(t: TicketAdmin) {
  const start = t.match_kickoff ? Date.parse(t.match_kickoff) : NaN;
  if (!Number.isFinite(start)) return null;
  return {
    start,
    createdAfter: Date.parse(t.created_at) >= start,
    tooEarly: Date.now() < start + RESOLVE_AFTER_MS,
  };
}

export default function AdminPanelPage() {
  const router = useRouter();
  const [authChecking, setAuthChecking] = useState(true);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [offset, setOffset] = useState(0);
  const [tickets, setTickets] = useState<TicketAdmin[]>([]);
  const [filterMatch, setFilterMatch] = useState('');
  const [resolvingId, setResolvingId] = useState<string | null>(null);
  const [selectedImage, setSelectedImage] = useState<string | null>(null);

  // Pestañas: picks por revisar (aún no publicados) y picks aprobados por resolver
  const [tab, setTab] = useState<'review' | 'resolve'>('review');
  const [reviewingId, setReviewingId] = useState<string | null>(null);
  const [rejectTarget, setRejectTarget] = useState<TicketAdmin | null>(null);
  const [rejectNote, setRejectNote] = useState('');
  const [reviewError, setReviewError] = useState<string | null>(null);

  // Resolución automática (vista previa / ejecutar)
  const [autoLoading, setAutoLoading] = useState<'preview' | 'run' | null>(null);
  const [autoResult, setAutoResult] = useState<any>(null);
  const [autoError, setAutoError] = useState<string | null>(null);

  const runAuto = async (dry: boolean) => {
    setAutoLoading(dry ? 'preview' : 'run');
    setAutoError(null);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const res = await fetch('/api/cron/resolve-tickets', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session?.access_token || ''}`,
        },
        body: JSON.stringify({ dry }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Error al resolver.');
      setAutoResult(json);
      if (!dry) fetchPendingTickets(false);
    } catch (e: any) {
      setAutoError(e?.message || 'Error al resolver.');
    } finally {
      setAutoLoading(null);
    }
  };

  // Ticket + estatus en espera de confirmación antes de aplicarse
  const [pendingAction, setPendingAction] = useState<{
    ticket: TicketAdmin;
    status: 'WIN' | 'LOSS' | 'VOID';
  } | null>(null);

  useEffect(() => {
    const verifyAdminAndFetch = async () => {
      try {
        // 1. Verificar si hay usuario activo
        const { data: { session } } = await supabase.auth.getSession();
        
        if (!session) {
          router.push('/?openAuth=true');
          return;
        }

        // 2. Verificar si el usuario tiene rol de admin
        const { data: profile } = await supabase
          .from('profiles')
          .select('rol')
          .eq('id', session.user.id)
          .single();

        if (profile?.rol !== 'admin') {
          router.push('/comunidad');
          return;
        }

        // 3. Permisos confirmados -> Cargar tickets pendientes
        setAuthChecking(false);
      } catch (err) {
        console.error('Error al verificar permisos de admin:', err);
        router.push('/comunidad');
      }
    };

    verifyAdminAndFetch();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [router]);

  // Carga la lista de la pestaña activa cuando ya se confirmó que es admin
  useEffect(() => {
    if (authChecking) return;
    setFilterMatch('');
    fetchPendingTickets(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, authChecking]);

  const handleReview = async (ticket: TicketAdmin, approve: boolean, note?: string) => {
    setReviewingId(ticket.id);
    setReviewError(null);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const { data, error } = await supabase
        .from('tickets')
        .update({
          review_status: approve ? 'approved' : 'rejected',
          review_note: approve ? null : (note || '').trim() || null,
          reviewed_at: new Date().toISOString(),
          reviewed_by: session?.user?.id,
        })
        .eq('id', ticket.id)
        .eq('review_status', 'pending_review')
        .select('id');
      if (error) throw error;
      if (!data || data.length === 0) throw new Error('El pick ya no está en revisión.');
      setTickets(prev => prev.filter(t => t.id !== ticket.id));
      setRejectTarget(null);
      setRejectNote('');
    } catch (e: any) {
      setReviewError(e?.message || 'No se pudo guardar la revisión.');
    } finally {
      setReviewingId(null);
    }
  };

  // isLoadMore = false -> recarga desde cero (botón "Actualizar Lista" o primera carga)
  // isLoadMore = true  -> agrega el siguiente lote al final (botón "Cargar más")
  const fetchPendingTickets = async (isLoadMore: boolean) => {
    if (isLoadMore) {
      setLoadingMore(true);
    } else {
      setLoading(true);
    }

    try {
      const from = isLoadMore ? offset : 0;
      const to = from + PAGE_SIZE - 1;

      let q = supabase
        .from('tickets')
        .select(`
          *,
          profiles (
            username,
            full_name,
            avatar_url
          )
        `)
        .eq('status', 'PENDING');

      q = tab === 'review'
        // Por revisar: solo los que aún no empiezan (después expiran); los más urgentes primero
        ? q.eq('review_status', 'pending_review').gt('match_kickoff', new Date().toISOString()).order('match_kickoff', { ascending: true })
        : q.eq('review_status', 'approved').order('created_at', { ascending: false });

      const { data, error } = await q.range(from, to);

      if (error) throw error;

      const newBatch = data || [];
      setTickets(prev => (isLoadMore ? [...prev, ...newBatch] : newBatch));
      setOffset(from + newBatch.length);
      setHasMore(newBatch.length === PAGE_SIZE);
    } catch (err: any) {
      console.error('Error al cargar tickets pendientes:', err?.message || err);
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  };

  // Función de respaldo para actualizar estadísticas del perfil si falla el RPC
  const fallbackUpdateProfile = async (userId: string) => {
    const { data: userTickets } = await supabase
      .from('tickets')
      .select('*')
      .eq('user_id', userId)
      .in('status', ['WIN', 'LOSS', 'VOID']);

    if (!userTickets) return;

    // Excluir VOID del cómputo de WinRate
    const settledTickets = userTickets.filter(t => t.status !== 'VOID');
    const totalPicks = settledTickets.length;
    const wonPicks = settledTickets.filter(t => t.status === 'WIN').length;
    const winRate = totalPicks > 0 ? (wonPicks / totalPicks) * 100 : 0;

    // Solo tickets elegibles (cuota < 10.0 y no soñador) para Yield
    const eligibleTickets = settledTickets.filter(t => (t.odds || 0) < 10.0 && !t.is_dreamer);
    let totalStaked = 0;
    let totalReturned = 0;

    eligibleTickets.forEach(t => {
      const stake = t.stake || 100;
      totalStaked += stake;
      if (t.status === 'WIN') {
        totalReturned += t.potential_payout || (stake * t.odds);
      }
    });

    const totalProfit = totalReturned - totalStaked;
    const yieldRate = totalStaked > 0 ? (totalProfit / totalStaked) * 100 : 0;

    const { error } = await supabase
      .from('profiles')
      .update({
        total_picks: totalPicks,
        win_rate: parseFloat(winRate.toFixed(1)),
        yield_rate: parseFloat(yieldRate.toFixed(2)),
        total_profit: parseFloat(totalProfit.toFixed(2))
      })
      .eq('id', userId);

    // Antes este error se ignoraba silenciosamente. Ahora se propaga para
    // que handleResolve pueda avisarle al admin que las estadísticas del
    // usuario no se actualizaron, en vez de fallar en silencio.
    if (error) throw error;
  };

  const handleResolve = async (ticket: TicketAdmin, newStatus: 'WIN' | 'LOSS' | 'VOID') => {
    setResolvingId(ticket.id);
    try {
      // 1. Actualizar el estado del ticket en Supabase
      const { error: updateError } = await supabase
        .from('tickets')
        .update({ 
          status: newStatus,
          resolved_at: new Date().toISOString()
        })
        .eq('id', ticket.id);

      if (updateError) throw updateError;

      // 2. Intentar llamar al RPC de Supabase para recalcular estadísticas
      const { error: rpcError } = await supabase.rpc('recalculate_user_stats', { target_user_id: ticket.user_id });

      // Si el RPC falla o no está disponible, se ejecuta la función de respaldo.
      // Si el respaldo TAMBIÉN falla, el ticket ya quedó resuelto (no se revierte),
      // pero se lo hacemos saber explícitamente al admin en vez de fallar en silencio.
      if (rpcError) {
        try {
          await fallbackUpdateProfile(ticket.user_id);
        } catch (fallbackErr: any) {
          console.error('Fallback de estadísticas también falló:', fallbackErr);
          alert(
            `⚠️ El ticket se marcó como ${newStatus} correctamente, pero no se pudieron ` +
            `actualizar las estadísticas del perfil del usuario (@${ticket.profiles?.username || 'usuario'}). ` +
            `Intenta correr la actualización de nuevo más tarde o revisa manualmente en Supabase.`
          );
        }
      }

      // 3. Remover el ticket de la lista activa
      setTickets(prev => prev.filter(t => t.id !== ticket.id));
    } catch (err: any) {
      alert('Error al liquidar el ticket: ' + (err?.message || err));
    } finally {
      setResolvingId(null);
      setPendingAction(null);
    }
  };

  const filteredTickets = tickets.filter(t => 
    t.match_title.toLowerCase().includes(filterMatch.toLowerCase()) ||
    t.selection.toLowerCase().includes(filterMatch.toLowerCase()) ||
    (t.profiles?.username || '').toLowerCase().includes(filterMatch.toLowerCase()) ||
    (t.league || '').toLowerCase().includes(filterMatch.toLowerCase())
  );

  const STATUS_LABELS: Record<'WIN' | 'LOSS' | 'VOID', string> = {
    WIN: 'GANADO',
    LOSS: 'PERDIDO',
    VOID: 'NULO / REEMBOLSO'
  };

  if (authChecking) {
    return (
      <div className="min-h-screen bg-[#07090e] text-white flex items-center justify-center">
        <div className="flex items-center gap-3 bg-[#0c0f17] border border-slate-800 p-6 rounded-2xl shadow-2xl">
          <Loader2 className="w-5 h-5 animate-spin text-emerald-400" />
          <span className="text-xs font-bold text-slate-300">Verificando credenciales de administrador...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#07090e] text-slate-100 py-8 px-4 sm:px-6 lg:px-8 font-sans selection:bg-emerald-500 selection:text-black">
      <div className="max-w-6xl mx-auto space-y-6">
        
        {/* Admin Header */}
        <div className="bg-[#0c0f17] border border-slate-800/90 rounded-3xl p-6 flex flex-col md:flex-row items-center justify-between gap-4 shadow-2xl">
          <div className="flex items-center gap-3.5">
            <div className="bg-amber-500/10 p-3 rounded-2xl border border-amber-500/20 text-amber-400 shrink-0">
              <ShieldAlert className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-lg font-black text-white tracking-tight">Panel de Verificación de Tickets</h1>
              <p className="text-xs text-slate-400 mt-0.5">
                Liquida los resultados oficializados para mantener el ranking y estadísticas de la comunidad al día.
              </p>
            </div>
          </div>

          <button
            onClick={() => fetchPendingTickets(false)}
            className="bg-[#06080e] hover:bg-slate-800 text-slate-300 font-bold px-4 py-2 rounded-xl text-xs flex items-center gap-2 border border-slate-800 transition cursor-pointer shrink-0 active:scale-95"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-emerald-400 ${loading ? 'animate-spin' : ''}`} />
            <span>Actualizar Lista</span>
          </button>
        </div>

        {/* Resolución automática */}
        <div className="bg-[#0c0f17] border border-slate-800/90 rounded-2xl p-4 space-y-3 shadow-md">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-black text-white">Resolución automática</h2>
              <p className="text-[11px] text-slate-400 max-w-xl mt-0.5">
                Resuelve solos los picks de partidos oficiales que ya terminaron y usan una selección estándar
                (Gana X, Empate, X o empate, Más o Menos de 2.5, Ambos anotan). El resto sigue siendo manual.
              </p>
            </div>
            <div className="flex gap-2 shrink-0">
              <button
                disabled={autoLoading !== null}
                onClick={() => runAuto(true)}
                className="bg-[#06080e] hover:bg-slate-800 text-slate-300 font-bold px-4 py-2 rounded-xl text-xs border border-slate-800 transition cursor-pointer disabled:opacity-50"
              >
                {autoLoading === 'preview' ? 'Revisando…' : 'Vista previa'}
              </button>
              <button
                disabled={autoLoading !== null}
                onClick={() => runAuto(false)}
                className="bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black px-4 py-2 rounded-xl text-xs transition cursor-pointer disabled:opacity-50"
              >
                {autoLoading === 'run' ? 'Resolviendo…' : 'Resolver ahora'}
              </button>
            </div>
          </div>

          {autoError && (
            <p className="text-[11px] text-rose-300 bg-rose-500/10 border border-rose-500/25 rounded-lg px-3 py-2" role="alert">
              {autoError}
            </p>
          )}

          {autoResult && (
            <div className="text-[11px] text-slate-300 space-y-1.5">
              <p className="font-bold text-slate-200">
                {autoResult.dry ? 'Vista previa (no se cambió nada)' : 'Resuelto'}: {autoResult.resolved.length} de {autoResult.checked} picks revisados.
                {' '}Sin terminar: {autoResult.skipped.notFinished} · Selección no estándar: {autoResult.skipped.unsupportedSelection} · Sin datos: {autoResult.skipped.noData} · Creados tras el inicio: {autoResult.skipped.afterKickoff ?? 0}
              </p>
              {autoResult.resolved.length > 0 && (
                <ul className="space-y-1">
                  {autoResult.resolved.map((r: any) => (
                    <li key={r.id} className="bg-[#06080e] border border-slate-800 rounded-lg px-3 py-1.5">
                      <span className="font-bold text-slate-100">{r.match}</span>
                      {r.score ? ` · ${r.score}` : ''} · {r.selection} →{' '}
                      <span className={r.outcome === 'WIN' ? 'text-emerald-400 font-bold' : r.outcome === 'LOSS' ? 'text-rose-400 font-bold' : 'text-slate-400 font-bold'}>
                        {r.outcome === 'WIN' ? 'GANADO' : r.outcome === 'LOSS' ? 'PERDIDO' : 'NULO'}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
              {autoResult.unmatched?.length > 0 && (
                <ul className="space-y-1">
                  {autoResult.unmatched.map((u: any) => (
                    <li key={u.id} className="bg-[#06080e] border border-amber-500/20 rounded-lg px-3 py-1.5 text-amber-200">
                      Manual: «{u.selection}» no coincide con {u.home} / {u.away}
                    </li>
                  ))}
                </ul>
              )}
              {autoResult.flagged?.length > 0 && (
                <ul className="space-y-1">
                  {autoResult.flagged.map((f: any) => (
                    <li key={f.id} className="bg-[#06080e] border border-rose-500/30 rounded-lg px-3 py-1.5 text-rose-200">
                      Revisar a mano: «{f.match}» se publicó cuando el partido ya había empezado.
                    </li>
                  ))}
                </ul>
              )}
              {autoResult.errors?.length > 0 && (
                <p className="text-amber-300">Avisos: {autoResult.errors.join(' | ')}</p>
              )}
            </div>
          )}
        </div>

        {/* Pestañas */}
        <div className="flex gap-2" role="tablist">
          <button
            role="tab"
            aria-selected={tab === 'review'}
            onClick={() => setTab('review')}
            className={`px-4 py-2 rounded-xl text-xs font-black border transition cursor-pointer ${tab === 'review' ? 'bg-amber-500/15 text-amber-300 border-amber-500/40' : 'bg-[#0c0f17] text-slate-400 border-slate-800 hover:text-slate-200'}`}
          >
            Por revisar
          </button>
          <button
            role="tab"
            aria-selected={tab === 'resolve'}
            onClick={() => setTab('resolve')}
            className={`px-4 py-2 rounded-xl text-xs font-black border transition cursor-pointer ${tab === 'resolve' ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40' : 'bg-[#0c0f17] text-slate-400 border-slate-800 hover:text-slate-200'}`}
          >
            Por resolver
          </button>
        </div>
        {tab === 'review' && (
          <p className="text-[11px] text-slate-400 -mt-3 px-1">
            Confirma que la captura es un boleto real, que coincide con la selección y la cuota, y que no muestra datos personales. Si el partido empieza antes de aprobarlo, el pick expira.
          </p>
        )}
        {reviewError && (
          <p className="text-[11px] text-rose-300 bg-rose-500/10 border border-rose-500/25 rounded-lg px-3 py-2" role="alert">{reviewError}</p>
        )}

        {/* Bar de Filtros y Contador */}
        <div className="bg-[#0c0f17] border border-slate-800/90 rounded-2xl p-3 flex flex-col sm:flex-row items-center justify-between gap-3 shadow-md">
          <div className="relative w-full sm:w-80">
            <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Filtrar por partido, usuario, liga o pick..."
              value={filterMatch}
              onChange={(e) => setFilterMatch(e.target.value)}
              className="w-full bg-[#06080e] border border-slate-800 focus:border-emerald-500/50 rounded-xl pl-9 pr-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none transition font-medium"
            />
          </div>

          <div className="flex items-center gap-2 text-xs font-mono">
            <span className="text-slate-400">TICKETS CARGADOS:</span>
            <span className="bg-amber-500/10 text-amber-400 border border-amber-500/20 px-3 py-0.5 rounded-lg font-bold">
              {filteredTickets.length}
            </span>
          </div>
        </div>

        {/* Aviso: el filtro solo busca dentro de lo ya cargado */}
        {filterMatch.trim().length > 0 && hasMore && (
          <p className="text-[10px] text-slate-500 -mt-3 px-1">
            El filtro solo busca entre los tickets ya cargados. Si no encuentras uno, usa "Cargar más" abajo.
          </p>
        )}

        {/* Grid de Tickets Pendientes */}
        {loading ? (
          <div className="flex items-center justify-center py-20 text-slate-400 gap-2 text-xs">
            <Loader2 className="w-5 h-5 animate-spin text-emerald-400" />
            <span>Cargando tickets pendientes...</span>
          </div>
        ) : filteredTickets.length === 0 ? (
          <div className="bg-[#0c0f17] border border-slate-800/80 rounded-3xl p-12 text-center space-y-3">
            <CheckCircle2 className="w-12 h-12 text-emerald-400 mx-auto opacity-80" />
            <h3 className="text-base font-bold text-slate-200">¡Todo al día!</h3>
            <p className="text-xs text-slate-500">No hay apuestas ni capturas pendientes por validar en este momento.</p>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredTickets.map(ticket => {
                const isDreamerTicket = ticket.is_dreamer || ticket.odds >= 10.0;

                return (
                  <div 
                    key={ticket.id} 
                    className="bg-[#0c0f17] border border-slate-800/90 hover:border-slate-700 transition duration-200 rounded-3xl p-5 space-y-4 shadow-xl flex flex-col justify-between relative overflow-hidden"
                  >
                    <div className="space-y-3">
                      {/* Header Usuario */}
                      <div className="flex items-center justify-between border-b border-slate-800/80 pb-3">
                        <div className="flex items-center gap-2.5">
                          <img 
                            src={avatarSrc(ticket.profiles?.avatar_url, ticket.profiles?.username)} 
                            alt="Avatar" 
                            className="w-8 h-8 rounded-full object-cover border border-slate-700"
                          />
                          <span className="text-xs font-bold text-slate-200">@{ticket.profiles?.username || 'usuario'}</span>
                        </div>
                        
                        <div className="flex items-center gap-2">
                          {isDreamerTicket && (
                            <span className="text-[9px] font-extrabold text-amber-300 bg-amber-500/10 border border-amber-500/30 px-2 py-0.5 rounded-full flex items-center gap-1">
                              <Rocket className="w-2.5 h-2.5" /> SOÑADOR
                              <InfoTooltip text="Pick con cuota @10.00 o más — alto riesgo, alta recompensa. No cuenta para el cálculo del Yield del usuario." side="bottom" />
                            </span>
                          )}
                          <span className="text-[10px] text-slate-500 font-mono">
                            {new Date(ticket.created_at).toLocaleDateString([], { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}
                          </span>
                        </div>
                      </div>

                      {/* Liga y Partido */}
                      <div>
                        <span className="text-[10px] font-extrabold text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20 uppercase font-mono">
                          {ticket.league || 'Liga General'}
                        </span>
                        <h3 className="text-sm font-black text-white mt-1.5">{ticket.match_title}</h3>
                      </div>

                      {/* Selección, Cuota y Stake */}
                      <div className="bg-[#06080e] border border-slate-800/80 p-3 rounded-2xl flex justify-between items-center text-xs">
                        <div>
                          <span className="text-[10px] text-slate-500 block">Selección:</span>
                          <span className="font-extrabold text-amber-400">{ticket.selection}</span>
                        </div>
                        <div className="text-right">
                          <span className="text-[10px] text-slate-500 block">Cuota / Stake:</span>
                          <span className="font-bold text-white">@{ticket.odds} | ${ticket.stake} MXN</span>
                        </div>
                      </div>

                      {/* Captura / Screenshot Adjunto */}
                      {ticket.image_url && (
                        <div className="space-y-1">
                          <span className="text-[10px] text-slate-400 font-medium flex items-center gap-1">
                            <ImageIcon className="w-3 h-3 text-emerald-400" /> Captura Adjunta:
                          </span>
                          <div 
                            onClick={() => setSelectedImage(ticket.image_url || null)}
                            className="relative rounded-2xl overflow-hidden border border-slate-800 bg-[#06080e] h-32 cursor-pointer group"
                          >
                            <img 
                              src={ticket.image_url} 
                              alt="Boleto" 
                              className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                            />
                            <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition flex items-center justify-center gap-1.5 text-xs font-bold text-white backdrop-blur-[2px]">
                              <ExternalLink className="w-4 h-4 text-emerald-400" />
                              <span>Ver Captura Completa</span>
                            </div>
                          </div>
                        </div>
                      )}

                      {/* Comentario / Análisis */}
                      {ticket.comment && (
                        <p className="text-[11px] text-slate-300 italic bg-[#06080e]/60 p-2.5 rounded-xl border border-slate-800/60 leading-relaxed">
                          "{ticket.comment}"
                        </p>
                      )}
                    </div>

                    {/* Hora de inicio indicada por el usuario */}
                    {(() => {
                      const k = kickoffInfo(ticket);
                      if (!k) return null;
                      return (
                        <div className="space-y-1.5 text-[11px]">
                          <p className="text-slate-400">
                            Inicio indicado por el usuario:{' '}
                            <span className="text-slate-200 font-bold">
                              {new Date(k.start).toLocaleString([], { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}
                            </span>{' '}
                            (no verificado)
                          </p>
                          {k.createdAfter && (
                            <p className="text-rose-300 bg-rose-500/10 border border-rose-500/25 rounded-lg px-2.5 py-1.5" role="alert">
                              Se publicó después del inicio indicado. Revísalo antes de resolver.
                            </p>
                          )}
                          {tab === 'resolve' && !k.createdAfter && k.tooEarly && (
                            <p className="text-amber-300 bg-amber-500/10 border border-amber-500/25 rounded-lg px-2.5 py-1.5">
                              Aún no pasan 100 minutos del inicio: todavía no se puede dar por ganado o perdido.
                            </p>
                          )}
                        </div>
                      );
                    })()}

                    {/* Acciones de Verificación / Resolución (ahora piden confirmación) */}
                    {tab === 'review' ? (
                      <div className="pt-3 flex gap-2 border-t border-slate-800/80 mt-2">
                        <button
                          disabled={reviewingId === ticket.id}
                          onClick={() => handleReview(ticket, true)}
                          className="flex-1 bg-emerald-500/20 hover:bg-emerald-500 text-emerald-400 hover:text-slate-950 border border-emerald-500/30 py-2.5 rounded-xl text-xs font-black transition flex items-center justify-center gap-1.5 cursor-pointer active:scale-95 disabled:opacity-50"
                        >
                          {reviewingId === ticket.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <><CheckCircle2 className="w-4 h-4" /><span>APROBAR</span></>}
                        </button>
                        <button
                          disabled={reviewingId === ticket.id}
                          onClick={() => { setRejectTarget(ticket); setRejectNote(''); }}
                          className="flex-1 bg-rose-500/20 hover:bg-rose-500 text-rose-300 hover:text-white border border-rose-500/30 py-2.5 rounded-xl text-xs font-black transition flex items-center justify-center gap-1.5 cursor-pointer active:scale-95 disabled:opacity-50"
                        >
                          <XCircle className="w-4 h-4" /><span>RECHAZAR</span>
                        </button>
                      </div>
                    ) : (
                    <div className="pt-3 flex gap-2 border-t border-slate-800/80 mt-2">
                      <button
                        disabled={resolvingId === ticket.id || !!kickoffInfo(ticket)?.tooEarly}
                        onClick={() => setPendingAction({ ticket, status: 'WIN' })}
                        className="flex-1 bg-emerald-500/20 hover:bg-emerald-500 text-emerald-400 hover:text-slate-950 border border-emerald-500/30 py-2.5 rounded-xl text-xs font-black transition flex items-center justify-center gap-1.5 cursor-pointer active:scale-95 disabled:opacity-50 shadow-sm"
                      >
                        {resolvingId === ticket.id ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <>
                            <CheckCircle2 className="w-4 h-4" />
                            <span>GANADO</span>
                          </>
                        )}
                      </button>

                      <button
                        disabled={resolvingId === ticket.id || !!kickoffInfo(ticket)?.tooEarly}
                        onClick={() => setPendingAction({ ticket, status: 'LOSS' })}
                        className="flex-1 bg-rose-500/20 hover:bg-rose-500 text-rose-300 hover:text-white border border-rose-500/30 py-2.5 rounded-xl text-xs font-black transition flex items-center justify-center gap-1.5 cursor-pointer active:scale-95 disabled:opacity-50"
                      >
                        {resolvingId === ticket.id ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <>
                            <XCircle className="w-4 h-4" />
                            <span>PERDIDO</span>
                          </>
                        )}
                      </button>

                      <button
                        disabled={resolvingId === ticket.id}
                        onClick={() => setPendingAction({ ticket, status: 'VOID' })}
                        className="bg-slate-800 hover:bg-slate-700 text-slate-300 px-3 py-2.5 rounded-xl text-xs font-extrabold transition flex items-center justify-center gap-1 cursor-pointer active:scale-95"
                        title="Marcar como NULO / REEMBOLSO"
                      >
                        <MinusCircle className="w-4 h-4" />
                      </button>
                    </div>
                    )}

                  </div>
                );
              })}
            </div>

            {/* Botón "Cargar más" — solo aparece si probablemente hay más tickets */}
            {hasMore && filterMatch.trim().length === 0 && (
              <div className="flex justify-center pt-2">
                <button
                  onClick={() => fetchPendingTickets(true)}
                  disabled={loadingMore}
                  className="bg-[#0c0f17] hover:bg-slate-800 border border-slate-800 text-slate-300 font-bold px-6 py-2.5 rounded-xl text-xs flex items-center gap-2 transition cursor-pointer active:scale-95 disabled:opacity-50"
                >
                  {loadingMore ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-400" />
                  ) : (
                    <span>Cargar más tickets</span>
                  )}
                </button>
              </div>
            )}
          </>
        )}

        {/* Lightbox / Modal para Inspeccionar Captura */}
        {selectedImage && (
          <div 
            onClick={() => setSelectedImage(null)}
            className="fixed inset-0 z-[150] bg-black/90 backdrop-blur-md flex items-center justify-center p-4 animate-fadeIn cursor-zoom-out"
          >
            <div 
              onClick={(e) => e.stopPropagation()}
              className="relative max-w-3xl w-full bg-[#0c0f17] border border-emerald-500/30 rounded-3xl p-3 shadow-[0_0_50px_rgba(16,185,129,0.2)]"
            >
              <div className="flex items-center justify-between border-b border-slate-800 pb-2 mb-2 px-2">
                <span className="text-xs font-mono font-bold text-emerald-400">Verificación de Captura</span>
                <button 
                  onClick={() => setSelectedImage(null)}
                  className="bg-slate-800 hover:bg-slate-700 text-slate-300 p-1 rounded-xl transition cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <img 
                src={selectedImage} 
                alt="Boleto Ampliado" 
                className="max-h-[80vh] w-full object-contain rounded-2xl border border-slate-800"
              />
            </div>
          </div>
        )}

        {/* Modal de Confirmación antes de resolver un ticket */}
        {rejectTarget && (
          <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="Rechazar pick">
            <div className="bg-[#0c0f17] border border-rose-500/30 rounded-3xl p-6 w-full max-w-sm space-y-3">
              <h3 className="text-sm font-black text-white">Rechazar pick</h3>
              <p className="text-[11px] text-slate-400">
                «{rejectTarget.selection}» de @{rejectTarget.profiles?.username || 'usuario'}. El motivo lo verá el usuario en su perfil.
              </p>
              <textarea
                value={rejectNote}
                onChange={(e) => setRejectNote(e.target.value.slice(0, 200))}
                placeholder="Ej. La captura no coincide con la selección."
                rows={3}
                className="w-full bg-[#06080e] border border-slate-800 focus:border-rose-500/50 rounded-xl p-2.5 text-xs text-white placeholder-slate-500 focus:outline-none"
              />
              <div className="flex gap-2">
                <button onClick={() => setRejectTarget(null)} className="flex-1 bg-slate-800 hover:bg-slate-700 text-slate-200 py-2.5 rounded-xl text-xs font-bold cursor-pointer">Cancelar</button>
                <button
                  disabled={reviewingId === rejectTarget.id || rejectNote.trim().length < 3}
                  onClick={() => handleReview(rejectTarget, false, rejectNote)}
                  className="flex-1 bg-rose-500 hover:bg-rose-400 text-white py-2.5 rounded-xl text-xs font-black cursor-pointer disabled:opacity-50"
                >
                  Rechazar
                </button>
              </div>
            </div>
          </div>
        )}

        {pendingAction && (
          <div
            onClick={() => resolvingId === null && setPendingAction(null)}
            className="fixed inset-0 z-[160] bg-black/85 backdrop-blur-md flex items-center justify-center p-4 animate-fadeIn"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="bg-[#0c0f17] border border-slate-800 w-full max-w-sm rounded-3xl p-5 space-y-4 shadow-2xl text-white"
            >
              <div className="flex items-center gap-2.5">
                <div className="bg-amber-500/10 p-2 rounded-xl border border-amber-500/20 text-amber-400 shrink-0">
                  <AlertTriangle className="w-4.5 h-4.5" />
                </div>
                <h3 className="text-sm font-black text-slate-100">Confirmar resolución</h3>
              </div>

              <p className="text-xs text-slate-300 leading-relaxed">
                Vas a marcar el pick <span className="font-bold text-white">"{pendingAction.ticket.selection}"</span> de{' '}
                <span className="font-bold text-emerald-400">@{pendingAction.ticket.profiles?.username || 'usuario'}</span> como{' '}
                <span className="font-black text-white">{STATUS_LABELS[pendingAction.status]}</span>.
                Esto actualizará sus estadísticas públicas y no se puede deshacer directamente desde este panel.
              </p>

              <div className="flex gap-2 pt-1">
                <button
                  onClick={() => setPendingAction(null)}
                  disabled={resolvingId !== null}
                  className="flex-1 bg-[#161C26] hover:bg-slate-800 text-slate-300 border border-slate-800 font-bold py-2.5 rounded-xl text-xs transition cursor-pointer active:scale-95 disabled:opacity-50"
                >
                  Cancelar
                </button>
                <button
                  onClick={() => handleResolve(pendingAction.ticket, pendingAction.status)}
                  disabled={resolvingId !== null}
                  className="flex-1 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black py-2.5 rounded-xl text-xs flex items-center justify-center gap-2 transition cursor-pointer active:scale-95 disabled:opacity-50"
                >
                  {resolvingId !== null ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Confirmar'}
                </button>
              </div>
            </div>
          </div>
        )}

      </div>
    </div>
  );
}