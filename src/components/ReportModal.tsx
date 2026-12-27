'use client';

import { useState } from 'react';
import { supabase } from '@/lib/supabase';
import { X, Flag, Loader2, Check, AlertCircle } from 'lucide-react';

interface ReportModalProps {
  ticketId: string;
  onClose: () => void;
}

const REASONS: { value: string; label: string; hint: string }[] = [
  { value: 'spam', label: 'Spam o publicidad', hint: 'Enlaces, promociones o contenido repetido.' },
  { value: 'captura_falsa', label: 'Captura falsa o editada', hint: 'El boleto no parece auténtico.' },
  { value: 'pick_alterado', label: 'Cuota o selección no coincide', hint: 'Lo publicado difiere del boleto.' },
  { value: 'ofensivo', label: 'Contenido ofensivo', hint: 'Insultos, acoso o contenido inapropiado.' },
  { value: 'otro', label: 'Otro motivo', hint: 'Cuéntanos qué pasa.' },
];

export default function ReportModal({ ticketId, onClose }: ReportModalProps) {
  const [reason, setReason] = useState('');
  const [details, setDetails] = useState('');
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reason) {
      setError('Elige un motivo.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        setError('Inicia sesión para reportar.');
        return;
      }
      const { error: insertError } = await supabase.from('reports').insert([
        {
          ticket_id: ticketId,
          reporter_id: user.id,
          reason,
          details: details.trim() ? details.trim().slice(0, 300) : null,
        },
      ]);
      if (insertError) {
        if (insertError.code === '23505') {
          setError('Ya reportaste este pick. Lo revisaremos.');
        } else {
          setError(insertError.message || 'No se pudo enviar el reporte.');
        }
        return;
      }
      setDone(true);
    } catch (err: any) {
      setError(err?.message || 'No se pudo enviar el reporte.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[110] flex items-end sm:items-center justify-center sm:p-4 bg-black/80 backdrop-blur-sm"
      onClick={(e) => e.target === e.currentTarget && onClose()}
      role="dialog"
      aria-modal="true"
      aria-label="Reportar pick"
    >
      <div className="w-full max-w-md bg-[#0F141C] border border-slate-800 sm:rounded-2xl rounded-t-2xl p-5 text-white space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2">
            <Flag className="w-4 h-4 text-rose-400" />
            <h2 className="text-base font-black">Reportar este pick</h2>
          </div>
          <button
            onClick={onClose}
            aria-label="Cerrar"
            className="text-slate-400 hover:text-white p-1.5 rounded-lg bg-slate-800/50 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {done ? (
          <div className="py-4 text-center space-y-3">
            <span className="w-10 h-10 mx-auto rounded-full bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center">
              <Check className="w-5 h-5 text-emerald-400" />
            </span>
            <p className="text-sm font-bold">Reporte enviado</p>
            <p className="text-xs text-slate-400">Un administrador lo revisará. Gracias por cuidar la comunidad.</p>
            <button
              onClick={onClose}
              className="bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black px-4 py-2 rounded-xl text-xs cursor-pointer"
            >
              Cerrar
            </button>
          </div>
        ) : (
          <form onSubmit={submit} className="space-y-3 text-xs">
            <div className="space-y-1.5">
              {REASONS.map((r) => (
                <label
                  key={r.value}
                  className={`flex items-start gap-2.5 rounded-xl border px-3 py-2 cursor-pointer transition ${
                    reason === r.value
                      ? 'border-rose-500/50 bg-rose-500/10'
                      : 'border-slate-800 bg-[#161C26] hover:border-slate-600'
                  }`}
                >
                  <input
                    type="radio"
                    name="reason"
                    value={r.value}
                    checked={reason === r.value}
                    onChange={() => setReason(r.value)}
                    className="mt-0.5 accent-rose-500"
                  />
                  <span>
                    <span className="block font-bold text-slate-100">{r.label}</span>
                    <span className="block text-[11px] text-slate-500">{r.hint}</span>
                  </span>
                </label>
              ))}
            </div>

            <textarea
              rows={2}
              maxLength={300}
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              placeholder="Detalles (opcional)"
              className="w-full bg-[#161C26] border border-slate-800 rounded-xl p-2.5 text-white placeholder-slate-600 focus:outline-none focus:border-rose-500/60 resize-none text-xs"
            />

            {error && (
              <div className="flex items-start gap-1.5 text-[11px] text-rose-300 bg-rose-500/10 border border-rose-500/25 rounded-lg px-2.5 py-1.5" role="alert">
                <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-px" />
                <span>{error}</span>
              </div>
            )}

            <div className="flex gap-2">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 bg-[#161C26] border border-slate-800 text-slate-400 font-bold py-2.5 rounded-xl cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={loading}
                className="flex-1 bg-rose-500 hover:bg-rose-400 text-white font-black py-2.5 rounded-xl flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
              >
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Enviar reporte'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
