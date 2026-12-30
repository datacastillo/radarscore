'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import { Loader2, Lock, Eye, EyeOff, CheckCircle2, AlertCircle, KeyRound } from 'lucide-react';

type Status = 'checking' | 'ready' | 'invalid' | 'done';

function friendlyError(msg?: string): string {
  const m = (msg || '').toLowerCase();
  if (m.includes('different from the old') || m.includes('same password')) {
    return 'La nueva contraseña debe ser distinta a la anterior.';
  }
  if (m.includes('password should') || m.includes('weak password')) {
    return 'La contraseña debe tener al menos 8 caracteres, con mayúscula, minúscula y número.';
  }
  if (m.includes('rate limit') || m.includes('too many')) {
    return 'Demasiados intentos. Espera unos minutos e inténtalo de nuevo.';
  }
  if (m.includes('session') || m.includes('not authenticated') || m.includes('jwt')) {
    return 'Tu enlace expiró. Pide uno nuevo desde «¿Olvidaste tu contraseña?».';
  }
  return msg || 'No se pudo cambiar la contraseña. Inténtalo de nuevo.';
}

export default function ResetPasswordPage() {
  const router = useRouter();
  const [status, setStatus] = useState<Status>('checking');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Al llegar desde el correo, Supabase deja una sesión temporal de recuperación.
  useEffect(() => {
    let active = true;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const markReady = () => {
      if (!active) return;
      if (timer) clearTimeout(timer);
      setStatus('ready');
    };

    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY' || (event === 'SIGNED_IN' && session)) markReady();
    });

    (async () => {
      try {
        const url = window.location.href;
        if (url.includes('error_code=') || url.includes('error=access_denied')) {
          if (active) setStatus('invalid');
          return;
        }

        const code = new URLSearchParams(window.location.search).get('code');
        if (code) {
          const { error } = await supabase.auth.exchangeCodeForSession(code);
          if (error) throw error;
        }

        const { data } = await supabase.auth.getSession();
        if (data.session) {
          markReady();
          return;
        }

        // Dar un momento a que se procese el enlace; si no hay sesión, es inválido.
        timer = setTimeout(() => {
          if (active) setStatus((s) => (s === 'checking' ? 'invalid' : s));
        }, 3000);
      } catch {
        if (active) setStatus('invalid');
      }
    })();

    return () => {
      active = false;
      if (timer) clearTimeout(timer);
      sub.subscription.unsubscribe();
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (
      password.length < 8 ||
      !/[a-z]/.test(password) ||
      !/[A-Z]/.test(password) ||
      !/[0-9]/.test(password)
    ) {
      setErrorMsg('La contraseña debe tener al menos 8 caracteres, con mayúscula, minúscula y número.');
      return;
    }
    if (password !== confirm) {
      setErrorMsg('Las contraseñas no coinciden.');
      return;
    }

    setSaving(true);
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;
      setStatus('done');
      setTimeout(() => router.push('/comunidad'), 2000);
    } catch (err: any) {
      setErrorMsg(friendlyError(err?.message));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#07090E] text-white flex items-center justify-center p-4 relative overflow-hidden">
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-96 h-40 bg-emerald-500/10 blur-[90px] pointer-events-none" />

      <div className="relative w-full max-w-md bg-[#121721] border border-gray-800/90 rounded-3xl p-6 sm:p-8 shadow-2xl z-10">
        {status === 'checking' && (
          <div className="text-center space-y-3 py-6">
            <Loader2 className="w-8 h-8 text-emerald-400 animate-spin mx-auto" />
            <p className="text-sm text-gray-300 font-semibold">Verificando tu enlace…</p>
          </div>
        )}

        {status === 'invalid' && (
          <div className="text-center space-y-4 py-2">
            <AlertCircle className="w-10 h-10 text-rose-400 mx-auto" />
            <h1 className="text-lg font-black">Enlace no válido o vencido</h1>
            <p className="text-xs text-gray-400 leading-relaxed">
              Los enlaces para cambiar la contraseña se pueden usar una sola vez y vencen pronto.
              Entra a RadarScore, toca «Iniciar sesión» y elige «¿Olvidaste tu contraseña?» para pedir uno nuevo.
            </p>
            <Link
              href="/?openAuth=true"
              className="inline-block w-full bg-emerald-500 hover:bg-emerald-400 text-black font-black py-3 rounded-xl transition text-xs"
            >
              Ir a iniciar sesión
            </Link>
          </div>
        )}

        {status === 'done' && (
          <div className="text-center space-y-3 py-4">
            <CheckCircle2 className="w-10 h-10 text-emerald-400 mx-auto" />
            <h1 className="text-lg font-black">Contraseña actualizada</h1>
            <p className="text-xs text-gray-400">Ya puedes usar tu nueva contraseña. Te llevamos a la comunidad…</p>
          </div>
        )}

        {status === 'ready' && (
          <>
            <div className="text-center space-y-2 mb-5">
              <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-emerald-400 bg-emerald-500/10 px-3.5 py-1 rounded-full border border-emerald-500/20">
                <KeyRound className="w-3.5 h-3.5" /> Nueva contraseña
              </div>
              <h1 className="text-2xl font-black tracking-tight">Crea tu nueva contraseña</h1>
              <p className="text-xs text-gray-400">
                Mínimo 8 caracteres, con mayúscula, minúscula y número.
              </p>
            </div>

            {errorMsg && (
              <div className="mb-4 p-3.5 bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs rounded-xl flex items-center gap-2 font-semibold">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-extrabold text-gray-300">Nueva contraseña</label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-gray-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    autoComplete="new-password"
                    placeholder="••••••••"
                    className="w-full bg-[#07090E] border border-gray-800 rounded-xl pl-10 pr-10 py-3 text-xs text-white placeholder-gray-600 focus:outline-none focus:border-emerald-500 transition font-medium"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-300 transition cursor-pointer"
                    aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-extrabold text-gray-300">Repite la contraseña</label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-gray-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={confirm}
                    onChange={(e) => setConfirm(e.target.value)}
                    autoComplete="new-password"
                    placeholder="••••••••"
                    className="w-full bg-[#07090E] border border-gray-800 rounded-xl pl-10 pr-4 py-3 text-xs text-white placeholder-gray-600 focus:outline-none focus:border-emerald-500 transition font-medium"
                    required
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={saving}
                className="w-full bg-emerald-500 hover:bg-emerald-400 text-black font-black py-3.5 rounded-xl transition shadow-lg shadow-emerald-500/20 flex items-center justify-center gap-2 text-xs uppercase tracking-wider disabled:opacity-50 active:scale-95 cursor-pointer"
              >
                {saving ? <Loader2 className="w-5 h-5 animate-spin" /> : <span>Guardar contraseña</span>}
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
