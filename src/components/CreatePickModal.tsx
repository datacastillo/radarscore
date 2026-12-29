'use client';

import { useEffect, useMemo, useState } from 'react';
import { supabase } from '@/lib/supabase';
import {
  X,
  Loader2,
  Sparkles,
  Camera,
  Upload,
  Rocket,
  ShieldCheck,
  AlertCircle,
  Search,
  Check,
  Clock,
} from 'lucide-react';

interface CreatePickModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

// Partido oficial tal como lo entrega /api/matches (football-data.org)
interface OfficialMatch {
  id: string | number;
  league: string;
  utcDate: string;
  homeTeam: { name: string };
  awayTeam: { name: string };
  aiPrediction?: { recommendation?: string };
}

const POPULAR_LEAGUES = [
  'Liga MX',
  'Premier League',
  'LaLiga',
  'Champions League',
  'Serie A',
  'MLS'
];

// Límites de validación de imagen — deben coincidir con el bucket de Supabase Storage
const MAX_IMAGE_SIZE_MB = 5;
const MAX_IMAGE_SIZE_BYTES = MAX_IMAGE_SIZE_MB * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
// La extensión sale del tipo real del archivo, no de su nombre.
const IMAGE_EXT: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
};

// 🧠 FUNCIÓN DE CONVERSIÓN DE MOMIOS (+ / - / Decimal)
function parseOddsInput(input: string): { decimal: number; isDreamer: boolean } {
  const clean = input.trim();
  if (!clean) return { decimal: 0, isDreamer: false };

  let dec = 0;

  if (clean.startsWith('+')) {
    const val = parseFloat(clean.replace('+', '')) || 0;
    dec = (val / 100) + 1;
  } else if (clean.startsWith('-')) {
    const val = Math.abs(parseFloat(clean.replace('-', '')) || 0);
    dec = val > 0 ? (100 / val) + 1 : 0;
  } else {
    const val = parseFloat(clean.replace(',', '.')) || 0;
    if (val > 20) {
      // Se asume momio americano positivo sin signo (+250)
      dec = (val / 100) + 1;
    } else {
      // Cuota Decimal normal (ej. 1.85)
      dec = val;
    }
  }

  const finalDecimal = parseFloat(dec.toFixed(2));
  const isDreamer = finalDecimal >= 10.0; // Cuota @10.00 o más (+900+)

  return { decimal: finalDecimal, isDreamer };
}


const STAKE_PRESETS = [50, 100, 200, 500, 1000];

const formatKickoff = (iso: string) =>
  new Date(iso).toLocaleString('es-MX', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });

function SectionTitle({ n, title, hint }: { n: number; title: string; hint?: string }) {
  return (
    <div className="flex items-baseline gap-2.5">
      <span className="w-5 h-5 shrink-0 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 text-[11px] font-black flex items-center justify-center">
        {n}
      </span>
      <h3 className="text-sm font-extrabold text-white">{title}</h3>
      {hint && <span className="text-[11px] text-gray-500">{hint}</span>}
    </div>
  );
}

