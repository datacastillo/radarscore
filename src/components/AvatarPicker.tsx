'use client';

import { useState } from 'react';
import {
  CHARACTERS,
  STYLES,
  SPECIALS,
  BACKGROUNDS,
  UNIQUE_STYLE,
  avatarUrl,
  parseAvatarUrl,
} from '@/lib/avatarCatalog';

interface AvatarPickerProps {
  value: string;
  onChange: (url: string) => void;
}

const pickRandom = <T,>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)];

export default function AvatarPicker({ value, onChange }: AvatarPickerProps) {
  const parsed = parseAvatarUrl(value);
  const isUnique = parsed?.style === UNIQUE_STYLE;

  const [tab, setTab] = useState<'chars' | 'unique'>(isUnique ? 'unique' : 'chars');
  const [c, setC] = useState(parsed && !isUnique ? parsed.character : 'leo');
  const [s, setS] = useState(parsed && !isUnique ? parsed.style : 'jugador');
  const [u, setU] = useState(isUnique && parsed ? parsed.character : 'perro');
  const [b, setB] = useState(parsed?.background || 'noche');

  const current = tab === 'chars' ? avatarUrl(c, s, b) : avatarUrl(u, UNIQUE_STYLE, b);
  // Si todavía no eligió uno del catálogo, la vista previa muestra su avatar actual.
  const [touched, setTouched] = useState(false);
  const preview = touched || parsed ? current : value || current;

  const emit = (url: string) => {
    setTouched(true);
    onChange(url);
  };

  const chooseTab = (t: 'chars' | 'unique') => {
    setTab(t);
    emit(t === 'chars' ? avatarUrl(c, s, b) : avatarUrl(u, UNIQUE_STYLE, b));
  };

  const surprise = () => {
    const bg = pickRandom(BACKGROUNDS).id;
    setB(bg);
    if (Math.random() < 0.35) {
      const sp = pickRandom(SPECIALS).id;
      setTab('unique');
      setU(sp);
      emit(avatarUrl(sp, UNIQUE_STYLE, bg));
    } else {
      const ch = pickRandom(CHARACTERS).id;
      const st = pickRandom(STYLES).id;
      setTab('chars');
      setC(ch);
      setS(st);
      emit(avatarUrl(ch, st, bg));
    }
  };

  const thumb = (selected: boolean) =>
    `rounded-xl overflow-hidden border-2 transition cursor-pointer focus-visible:outline-2 focus-visible:outline-emerald-400 ${
      selected ? 'border-emerald-400 scale-[1.03]' : 'border-transparent hover:border-gray-600'
    }`;

  const groups = Array.from(new Set(SPECIALS.map((x) => x.group)));

  return (
    <div className="space-y-3 text-xs">
      <div className="flex items-center gap-4">
        <img src={preview} alt="Tu avatar" width={96} height={96} className="w-24 h-24 rounded-2xl ring-2 ring-emerald-500/40 bg-[#0B0E14]" />
        <div className="space-y-2">
          <p className="text-gray-300 font-bold">Elige tu avatar</p>
          <button
            type="button"
            onClick={surprise}
            className="bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/30 px-3 py-1.5 rounded-lg font-bold cursor-pointer transition"
          >
            Sorpréndeme
          </button>
        </div>
      </div>

      <div className="flex gap-2" role="tablist">
        {([['chars', 'Personajes'], ['unique', 'Únicos']] as const).map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            onClick={() => chooseTab(id)}
            className={`px-3 py-1.5 rounded-lg font-bold border transition cursor-pointer ${
              tab === id ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40' : 'bg-[#0B0E14] text-gray-400 border-gray-800 hover:text-gray-200'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'chars' ? (
        <div className="space-y-3">
          <div>
            <p className="text-gray-500 mb-1.5">Personaje</p>
            <div className="grid grid-cols-4 sm:grid-cols-8 gap-2">
              {CHARACTERS.map((x) => (
                <button key={x.id} type="button" onClick={() => { setC(x.id); emit(avatarUrl(x.id, s, b)); }} className={thumb(c === x.id)} aria-label={x.name} aria-pressed={c === x.id}>
                  <img src={avatarUrl(x.id, s, b)} alt={x.name} loading="lazy" className="w-full aspect-square" />
                </button>
              ))}
            </div>
          </div>
          <div>
            <p className="text-gray-500 mb-1.5">Estilo</p>
            <div className="grid grid-cols-5 sm:grid-cols-8 gap-2">
              {STYLES.map((x) => (
                <button key={x.id} type="button" onClick={() => { setS(x.id); emit(avatarUrl(c, x.id, b)); }} className={thumb(s === x.id)} aria-label={x.name} aria-pressed={s === x.id}>
                  <img src={avatarUrl(c, x.id, b)} alt={x.name} loading="lazy" className="w-full aspect-square" />
                  <span className="block text-[10px] text-gray-400 py-0.5 truncate bg-[#0B0E14]">{x.name}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {groups.map((g) => (
            <div key={g}>
              <p className="text-gray-500 mb-1.5">{g}</p>
              <div className="grid grid-cols-4 sm:grid-cols-7 gap-2">
                {SPECIALS.filter((x) => x.group === g).map((x) => (
                  <button key={x.id} type="button" onClick={() => { setU(x.id); emit(avatarUrl(x.id, UNIQUE_STYLE, b)); }} className={thumb(u === x.id)} aria-label={x.name} aria-pressed={u === x.id}>
                    <img src={avatarUrl(x.id, UNIQUE_STYLE, b)} alt={x.name} loading="lazy" className="w-full aspect-square" />
                    <span className="block text-[10px] text-gray-400 py-0.5 truncate bg-[#0B0E14]">{x.name}</span>
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      <div>
        <p className="text-gray-500 mb-1.5">Fondo</p>
        <div className="grid grid-cols-6 gap-2">
          {BACKGROUNDS.map((x) => (
            <button
              key={x.id}
              type="button"
              onClick={() => { setB(x.id); emit(tab === 'chars' ? avatarUrl(c, s, x.id) : avatarUrl(u, UNIQUE_STYLE, x.id)); }}
              className={thumb(b === x.id)}
              aria-label={x.name}
              aria-pressed={b === x.id}
            >
              <img src={tab === 'chars' ? avatarUrl(c, s, x.id) : avatarUrl(u, UNIQUE_STYLE, x.id)} alt={x.name} loading="lazy" className="w-full aspect-square" />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
