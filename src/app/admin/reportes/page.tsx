'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { Loader2, Flag, Check, X, Trash2 } from 'lucide-react';

interface ReportRow {
  id: string;
  ticket_id: string;
  reporter_id: string;
  reason: string;
  details: string | null;
  status: string;
  created_at: string;
}

interface TicketInfo {
  id: string;
  match_title: string;
  selection: string;
  odds: number;
  status: string;
  comment: string | null;
  image_url: string | null;
  user_id: string;
}

const REASON_LABEL: Record<string, string> = {
  spam: 'Spam o publicidad',
  captura_falsa: 'Captura falsa o editada',
  pick_alterado: 'Cuota o selección no coincide',
  ofensivo: 'Contenido ofensivo',
  otro: 'Otro motivo',
};

export default function ReportesAdminPage() {
  const router = useRouter();
  const [checking, setChecking] = useState(true);
  const [loading, setLoading] = useState(true);
  const [reports, setReports] = useState<ReportRow[]>([]);
  const [tickets, setTickets] = useState<Record<string, TicketInfo>>({});
  const [owners, setOwners] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    const { data, error: repErr } = await supabase
      .from('reports')
      .select('*')
      .eq('status', 'OPEN')
      .order('created_at', { ascending: false })
      .limit(100);

    if (repErr) {
      setError('No se pudieron cargar los reportes. ¿Ya corriste fase5_reportes.sql? (' + repErr.message + ')');
      setLoading(false);
      return;
    }

    const rows = (data || []) as ReportRow[];
    setReports(rows);

    const ids = Array.from(new Set(rows.map((r) => r.ticket_id)));
    if (ids.length > 0) {
      const { data: tix } = await supabase
        .from('tickets')
        .select('id, match_title, selection, odds, status, comment, image_url, user_id')
        .in('id', ids);
      const map: Record<string, TicketInfo> = {};
      (tix || []).forEach((t: any) => {
        map[String(t.id)] = t;
      });
      setTickets(map);

      const userIds = Array.from(new Set((tix || []).map((t: any) => t.user_id)));
      if (userIds.length > 0) {
        const { data: profs } = await supabase.from('profiles').select('id, username').in('id', userIds);
        const m: Record<string, string> = {};
        (profs || []).forEach((p: any) => {
          m[p.id] = p.username;
        });
        setOwners(m);
      }
    } else {
      setTickets({});
    }
    setLoading(false);
  };

  useEffect(() => {
    const verify = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        router.push('/?openAuth=true');
        return;
      }
      const { data: profile } = await supabase.from('profiles').select('rol').eq('id', session.user.id).single();
      if (profile?.rol !== 'admin') {
        router.push('/comunidad');
        return;
      }
      setChecking(false);
      load();
    };
    verify();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const setStatus = async (ticketId: string, status: 'REVIEWED' | 'DISMISSED') => {
    setBusy(ticketId);
    const { error: upErr } = await supabase.from('reports').update({ status }).eq('ticket_id', ticketId).eq('status', 'OPEN');
    if (upErr) setError(upErr.message);
    setBusy(null);
    load();
  };

  const deleteTicket = async (ticketId: string) => {
    setBusy(ticketId);
    const { error: delErr } = await supabase.from('tickets').delete().eq('id', ticketId);
    if (delErr) {
      setError('No se pudo eliminar el pick: ' + delErr.message);
      setBusy(null);
      return;
    }
    await supabase.from('reports').update({ status: 'REVIEWED' }).eq('ticket_id', ticketId);
    setConfirmDelete(null);
    setBusy(null);
    load();
  };

  if (checking) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center text-slate-400">
        <Loader2 className="w-5 h-5 animate-spin" />
      </div>
    );
  }

  // Agrupar reportes abiertos por pick
  const grouped = reports.reduce<Record<string, ReportRow[]>>((acc, r) => {
    (acc[r.ticket_id] = acc[r.ticket_id] || []).push(r);
    return acc;
  }, {});
  const groups = Object.entries(grouped) as [string, ReportRow[]][];

  return (
    <div className="min-h-screen bg-[#07090e] text-slate-100 pb-16">
      <div className="max-w-3xl mx-auto px-4 py-6 space-y-5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Flag className="w-5 h-5 text-rose-400" />
            <h1 className="text-xl font-black">Reportes abiertos</h1>
          </div>
          <Link href="/admin" className="text-xs text-emerald-400 hover:text-emerald-300 font-semibold">
            Volver a Admin
          </Link>
        </div>

        {error && (
          <div className="text-xs text-rose-300 bg-rose-500/10 border border-rose-500/25 rounded-xl px-3 py-2" role="alert">
            {error}
          </div>
        )}

        {loading ? (
          <div className="flex justify-center py-10 text-slate-400">
            <Loader2 className="w-5 h-5 animate-spin" />
          </div>
        ) : groups.length === 0 ? (
          <div className="bg-[#0c0f17] border border-slate-800 rounded-2xl p-8 text-center text-sm text-slate-400">
            No hay reportes abiertos.
          </div>
        ) : (
          groups.map(([ticketId, rows]) => {
            const t = tickets[ticketId];
            return (
              <div key={ticketId} className="bg-[#0c0f17] border border-slate-800 rounded-2xl p-4 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    {t ? (
                      <>
                        <p className="font-bold text-sm truncate">{t.match_title}</p>
                        <p className="text-xs text-slate-400">
                          {t.selection} · @{Number(t.odds).toFixed(2)} · {t.status} · por @{owners[t.user_id] || 'usuario'}
                        </p>
                      </>
                    ) : (
                      <p className="text-sm text-slate-400">Pick ya eliminado o no disponible ({ticketId})</p>
                    )}
                  </div>
                  <span className="shrink-0 text-[11px] font-mono font-bold text-rose-300 bg-rose-500/10 border border-rose-500/25 px-2 py-0.5 rounded-md">
                    {rows.length} {rows.length === 1 ? 'reporte' : 'reportes'}
                  </span>
                </div>

                {t?.comment && <p className="text-xs text-slate-300 bg-[#06080e] rounded-lg px-3 py-2">{t.comment}</p>}
                {t?.image_url && (
                  <a href={t.image_url} target="_blank" rel="noopener noreferrer" className="text-xs text-sky-300 underline">
                    Ver captura adjunta
                  </a>
                )}

                <ul className="space-y-1">
                  {rows.map((r) => (
                    <li key={r.id} className="text-[11px] text-slate-400">
                      <span className="font-bold text-slate-200">{REASON_LABEL[r.reason] || r.reason}</span>
                      {r.details ? `: ${r.details}` : ''}
                    </li>
                  ))}
                </ul>

                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    disabled={busy === ticketId}
                    onClick={() => setStatus(ticketId, 'DISMISSED')}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-slate-800 hover:bg-slate-700 text-slate-200 disabled:opacity-50 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" /> Descartar
                  </button>
                  <button
                    disabled={busy === ticketId}
                    onClick={() => setStatus(ticketId, 'REVIEWED')}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/30 disabled:opacity-50 cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5" /> Revisado
                  </button>
                  {t &&
                    (confirmDelete === ticketId ? (
                      <span className="flex items-center gap-2 text-xs">
                        <span className="text-rose-300 font-bold">¿Eliminar este pick?</span>
                        <button
                          disabled={busy === ticketId}
                          onClick={() => deleteTicket(ticketId)}
                          className="px-3 py-1.5 rounded-lg font-bold bg-rose-500 hover:bg-rose-400 text-white disabled:opacity-50 cursor-pointer"
                        >
                          Sí, eliminar
                        </button>
                        <button
                          onClick={() => setConfirmDelete(null)}
                          className="px-3 py-1.5 rounded-lg font-bold bg-slate-800 text-slate-300 cursor-pointer"
                        >
                          No
                        </button>
                      </span>
                    ) : (
                      <button
                        onClick={() => setConfirmDelete(ticketId)}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border border-rose-500/30 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" /> Eliminar pick
                      </button>
                    ))}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