export default function CreatePickModal({ isOpen, onClose, onSuccess }: CreatePickModalProps) {
  const [loading, setLoading] = useState(false);
  const [league, setLeague] = useState('Liga MX');
  const [customLeague, setCustomLeague] = useState('');
  const [matchTitle, setMatchTitle] = useState('');
  const [selection, setSelection] = useState('');
  const [oddsInput, setOddsInput] = useState('');
  const [stake, setStake] = useState('100');
  const [comment, setComment] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  // Partido oficial (con hora de inicio verificada) o ingreso manual
  const [officialMatches, setOfficialMatches] = useState<OfficialMatch[]>([]);
  const [matchesLoading, setMatchesLoading] = useState(false);
  const [selectedMatchId, setSelectedMatchId] = useState('');
  const [manual, setManual] = useState(false);
  const [matchQuery, setMatchQuery] = useState('');
  const [kickoffInput, setKickoffInput] = useState('');

  // Estados para imagen/captura de pantalla
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [imageError, setImageError] = useState<string | null>(null);

  // Carga los partidos oficiales próximos al abrir el modal. Si la API falla,
  // la lista queda vacía y el usuario puede usar el ingreso manual.
  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    setMatchesLoading(true);
    fetch('/api/matches')
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => {
        if (cancelled) return;
        const list: OfficialMatch[] = Array.isArray(data) ? data : [];
        const now = Date.now();
        setOfficialMatches(
          list
            .filter(
              (m) =>
                m?.id &&
                m?.utcDate &&
                m?.homeTeam?.name &&
                m?.awayTeam?.name &&
                new Date(m.utcDate).getTime() > now
            )
            .sort((x, y) => new Date(x.utcDate).getTime() - new Date(y.utcDate).getTime())
        );
      })
      .catch(() => {
        if (!cancelled) setOfficialMatches([]);
      })
      .finally(() => {
        if (!cancelled) setMatchesLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen]);

  const filteredMatches = useMemo(() => {
    const q = matchQuery.trim().toLowerCase();
    const list = q
      ? officialMatches.filter((m) =>
          `${m.homeTeam.name} ${m.awayTeam.name} ${m.league}`.toLowerCase().includes(q)
        )
      : officialMatches;
    return list.slice(0, 40);
  }, [officialMatches, matchQuery]);

  if (!isOpen) return null;


  const selectedOfficial = officialMatches.find((m) => String(m.id) === selectedMatchId) || null;
  const officialTitle = selectedOfficial
    ? `${selectedOfficial.homeTeam.name} vs ${selectedOfficial.awayTeam.name}`
    : '';

  // Procesamiento de Momios en tiempo real
  const { decimal: parsedOdds, isDreamer } = parseOddsInput(oddsInput);
  const parsedStake = parseFloat(stake) || 0;

  // Cálculos de Ganancias
  const potentialReturnVal = parsedStake * parsedOdds;
  const netProfitVal = Math.max(0, potentialReturnVal - parsedStake);

  const potentialReturn = parsedOdds > 0 && parsedStake > 0 ? potentialReturnVal.toFixed(2) : '0.00';
  const netProfit = parsedOdds > 0 && parsedStake > 0 ? netProfitVal.toFixed(2) : '0.00';

  // Selecciones rápidas
  const home = selectedOfficial?.homeTeam.name;
  const away = selectedOfficial?.awayTeam.name;
  const quickPicks = selectedOfficial
    ? [
        `Gana ${home}`,
        'Empate',
        `Gana ${away}`,
        `${home} o empate`,
        `${away} o empate`,
        'Más de 2.5 goles',
        'Menos de 2.5 goles',
        'Ambos anotan',
      ]
    : ['Gana local', 'Empate', 'Gana visita', 'Más de 2.5 goles', 'Ambos anotan'];
  const modelPick = selectedOfficial?.aiPrediction?.recommendation;
  const hasModelPick = Boolean(modelPick) && !String(modelPick).startsWith('Sin selección');

  const resetForm = () => {
    setMatchTitle('');
    setSelection('');
    setOddsInput('');
    setStake('100');
    setComment('');
    setLeague('Liga MX');
    setCustomLeague('');
    setImageFile(null);
    setImagePreview(null);
    setImageError(null);
    setSelectedMatchId('');
    setManual(false);
    setMatchQuery('');
    setKickoffInput('');
    setFormError(null);
  };

  const handleClose = () => {
    setSubmitted(false);
    resetForm();
    onClose();
  };

  if (submitted) {
    return (
      <div
        onClick={(e) => e.target === e.currentTarget && handleClose()}
        className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fadeIn"
        role="dialog"
        aria-modal="true"
        aria-label="Pick enviado a revisión"
      >
        <div className="bg-[#0F141C] border border-emerald-500/20 w-full max-w-sm rounded-3xl p-6 text-center text-white space-y-3">
          <h2 className="text-lg font-black">Pick enviado a revisión</h2>
          <p className="text-xs text-gray-300 leading-relaxed">
            Un administrador revisará tu boleto antes de publicarlo. Tu hora de envío ya quedó registrada.
            Si el partido empieza antes de que se apruebe, el pick expira. Puedes ver su estado en tu perfil.
          </p>
          <button
            type="button"
            onClick={handleClose}
            className="bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black px-5 py-2.5 rounded-xl text-xs transition cursor-pointer"
          >
            Entendido
          </button>
        </div>
      </div>
    );
  }

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setImageError(null);

    // Validar tipo de archivo: solo imágenes reales, nada de PDFs, ejecutables, etc.
    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      setImageError('Solo se permiten imágenes JPG, PNG, WEBP o GIF.');
      e.target.value = '';
      return;
    }

    // Validar tamaño: evita subir archivos gigantes que consuman tu almacenamiento
    if (file.size > MAX_IMAGE_SIZE_BYTES) {
      setImageError(`La imagen no puede pesar más de ${MAX_IMAGE_SIZE_MB}MB.`);
      e.target.value = '';
      return;
    }

    setImageFile(file);
    const reader = new FileReader();
    reader.onloadend = () => {
      setImagePreview(reader.result as string);
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!selectedOfficial && !manual) {
      setFormError('Elige un partido de la lista, o usa "Mi partido no está en la lista".');
      return;
    }

    if (parsedOdds <= 1) {
      setFormError('Ingresa un momio o cuota válida mayor a 1.00 (ej. +150 o 1.85).');
      return;
    }

    if (parsedStake <= 0) {
      setFormError('Ingresa un monto de apuesta válido.');
      return;
    }

    // Hora de inicio: la del partido oficial, o la que escribió el usuario.
    // El servidor vuelve a validarla (trigger) con SU reloj.
    const kickoffDate = selectedOfficial
      ? new Date(selectedOfficial.utcDate)
      : kickoffInput
      ? new Date(kickoffInput)
      : null;

    if (!kickoffDate || Number.isNaN(kickoffDate.getTime())) {
      setFormError('Indica la fecha y hora de inicio del partido.');
      return;
    }
    if (kickoffDate.getTime() <= Date.now()) {
      setFormError('Este partido ya comenzó. Solo se pueden publicar picks antes del inicio.');
      return;
    }

    if (!imageFile) {
      setFormError('Sube la captura de tu boleto. Es obligatoria: la comunidad confía en lo que puede ver.');
      return;
    }

    setLoading(true);

    try {
      const { data: { user } } = await supabase.auth.getUser();

      if (!user) {
        setFormError('Debes iniciar sesión para publicar un pronóstico.');
        setLoading(false);
        return;
      }

      const selectedLeague = selectedOfficial
        ? selectedOfficial.league
        : league === 'Otra'
        ? customLeague.trim()
        : league;
      const finalMatchTitle = selectedOfficial ? officialTitle : matchTitle.trim();

      // SUBIR IMAGEN A SUPABASE STORAGE (SI EXISTE)
      let imageUrl: string | null = null;
      if (imageFile) {
        const fileExt = IMAGE_EXT[imageFile.type];
        if (!fileExt) {
          setFormError('Solo se permiten imágenes JPG, PNG, WEBP o GIF.');
          setLoading(false);
          return;
        }
        try {
          const fileName = `${user.id}_${Date.now()}.${fileExt}`;
          // Cada usuario sube solo a su propia carpeta (lo exige la política del bucket).
          const filePath = `${user.id}/${fileName}`;

          const { error: uploadError } = await supabase.storage
            .from('ticket-screenshots')
            .upload(filePath, imageFile, { contentType: imageFile.type });

          if (uploadError) throw uploadError;

          const { data: publicUrlData } = supabase.storage
            .from('ticket-screenshots')
            .getPublicUrl(filePath);
          imageUrl = publicUrlData.publicUrl;
        } catch (uploadErr: any) {
          console.error('Error al subir la captura:', uploadErr);
          const detail = uploadErr?.message ? ` (${uploadErr.message})` : '';
          // Si la captura no se sube, el pick NO se publica: nunca se guarda
          // una imagen incrustada ni un pick "con captura" sin captura real.
          setFormError('No se pudo subir la captura' + detail + '. Inténtalo de nuevo.');
          setLoading(false);
          return;
        }
      }

      // INSERTAR TICKET EN SUPABASE
      const { error } = await supabase.from('tickets').insert([
        {
          user_id: user.id,
          league: selectedLeague || 'Liga General',
          match_title: finalMatchTitle || 'Ticket de Apuesta',
          match_id: selectedOfficial ? `fd:${selectedOfficial.id}` : null,
          match_kickoff: kickoffDate.toISOString(),
          selection: selection.trim() || (isDreamer ? '🚀 Parlay Soñador' : 'Ver Pronóstico'),
          odds: parsedOdds,
          stake: parsedStake,
          potential_payout: parseFloat(potentialReturn),
          comment: comment.trim() || null,
          image_url: imageUrl,
          status: 'PENDING',
          is_dreamer: isDreamer
        }
      ]);

      if (error) throw error;

      resetForm();
      setSubmitted(true);
      if (onSuccess) onSuccess();
    } catch (err: any) {
      setFormError('No se pudo publicar el pick: ' + (err.message || err));
    } finally {
      setLoading(false);
    }
  };

  const inputBase =
    'w-full bg-[#161C26] border border-gray-800 rounded-xl p-2.5 text-white placeholder-gray-600 focus:outline-none focus:border-emerald-500 text-xs';

  return (
    <div
      onClick={(e) => e.target === e.currentTarget && handleClose()}
      className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center sm:p-4 bg-black/80 backdrop-blur-sm animate-fadeIn"
      role="dialog"
      aria-modal="true"
      aria-label="Publicar pick"
    >
      <div className="bg-[#0F141C] border border-emerald-500/20 w-full max-w-xl sm:rounded-3xl rounded-t-3xl shadow-[0_0_50px_rgba(16,185,129,0.1)] relative text-white max-h-[94vh] sm:max-h-[90vh] flex flex-col">
        {/* Encabezado */}
        <div className="flex items-start justify-between gap-3 px-5 pt-5 pb-3 border-b border-gray-800/80">
          <div>
            <h2 className="text-lg font-black text-white tracking-tight">Publicar pick</h2>
            <p className="text-[11px] text-gray-400 mt-0.5">
              Se sella antes del partido y no se puede editar ni borrar. Un admin lo revisa antes de publicarlo.
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Cerrar"
            className="text-gray-400 hover:text-white p-2 rounded-xl bg-gray-800/40 hover:bg-gray-800 transition cursor-pointer focus-visible:outline-2 focus-visible:outline-emerald-400"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 min-h-0 flex flex-col text-xs">
          <div className="flex-1 overflow-y-auto custom-scrollbar px-5 py-4 space-y-6">
            {/* Juego limpio: una línea */}
            <div className="flex items-start gap-2 text-[11px] text-amber-200/90 leading-relaxed bg-amber-500/10 border border-amber-500/20 rounded-xl px-3 py-2">
              <ShieldCheck className="w-4 h-4 text-amber-400 shrink-0 mt-px" />
              <span>La cuota y la selección deben coincidir con tu boleto. Los picks alterados se anulan.</span>
            </div>

            {/* 1. Partido */}
            <section className="space-y-3">
              <SectionTitle n={1} title="Elige el partido" />

              {!manual && (
                <>
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-gray-500 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={matchQuery}
                      onChange={(e) => setMatchQuery(e.target.value)}
                      placeholder="Buscar equipo o liga"
                      className={`${inputBase} pl-9`}
                    />
                  </div>

                  <div className="max-h-52 overflow-y-auto custom-scrollbar space-y-1.5 pr-1">
                    {matchesLoading ? (
                      <div className="space-y-1.5 animate-pulse">
                        {[0, 1, 2].map((i) => (
                          <div key={i} className="h-12 rounded-xl bg-[#161C26]" />
                        ))}
                      </div>
                    ) : filteredMatches.length === 0 ? (
                      <p className="text-[11px] text-gray-500 py-2">
                        {officialMatches.length === 0
                          ? 'No hay partidos oficiales próximos. Puedes ingresar el tuyo manualmente.'
                          : 'Ningún partido coincide con tu búsqueda.'}
                      </p>
                    ) : (
                      filteredMatches.map((m) => {
                        const selected = String(m.id) === selectedMatchId;
                        return (
                          <button
                            key={String(m.id)}
                            type="button"
                            aria-pressed={selected}
                            onClick={() => {
                              setSelectedMatchId(String(m.id));
                              setSelection('');
                              setFormError(null);
                            }}
                            className={`w-full text-left rounded-xl border px-3 py-2 transition cursor-pointer focus-visible:outline-2 focus-visible:outline-emerald-400 ${
                              selected
                                ? 'border-emerald-500/60 bg-emerald-500/10'
                                : 'border-gray-800 bg-[#161C26] hover:border-gray-700'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-bold text-[12px] text-white truncate">
                                {m.homeTeam.name} <span className="text-gray-500 font-medium">vs</span> {m.awayTeam.name}
                              </span>
                              {selected && <Check className="w-4 h-4 text-emerald-400 shrink-0" />}
                            </div>
                            <div className="flex items-center gap-2 mt-0.5 text-[10px] text-gray-400">
                              <Clock className="w-3 h-3" />
                              <span>{formatKickoff(m.utcDate)}</span>
                              <span className="text-gray-600">·</span>
                              <span className="truncate">{m.league}</span>
                            </div>
                          </button>
                        );
                      })
                    )}
                  </div>

                  {selectedOfficial && (
                    <p className="text-[11px] text-emerald-300/90 flex items-center gap-1.5">
                      <ShieldCheck className="w-3.5 h-3.5" /> Partido y hora de inicio verificados con datos oficiales.
                    </p>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setManual(true);
                      setSelectedMatchId('');
                      setFormError(null);
                    }}
                    className="w-full rounded-xl border border-dashed border-gray-700 hover:border-gray-500 text-gray-400 hover:text-gray-200 py-2 text-[11px] font-semibold transition cursor-pointer"
                  >
                    Mi partido no está en la lista
                  </button>
                </>
              )}

              {manual && (
                <div className="space-y-3 rounded-xl border border-gray-800 bg-[#121821] p-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-gray-300">Ingreso manual</span>
                    <button
                      type="button"
                      onClick={() => setManual(false)}
                      className="text-[11px] text-emerald-400 hover:text-emerald-300 font-semibold cursor-pointer"
                    >
                      Volver a la lista
                    </button>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-gray-300 font-bold block">Partido</label>
                    <input
                      type="text"
                      value={matchTitle}
                      onChange={(e) => setMatchTitle(e.target.value)}
                      placeholder="Ej. Santos vs América"
                      required
                      className={inputBase}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-gray-300 font-bold block">Fecha y hora de inicio</label>
                    <input
                      type="datetime-local"
                      value={kickoffInput}
                      onChange={(e) => setKickoffInput(e.target.value)}
                      required
                      className={`${inputBase} font-mono`}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-gray-300 font-bold block">Torneo / Liga</label>
                    <div className="flex flex-wrap gap-1.5">
                      {[...POPULAR_LEAGUES, 'Otra'].map((item) => (
                        <button
                          key={item}
                          type="button"
                          onClick={() => setLeague(item)}
                          className={`px-3 py-1.5 rounded-xl text-[11px] font-bold transition border cursor-pointer ${
                            league === item
                              ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/40'
                              : 'bg-[#161C26] text-gray-400 border-gray-800 hover:border-gray-700 hover:text-gray-200'
                          }`}
                        >
                          {item === 'Otra' ? '+ Otra' : item}
                        </button>
                      ))}
                    </div>
                    {league === 'Otra' && (
                      <input
                        type="text"
                        placeholder="Nombre de la liga..."
                        value={customLeague}
                        onChange={(e) => setCustomLeague(e.target.value)}
                        required
                        className={`${inputBase} mt-1.5`}
                      />
                    )}
                  </div>

                  <p className="text-[11px] text-gray-500">
                    Los picks manuales se marcan como no verificados y la administración puede anularlos si la hora no coincide.
                  </p>
                </div>
              )}
            </section>

            {/* 2. Tu pick */}
            <section className="space-y-3">
              <SectionTitle n={2} title="Tu pick" />

              <div className="flex flex-wrap gap-1.5">
                {quickPicks.map((q) => (
                  <button
                    key={q}
                    type="button"
                    aria-pressed={selection === q}
                    onClick={() => setSelection(q)}
                    className={`px-3 py-1.5 rounded-xl text-[11px] font-bold transition border cursor-pointer ${
                      selection === q
                        ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/50'
                        : 'bg-[#161C26] text-gray-300 border-gray-800 hover:border-gray-600'
                    }`}
                  >
                    {q}
                  </button>
                ))}
              </div>

              <input
                type="text"
                value={selection}
                onChange={(e) => setSelection(e.target.value)}
                placeholder="O escribe tu selección. Ej. Ambos anotan y más de 2.5"
                required
                className={`${inputBase} font-semibold`}
              />

              {hasModelPick && (
                <button
                  type="button"
                  onClick={() => setSelection(modelPick!)}
                  className="text-[11px] text-gray-400 hover:text-emerald-300 transition cursor-pointer text-left"
                >
                  El modelo marca: <span className="font-bold text-emerald-400">{modelPick}</span>. Toca para usarlo.
                </button>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-gray-300 font-bold flex items-center justify-between">
                    <span>Momio / cuota</span>
                    {isDreamer && (
                      <span className="text-[9px] text-amber-300 bg-amber-500/20 px-1.5 py-0.5 rounded font-mono font-bold flex items-center gap-0.5">
                        <Rocket className="w-2.5 h-2.5" /> SOÑADOR
                      </span>
                    )}
                  </label>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={oddsInput}
                    onChange={(e) => setOddsInput(e.target.value)}
                    placeholder="+250 o 1.85"
                    required
                    className={`${inputBase} font-mono font-bold`}
                  />
                  <p className="text-[10px] text-gray-500 h-3">
                    {parsedOdds > 1 ? `Cuota decimal @${parsedOdds.toFixed(2)}` : 'Acepta +250, -150 o 1.85'}
                  </p>
                </div>

                <div className="space-y-1.5">
                  <label className="text-gray-300 font-bold block">Monto (MXN)</label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-emerald-400 font-mono font-black">$</span>
                    <input
                      type="number"
                      min="1"
                      step="1"
                      inputMode="numeric"
                      value={stake}
                      onChange={(e) => setStake(e.target.value)}
                      placeholder="100"
                      required
                      className={`${inputBase} pl-7 font-mono font-bold`}
                    />
                  </div>
                  <div className="flex gap-1">
                    {STAKE_PRESETS.map((p) => (
                      <button
                        key={p}
                        type="button"
                        onClick={() => setStake(String(p))}
                        className={`flex-1 rounded-lg border py-0.5 text-[10px] font-mono font-bold transition cursor-pointer ${
                          parsedStake === p
                            ? 'border-emerald-500/50 text-emerald-300 bg-emerald-500/10'
                            : 'border-gray-800 text-gray-500 hover:text-gray-300'
                        }`}
                      >
                        {p}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </section>

            {/* 3. Prueba */}
            <section className="space-y-3">
              <SectionTitle n={3} title="Tu boleto" hint="Obligatoria" />

              <div className="border border-dashed border-gray-700 hover:border-emerald-500/60 rounded-2xl bg-[#161C26] text-center cursor-pointer transition relative overflow-hidden">
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  onChange={handleFileChange}
                  aria-label="Adjuntar captura del boleto"
                  className="absolute inset-0 opacity-0 cursor-pointer w-full h-full z-10"
                />
                {imagePreview ? (
                  <div className="relative p-2.5">
                    <img src={imagePreview} alt="Vista previa del boleto" className="max-h-44 rounded-xl border border-gray-800 mx-auto object-contain" />
                    <button
                      type="button"
                      onClick={(e) => { e.stopPropagation(); setImageFile(null); setImagePreview(null); setImageError(null); }}
                      aria-label="Quitar captura"
                      className="absolute top-3 right-3 bg-rose-500 text-white rounded-full p-1.5 hover:bg-rose-600 transition z-20 cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ) : (
                  <div className="flex flex-col items-center gap-1.5 py-5 px-4">
                    <span className="w-9 h-9 rounded-full bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center">
                      <Camera className="w-4 h-4 text-emerald-400" />
                    </span>
                    <span className="text-xs font-bold text-gray-200">Sube la captura de tu boleto</span>
                    <span className="text-[11px] text-amber-300/80">Tapa tu nombre, saldo e ID de apuesta antes de subirla.</span>
                    <span className="text-[11px] text-gray-500 flex items-center gap-1">
                      <Upload className="w-3 h-3" /> JPG, PNG, WEBP o GIF · máx. {MAX_IMAGE_SIZE_MB}MB
                    </span>
                  </div>
                )}
              </div>
              <p className="text-[11px] text-gray-500">
                Los picks con captura llevan la insignia «Con captura». Que se lea la cuota y la selección.
              </p>
              {imageError && (
                <div className="flex items-center gap-1.5 text-[11px] text-rose-400 font-semibold">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>{imageError}</span>
                </div>
              )}

              <textarea
                rows={2}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="¿Por qué te gusta este pick? (opcional)"
                className={`${inputBase} resize-none font-medium`}
              />
            </section>
          </div>

          {/* Pie fijo: resumen + publicar */}
          <div className="border-t border-gray-800/80 bg-[#0F141C] px-5 py-3 space-y-2.5 sm:rounded-b-3xl">
            {formError && (
              <div className="flex items-start gap-1.5 text-[11px] text-rose-300 bg-rose-500/10 border border-rose-500/25 rounded-lg px-2.5 py-1.5" role="alert">
                <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-px" />
                <span>{formError}</span>
              </div>
            )}
            <div className="flex items-center gap-3">
              <div className="flex-1 min-w-0">
                <p className="text-[10px] text-gray-500">
                  Ganancia estimada {parsedOdds > 1 && `(@${parsedOdds.toFixed(2)})`}
                </p>
                <p className="font-mono font-black text-emerald-400 text-base leading-tight truncate">
                  +${netProfit} <span className="text-[10px] text-gray-500 font-semibold">retorno ${potentialReturn}</span>
                </p>
              </div>
              <button
                type="button"
                onClick={handleClose}
                className="bg-[#161C26] hover:bg-gray-800 text-gray-400 border border-gray-800 font-bold px-4 py-3 rounded-xl transition text-xs cursor-pointer active:scale-95"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={loading}
                className="bg-gradient-to-r from-emerald-500 to-emerald-400 hover:from-emerald-400 hover:to-emerald-300 text-slate-950 font-black px-5 py-3 rounded-xl transition text-xs flex items-center justify-center gap-2 shadow-lg shadow-emerald-500/20 active:scale-95 cursor-pointer disabled:opacity-50"
              >
                {loading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <>
                    <Sparkles className="w-4 h-4 fill-slate-950" />
                    <span>Publicar</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
